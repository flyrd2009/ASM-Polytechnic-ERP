const multer = require("multer");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const express = require("express");
const { Op } = require("sequelize");
const router = express.Router();

const UPLOAD_ROOT = path.resolve(__dirname, "../../uploads/messages");
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

function sanitizeName(name) {
  return String(name || "attachment").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "attachment";
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const threadKey = String(req.params.id || "new").replace(/[^a-zA-Z0-9_-]/g, "_");
      const dir = path.join(UPLOAD_ROOT, threadKey);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      cb(null, `${crypto.randomUUID()}-${sanitizeName(file.originalname)}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024, files: 15 },
});

function serializeAttachments(files = []) {
  return JSON.stringify(
    files.map((f) => ({
      name: f.originalname,
      size: f.size,
      mimeType: f.mimetype || "application/octet-stream",
      storedName: f.filename,
      threadFolder: path.basename(f.destination || "new"),
    }))
  );
}

function parseAttachments(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}


const models = require("../models");
const { MessageThread, DirectMessage, User, Student, Parent } = models;
const { requireAuth } = require("../middleware/auth");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { notifyUsers } = require("../utils/notifier");
const { getParentChildren } = require("../utils/erpHelpers");
const { extractBranchShortCode } = require("../utils/loginId");

const ALL_MESSAGING_ROLES = [
  "admin", "director", "admissions", "img", "tp_cell",
  "faculty", "accounts", "library", "student", "parent",
];

router.use(requireAuth);

function canAccessThread(req, thread) {
  const me = String(req.user.sub);
  const role = String(req.user.role || "").toLowerCase();
  if (role === "admin") return true;
  return String(thread.parentUserId) === me || String(thread.facultyUserId) === me;
}

// GET /api/messages/meta — Open directory for all active users (NO private email/phone exposed)
router.get("/meta", async (req, res) => {
  const me = String(req.user.sub);
  const role = String(req.user.role || "").toLowerCase();

  const users = await User.findAll({
    where: {
      status: "active",
      id: { [Op.ne]: me },
      role: { [Op.in]: ALL_MESSAGING_ROLES },
    },
    attributes: ["id", "fullName", "loginId", "role", "subRole", "department", "designation"],
    order: [["role", "ASC"], ["fullName", "ASC"]],
  });

  const directory = users.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    loginId: u.loginId,
    role: u.role,
    subRole: u.subRole || null,
    department: u.department || null,
    designation: u.designation || null,
  }));

  let linkedChildren = [];
  if (role === "parent") {
    const raw = await getParentChildren(models, req.user.sub);
    linkedChildren = raw.map((c) => ({
      id: c.id,
      enrollmentNo: c.enrollmentNo,
      branch: c.branch,
      branchCode: extractBranchShortCode(c.branch),
      currentSemester: Number(c.currentSemester),
      name: c.User?.fullName || c.enrollmentNo || "Linked Student",
    }));
  }

  return res.status(200).json({
    directory,
    linkedChildren,
    facultyOptions: directory.filter((u) => ["faculty", "admin", "director", "img", "tp_cell", "admissions"].includes(String(u.role))),
    parentOptions: [],
  });
});

// GET /api/messages/threads — Threads involving the current user (Admin sees all)
router.get("/threads", async (req, res) => {
  const me = String(req.user.sub);
  const role = String(req.user.role || "").toLowerCase();
  const where = role === "admin"
    ? {}
    : { [Op.or]: [{ parentUserId: me }, { facultyUserId: me }] };

  const threads = await MessageThread.findAll({
    where,
    order: [["lastMessageAt", "DESC"]],
    limit: 200,
  });

  return res.status(200).json({ threads });
});

// GET /api/messages/threads/:id — Single thread + messages
router.get("/threads/:id", async (req, res) => {
  const thread = await MessageThread.findByPk(req.params.id);
  if (!thread) return res.status(404).json({ error: "Conversation not found." });
  if (!canAccessThread(req, thread)) return res.status(403).json({ error: "Access denied." });

  const messages = await DirectMessage.findAll({
    where: { threadId: thread.id },
    order: [["createdAt", "ASC"]],
  });

  return res.status(200).json({ thread, messages });
});

// POST /api/messages/threads — Start a direct conversation with any active user
router.post("/threads", upload.array("files", 15), async (req, res) => {
  const me = String(req.user.sub);
  const subject = String(req.body?.subject || "").trim();
  const body = String(req.body?.body || "").trim();
  const recipientUserId = String(req.body?.recipientUserId || req.body?.facultyUserId || "").trim();

  if (!subject || subject.length < 2) return res.status(400).json({ error: "Subject is required." });
  if (!body || body.length < 1) return res.status(400).json({ error: "Message text is required." });
  if (!recipientUserId) return res.status(400).json({ error: "Please select a recipient." });
  if (recipientUserId === me) return res.status(400).json({ error: "You cannot message yourself." });

  const [sender, recipient] = await Promise.all([
    User.findByPk(me, { attributes: ["id", "fullName", "loginId", "role", "subRole", "department"] }),
    User.findByPk(recipientUserId, { attributes: ["id", "fullName", "loginId", "role", "subRole", "department", "status"] }),
  ]);
  if (!recipient || recipient.status !== "active") {
    return res.status(404).json({ error: "Recipient not found or inactive." });
  }

  let studentMeta = null;
  if (req.body?.studentId) {
    studentMeta = await Student.findByPk(req.body.studentId, { attributes: ["id", "enrollmentNo"] }).catch(() => null);
  }

  const now = new Date();
  const thread = await MessageThread.create({
    studentId: studentMeta?.id || null,
    studentEnrollmentNo: studentMeta?.enrollmentNo || null,
    studentName: studentMeta ? studentMeta.enrollmentNo : "Direct",
    parentUserId: sender.id,
    parentName: `${sender.fullName} (${sender.subRole ? String(sender.subRole).toUpperCase() : String(sender.role).toUpperCase()})`,
    facultyUserId: recipient.id,
    facultyName: `${recipient.fullName} (${recipient.subRole ? String(recipient.subRole).toUpperCase() : String(recipient.role).toUpperCase()})`,
    subject: subject.slice(0, 200),
    status: "open",
    lastMessageAt: now,
  });

  const message = await DirectMessage.create({
    threadId: thread.id,
   senderId: sender.id,
    senderLoginId: sender.loginId || null,
    senderName: sender.fullName,
    senderRole: sender.subRole ? `${sender.role}/${sender.subRole}` : sender.role,
    body: body.slice(0, 4000),
    attachmentsJson: serializeAttachments(req.files),
  });

  await logAudit(req, {
    action: "message.thread_create",
    resource: "MessageThread",
    resourceId: thread.id,
    details: { recipientUserId: recipient.id, recipientRole: recipient.role, subject: subject.slice(0, 120) },
  });
  notifyUsers([recipient.id], {
    title: `New Message from ${sender.fullName}`,
    message: subject.slice(0, 140),
    link: "/messages",
  }).catch(() => {});
  broadcastUpdate("MessageThread", { action: "created", id: thread.id });

  return res.status(201).json({ message: "Message sent.", thread, messages: [message] });
});

// POST /api/messages/threads/:id/reply — Reply inside a thread
router.post("/threads/:id/reply", upload.array("files", 15), async (req, res) => {
  const thread = await MessageThread.findByPk(req.params.id);
  if (!thread) return res.status(404).json({ error: "Conversation not found." });
  if (!canAccessThread(req, thread)) return res.status(403).json({ error: "Access denied." });
  if (thread.status === "closed") return res.status(400).json({ error: "This conversation is closed." });

  const body = String(req.body?.body || "").trim();
  if (!body) return res.status(400).json({ error: "Reply text is required." });

  const sender = await User.findByPk(req.user.sub, { attributes: ["id", "fullName", "loginId", "role", "subRole"] });
  const msg = await DirectMessage.create({
    threadId: thread.id,
   senderId: sender.id,
    senderLoginId: sender.loginId || null,
    senderName: sender.fullName,
    senderRole: sender.subRole ? `${sender.role}/${sender.subRole}` : sender.role,
    body: body.slice(0, 4000),
    attachmentsJson: serializeAttachments(req.files),
  });
  await thread.update({ lastMessageAt: new Date() });

  const otherId = String(thread.parentUserId) === String(sender.id) ? thread.facultyUserId : thread.parentUserId;
  if (otherId) {
    notifyUsers([otherId], {
      title: `Reply from ${sender.fullName}`,
      message: thread.subject.slice(0, 140),
      link: "/messages",
    }).catch(() => {});
  }
  broadcastUpdate("MessageThread", { action: "updated", id: thread.id });

  return res.status(201).json({ message: "Reply sent.", directMessage: msg });
});

// PATCH /api/messages/threads/:id/close — Close thread
router.patch("/threads/:id/close", async (req, res) => {
  const thread = await MessageThread.findByPk(req.params.id);
  if (!thread) return res.status(404).json({ error: "Conversation not found." });
  if (!canAccessThread(req, thread)) return res.status(403).json({ error: "Access denied." });

  await thread.update({ status: "closed" });
  await logAudit(req, { action: "message.thread_close", resource: "MessageThread", resourceId: thread.id });
  broadcastUpdate("MessageThread", { action: "updated", id: thread.id });

  return res.status(200).json({ message: "Conversation closed.", thread });
});


router.get("/threads/:threadId/messages/:messageId/attachments/:index/download", async (req, res) => {
  const me = String(req.user.sub);
  const role = String(req.user.role || "").toLowerCase();
  const thread = await MessageThread.findByPk(req.params.threadId);
  if (!thread) return res.status(404).json({ error: "Thread not found" });

  const isParticipant =
    String(thread.parentUserId) === me ||
    String(thread.facultyUserId) === me ||
    role === "admin";
  if (!isParticipant) return res.status(403).json({ error: "Forbidden" });

  const msg = await DirectMessage.findByPk(req.params.messageId);
  if (!msg || String(msg.threadId) !== String(thread.id)) {
    return res.status(404).json({ error: "Message not found" });
  }

  const list = parseAttachments(msg.attachmentsJson || msg.attachments || msg.attachments_json);
  const idx = Number(req.params.index);
  const att = Number.isInteger(idx) ? list[idx] : null;
  if (!att?.storedName) return res.status(404).json({ error: "Attachment not found" });

  const folder = String(att.threadFolder || thread.id).replace(/[^a-zA-Z0-9_-]/g, "_");
  const resolved = path.resolve(UPLOAD_ROOT, folder, path.basename(att.storedName));
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    return res.status(400).json({ error: "Invalid attachment path" });
  }
  if (!fs.existsSync(resolved)) {
    return res.status(404).json({ error: "File missing on disk" });
  }

  return res.download(resolved, sanitizeName(att.name || att.storedName));
});

module.exports = router;
