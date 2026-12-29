const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const router = express.Router();

const models = require("../models");
const {
  Complaint,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  User,
  Student,
} = models;
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { notifyRoles, notifyUsers } = require("../utils/notifier");
const { getParentChildren, safeRemoveFile } = require("../utils/erpHelpers");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "complaints");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"]);
const ADMIN_ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "rejected", "closed"]);
const CATEGORY_SET = new Set(COMPLAINT_CATEGORIES);
const PRIORITY_SET = new Set(COMPLAINT_PRIORITIES);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : ".pdf";
    cb(null, "cmp-" + crypto.randomUUID() + safeExt);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return cb(new Error("Only PDF, PNG, JPG, or WEBP attachments are allowed (max 5 MB)."));
    }
    return cb(null, true);
  },
});

function handleComplaintUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const msg = err.code === "LIMIT_FILE_SIZE"
        ? "Attachment must be 5 MB or smaller."
        : (err.message || "Invalid attachment upload.");
      return res.status(400).json({ error: msg });
    }
    return next();
  });
}

async function generateTicketNo() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const candidate = "CMP-" + year + "-" + suffix;
    const existing = await Complaint.findOne({ where: { ticketNo: candidate }, attributes: ["id"] });
    if (!existing) return candidate;
  }
  return "CMP-" + year + "-" + Date.now().toString().slice(-6);
}

function summarize(rows) {
  const counts = { total: rows.length, open: 0, in_progress: 0, resolved: 0, rejected: 0, closed: 0, withdrawn: 0 };
  for (const r of rows) {
    const s = String(r.status || "").toLowerCase();
    if (Object.prototype.hasOwnProperty.call(counts, s)) counts[s] += 1;
  }
  return counts;
}

function formatChildOption(c) {
  return {
    id: c.id,
    enrollmentNo: c.enrollmentNo || "",
    branch: c.branch || "",
    currentSemester: c.currentSemester || null,
    name: c.User?.fullName || c.enrollmentNo || "Linked Student",
  };
}

router.use(requireAuth);

// GET /api/complaints/meta — Dropdown options + linked children for parents
router.get("/meta", requireRole("admin", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  let linkedChildren = [];
  if (role === "parent") {
    const raw = await getParentChildren(models, req.user.sub);
    linkedChildren = raw.map(formatChildOption);
  }
  return res.status(200).json({
    categories: COMPLAINT_CATEGORIES,
    priorities: COMPLAINT_PRIORITIES,
    statuses: COMPLAINT_STATUSES,
    linkedChildren,
  });
});

// GET /api/complaints — Admin sees all; Student/Parent see strictly own complaints
router.get("/", requireRole("admin", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const baseWhere = role === "admin" ? {} : { submittedById: req.user.sub };

  const allScoped = await Complaint.findAll({
    where: baseWhere,
    order: [["createdAt", "DESC"]],
    limit: 500,
  });
  const counts = summarize(allScoped);

  const statusFilter = String(req.query?.status || "").trim().toLowerCase();
  const categoryFilter = String(req.query?.category || "").trim();
  const priorityFilter = String(req.query?.priority || "").trim().toLowerCase();
  const roleFilter = String(req.query?.submittedByRole || "").trim().toLowerCase();
  const search = String(req.query?.search || "").trim().toLowerCase();

  let filtered = allScoped;
  if (statusFilter && COMPLAINT_STATUSES.includes(statusFilter)) {
    filtered = filtered.filter((c) => c.status === statusFilter);
  }
  if (categoryFilter && categoryFilter !== "ALL") {
    filtered = filtered.filter((c) => String(c.category || "").toLowerCase() === categoryFilter.toLowerCase());
  }
  if (priorityFilter && PRIORITY_SET.has(priorityFilter)) {
    filtered = filtered.filter((c) => c.priority === priorityFilter);
  }
  if (role === "admin" && (roleFilter === "student" || roleFilter === "parent")) {
    filtered = filtered.filter((c) => String(c.submittedByRole || "").toLowerCase() === roleFilter);
  }
  if (search) {
    filtered = filtered.filter((c) => {
      const hay = [
        c.ticketNo,
        c.subject,
        c.description,
        c.category,
        c.submittedByLoginId,
        c.submittedByName,
        c.studentEnrollmentNo,
        c.adminRemarks,
        c.assignedTo,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });
  }

  let linkedChildren = [];
  if (role === "parent") {
    const raw = await getParentChildren(models, req.user.sub);
    linkedChildren = raw.map(formatChildOption);
  }

  return res.status(200).json({
    complaints: filtered,
    counts,
    categories: COMPLAINT_CATEGORIES,
    priorities: COMPLAINT_PRIORITIES,
    linkedChildren,
  });
});

// POST /api/complaints — Student & Parent submit own complaint
router.post("/", requireRole("student", "parent"), handleComplaintUpload, async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const category = String(req.body?.category || "").trim();
  const priorityRaw = String(req.body?.priority || "medium").trim().toLowerCase();
  const priority = PRIORITY_SET.has(priorityRaw) ? priorityRaw : "medium";
  const subject = String(req.body?.subject || "").trim();
  const description = String(req.body?.description || "").trim();
  const requestedStudentId = String(req.body?.studentId || "").trim() || null;

  if (!CATEGORY_SET.has(category)) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Please select a valid complaint category." });
  }
  if (subject.length < 4 || subject.length > 180) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Subject must be between 4 and 180 characters." });
  }
  if (description.length < 10) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Description must be at least 10 characters." });
  }

  let studentId = null;
  let studentEnrollmentNo = null;

  if (role === "student") {
    const st = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    if (st) {
      studentId = st.id;
      studentEnrollmentNo = st.enrollmentNo || null;
    }
  } else if (role === "parent" && requestedStudentId) {
    const children = await getParentChildren(models, req.user.sub);
    const matched = children.find((c) => String(c.id) === requestedStudentId);
    if (!matched) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(403).json({ error: "Selected student is not linked to your parent account." });
    }
    studentId = matched.id;
    studentEnrollmentNo = matched.enrollmentNo || null;
  }

  const dbUser = User
    ? await User.findByPk(req.user.sub, { attributes: ["id", "fullName", "loginId"] })
    : null;
  const ticketNo = await generateTicketNo();

  const record = await Complaint.create({
    ticketNo,
    submittedById: req.user.sub,
    submittedByLoginId: dbUser?.loginId || req.user.loginId || null,
    submittedByName: dbUser?.fullName || null,
    submittedByRole: role,
    studentId,
    studentEnrollmentNo,
    category,
    priority,
    subject,
    description,
    attachmentUrl: req.file ? "/uploads/complaints/" + req.file.filename : null,
    attachmentName: req.file ? String(req.file.originalname || req.file.filename).slice(0, 200) : null,
    status: "open",
  });

  await logAudit(req, {
    action: "complaint.created",
    resource: "Complaint",
    resourceId: record.id,
    details: { ticketNo, category, priority, hasAttachment: Boolean(req.file) },
  });
  broadcastUpdate("Complaint", { action: "created", id: record.id });

  try {
    await notifyRoles(["admin"], {
      senderUserId: req.user.sub,
      excludeSender: true,
      type: "complaint",
      priority: priority === "high" || priority === "urgent" ? "high" : "normal",
      title: `New Complaint: ${record.ticketNo}`,
      message: `${record.subject} (${record.category}, ${record.priority})`,
      voiceText: `New complaint received. ${record.subject}.`,
      link: "/complaints",
      entityType: "Complaint",
      entityId: String(record.id),
    });
  } catch (notifyErr) {
    console.warn("Complaint create notification skipped:", notifyErr.message);
  }

  return res.status(201).json({
    message: "Complaint submitted (" + ticketNo + ").",
    complaint: record,
  });
});

// PATCH /api/complaints/:id — Applicant can edit ONLY while status is 'open'
router.patch("/:id", requireRole("student", "parent"), async (req, res) => {
  const record = await Complaint.findByPk(req.params.id);
  if (!record) return res.status(404).json({ error: "Complaint not found." });

  if (String(record.submittedById) !== String(req.user.sub)) {
    return res.status(403).json({ error: "You can only edit your own complaints." });
  }
  if (record.status !== "open") {
    return res.status(403).json({ error: "Processed or withdrawn complaints cannot be modified." });
  }

  if (req.body?.category !== undefined) {
    const cat = String(req.body.category).trim();
    if (!CATEGORY_SET.has(cat)) {
      return res.status(400).json({ error: "Invalid complaint category." });
    }
    record.category = cat;
  }
  if (req.body?.priority !== undefined) {
    const pri = String(req.body.priority).trim().toLowerCase();
    if (!PRIORITY_SET.has(pri)) {
      return res.status(400).json({ error: "Invalid priority." });
    }
    record.priority = pri;
  }
  if (req.body?.subject !== undefined) {
    const subj = String(req.body.subject).trim();
    if (subj.length < 4 || subj.length > 180) {
      return res.status(400).json({ error: "Subject must be between 4 and 180 characters." });
    }
    record.subject = subj;
  }
  if (req.body?.description !== undefined) {
    const desc = String(req.body.description).trim();
    if (desc.length < 10) {
      return res.status(400).json({ error: "Description must be at least 10 characters." });
    }
    record.description = desc;
  }

  await record.save();
  await logAudit(req, {
    action: "complaint.updated",
    resource: "Complaint",
    resourceId: record.id,
    details: { ticketNo: record.ticketNo, category: record.category, priority: record.priority },
  });
  broadcastUpdate("Complaint", { action: "updated", id: record.id });

  return res.status(200).json({
    message: "Complaint updated.",
    complaint: record,
  });
});

// PATCH /api/complaints/:id/status — Admin triage & resolution
router.patch("/:id/status", requireRole("admin"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  const adminRemarks = String(req.body?.adminRemarks ?? req.body?.remark ?? "").trim();
  const assignedTo = req.body?.assignedTo !== undefined ? String(req.body.assignedTo || "").trim().slice(0, 120) : undefined;

  if (!ADMIN_ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ error: "Invalid status. Use open, in_progress, resolved, rejected, or closed." });
  }
  if (["resolved", "rejected", "closed"].includes(status) && adminRemarks.length < 3) {
    return res.status(400).json({ error: "Please provide a brief resolution remark (at least 3 characters)." });
  }

  const record = await Complaint.findByPk(req.params.id);
  if (!record) return res.status(404).json({ error: "Complaint not found." });
  if (record.status === "withdrawn" || record.isWithdrawn) {
    return res.status(409).json({ error: "Withdrawn complaints cannot be reopened or modified." });
  }

  const prevStatus = record.status;
  record.status = status;
  if (adminRemarks) record.adminRemarks = adminRemarks;
  if (assignedTo !== undefined) record.assignedTo = assignedTo || null;
  if (status !== "open" && !record.processedAt) {
    record.processedAt = new Date();
  }
  record.processedById = req.user.sub;
  record.processedByLoginId = req.user.loginId || null;
  if (status === "resolved" || status === "closed") {
    record.resolvedAt = new Date();
  }

  await record.save();
  await logAudit(req, {
    action: "complaint.status_change",
    resource: "Complaint",
    resourceId: record.id,
    details: { ticketNo: record.ticketNo, from: prevStatus, to: status, assignedTo: record.assignedTo },
  });
  broadcastUpdate("Complaint", { action: "updated", id: record.id, status });

  try {
    if (record.submittedById) {
      const curStatus = String(record.status || "updated").replace(/_/g, " ");
      await notifyUsers({
        recipientUserIds: [record.submittedById],
        senderUserId: req.user.sub,
        type: "complaint",
        priority: record.status === "rejected" ? "high" : "normal",
        title: `Complaint ${record.ticketNo}: ${curStatus.toUpperCase()}`,
        message: `${record.subject} is now ${curStatus}.${record.adminRemarks ? " Remark: " + record.adminRemarks : ""}`,
        voiceText: `Your complaint ${record.ticketNo} is now ${curStatus}.`,
        link: "/complaints",
        entityType: "Complaint",
        entityId: String(record.id),
      });
    }
  } catch (notifyErr) {
    console.warn("Complaint status notification skipped:", notifyErr.message);
  }

  return res.status(200).json({
    message: "Complaint " + record.ticketNo + " marked as " + status.replace("_", " ") + ".",
    complaint: record,
  });
});

// DELETE /api/complaints/:id — Soft-withdraw ONLY own 'open' complaint; hard delete always blocked
router.delete("/:id", requireRole("admin", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const record = await Complaint.findByPk(req.params.id);
  if (!record) return res.status(404).json({ error: "Complaint not found." });

  if (role === "admin") {
    await logAudit(req, {
      action: "complaint.delete_blocked",
      resource: "Complaint",
      resourceId: record.id,
      details: { ticketNo: record.ticketNo, reason: "admin_hard_delete_blocked" },
    });
    return res.status(403).json({
      error: "Complaints cannot be permanently deleted. Mark status as rejected or closed instead.",
    });
  }

  if (String(record.submittedById) !== String(req.user.sub)) {
    await logAudit(req, {
      action: "complaint.delete_blocked",
      resource: "Complaint",
      resourceId: record.id,
      details: { ticketNo: record.ticketNo, reason: "not_owner" },
    });
    return res.status(403).json({ error: "You can only withdraw your own complaints." });
  }

  if (record.status !== "open") {
    await logAudit(req, {
      action: "complaint.delete_blocked",
      resource: "Complaint",
      resourceId: record.id,
      details: { ticketNo: record.ticketNo, currentStatus: record.status },
    });
    return res.status(403).json({
      error: "Complaints cannot be deleted or withdrawn after processing has started.",
    });
  }

  record.status = "withdrawn";
  record.isWithdrawn = true;
  record.withdrawnAt = new Date();
  await record.save();

  await logAudit(req, {
    action: "complaint.withdrawn",
    resource: "Complaint",
    resourceId: record.id,
    details: { ticketNo: record.ticketNo },
  });
  broadcastUpdate("Complaint", { action: "updated", id: record.id, status: "withdrawn" });

  return res.status(200).json({
    message: "Complaint " + record.ticketNo + " withdrawn.",
    complaint: record,
  });
});

module.exports = router;