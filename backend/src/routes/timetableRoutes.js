const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const router = express.Router();

const models = require("../models");
const { Timetable, User, Student } = models;
const { requireAuth } = require("../middleware/auth");
const { requireRole, requireHod } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { getParentChildren, safeRemoveFile, isValidDateStr } = require("../utils/erpHelpers");
const { extractBranchShortCode } = require("../utils/loginId");
const { getFacultyScope } = require("../utils/facultyScope");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "timetables");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".xlsx", ".xls", ".csv"]);
const ALLOWED_DAYS = new Set(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
const ALLOWED_STATUSES = new Set(["draft", "published", "archived"]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    const safeExt = ALLOWED_EXTS.has(ext) ? ext : ".pdf";
    cb(null, "tt-" + crypto.randomUUID() + safeExt);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return cb(new Error("Only PDF, PNG, JPG, WEBP, XLS, XLSX, or CSV timetable files are allowed."));
    }
    return cb(null, true);
  },
});

function handleTimetableUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const msg = err.code === "LIMIT_FILE_SIZE"
        ? "Timetable file must be 10 MB or smaller."
        : (err.message || "Invalid timetable upload.");
      return res.status(400).json({ error: msg });
    }
    return next();
  });
}

function parseScheduleInput(raw) {
  if (raw === undefined || raw === null || raw === "") return [];
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(arr)) return null;
  if (arr.length > 120) return null;

  const cleaned = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const dayRaw = String(item.day || "").trim();
    const dayMatch = Array.from(ALLOWED_DAYS).find((d) => d.toLowerCase() === dayRaw.toLowerCase()) || "Monday";
    const timeSlot = String(item.timeSlot || "").trim().slice(0, 60);
    const subject = String(item.subject || "").trim().slice(0, 120);
    const facultyName = String(item.facultyName || "").trim().slice(0, 100);
    const room = String(item.room || "").trim().slice(0, 60);
    if (!timeSlot && !subject) continue;
    cleaned.push({ day: dayMatch, timeSlot, subject, facultyName, room });
  }
  return cleaned;
}

function formatTimetable(row) {
  const p = typeof row?.toJSON === "function" ? row.toJSON() : { ...row };
  let slots = [];
  if (p.scheduleJson) {
    try {
      const parsed = JSON.parse(p.scheduleJson);
      if (Array.isArray(parsed)) slots = parsed;
    } catch {
      slots = [];
    }
  }
  return {
    ...p,
    branchCode: extractBranchShortCode(p.branch),
    slots,
  };
}

async function getViewerContext(req) {
  const role = String(req.user?.role || "").toLowerCase();
  const dbUser = await User.findByPk(req.user.sub, {
    attributes: ["id", "fullName", "role", "subRole", "department"],
  });
  const subRole = String(dbUser?.subRole || "").toLowerCase();
  const canManage = role === "admin" || (role === "faculty" && subRole === "hod");
  return { role, subRole, canManage, dbUser };
}

router.use(requireAuth);

// GET /api/timetables — Role-scoped listing (library & accounts strictly blocked)
router.get("/", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const { role, subRole, canManage } = await getViewerContext(req);
  const { branch, semester, status, search } = req.query;

  const where = {};
  if (canManage) {
    if (status && ALLOWED_STATUSES.has(String(status).toLowerCase())) {
      where.publishStatus = String(status).toLowerCase();
    }
  } else {
    where.publishStatus = "published";
  }

  let scope = "all";
  let userBranch = null;
  let userSemester = null;
  let childrenMeta = [];
  let hodBranchCode = null;

  if (role === "student") {
    scope = "own_class";
    const student = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    if (!student) {
      return res.status(200).json({ timetables: [], canManage: false, scope, userBranch: null, userSemester: null, children: [] });
    }
    userBranch = student.branch;
    userSemester = Number(student.currentSemester);
    where.semester = userSemester;
  } else if (role === "parent") {
    scope = "linked_children";
    const children = await getParentChildren(models, req.user.sub);
    childrenMeta = children.map((c) => ({
      id: c.id,
      branch: c.branch,
      branchCode: extractBranchShortCode(c.branch),
      semester: Number(c.currentSemester),
    }));
    if (childrenMeta.length === 0) {
      return res.status(200).json({ timetables: [], canManage: false, scope, userBranch: null, userSemester: null, children: [] });
    }
  } else if (role === "faculty" && !canManage) {
    scope = "published_faculty";
    if (semester && Number(semester) >= 1 && Number(semester) <= 6) where.semester = Number(semester);
  } else {
    scope = role === "admin" ? "admin_all" : "hod_manage";
    if (role !== "admin") {
      const fScope = await getFacultyScope(req.user.sub);
      hodBranchCode = fScope.hodBranchCode || null;
    }
    if (semester && Number(semester) >= 1 && Number(semester) <= 6) where.semester = Number(semester);
  }

  const rows = await Timetable.findAll({
    where,
    order: [["effectiveFrom", "DESC"], ["updatedAt", "DESC"]],
  });

  let formatted = rows.map(formatTimetable);

  if (role === "student") {
    const myCode = extractBranchShortCode(userBranch);
    formatted = formatted.filter((t) => t.branchCode === myCode && Number(t.semester) === userSemester);
  } else if (role === "parent") {
    formatted = formatted.filter((t) =>
      childrenMeta.some((c) => c.branchCode === t.branchCode && c.semester === Number(t.semester))
    );
  } else if (scope === "hod_manage" && hodBranchCode) {
    formatted = formatted.filter((t) => t.branchCode === hodBranchCode);
  } else if (branch && String(branch).trim() && String(branch).trim().toUpperCase() !== "ALL") {
    const qCode = extractBranchShortCode(branch);
    const qRaw = String(branch).trim().toLowerCase();
    formatted = formatted.filter(
      (t) => t.branchCode === qCode || String(t.branch || "").toLowerCase().includes(qRaw)
    );
  }

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    formatted = formatted.filter((t) => {
      const hay = [
        t.title,
        t.branch,
        t.academicSession,
        t.notes,
        t.fileName,
        ...t.slots.map((s) => `${s.day} ${s.subject} ${s.facultyName} ${s.room}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  return res.status(200).json({
    timetables: formatted,
    canManage,
    subRole: subRole || null,
    scope,
    userBranch,
    userSemester,
    children: childrenMeta,
  });
});

// POST /api/timetables — Admin or HOD Faculty only
async function enforceTimetableHodBranch(req, res, next) {
  if (String(req.user.role || "").toLowerCase() === "admin") return next();
  const scope = await getFacultyScope(req.user.sub);
  if (!scope.isHod) {
    if (req.file?.path) { try { require("fs").unlinkSync(req.file.path); } catch {} }
    return res.status(403).json({ error: "HOD access required." });
  }
  if (!scope.hodBranchCode) return next();
  if (req.body?.branch !== undefined && String(req.body.branch).trim()) {
    const targetCode = extractBranchShortCode(req.body.branch);
    if (targetCode !== scope.hodBranchCode) {
      if (req.file?.path) { try { require("fs").unlinkSync(req.file.path); } catch {} }
      return res.status(403).json({ error: `HOD can only manage timetables for branch '${scope.hodBranchCode}'.` });
    }
  }
  if (req.params?.id) {
    const existing = await Timetable.findByPk(req.params.id, { attributes: ["id", "branch"] });
    if (existing && extractBranchShortCode(existing.branch) !== scope.hodBranchCode) {
      if (req.file?.path) { try { require("fs").unlinkSync(req.file.path); } catch {} }
      return res.status(403).json({ error: `HOD can only manage timetables for branch '${scope.hodBranchCode}'.` });
    }
  }
  return next();
}

router.post("/", requireRole("admin", "faculty", "director"), requireHod(), handleTimetableUpload, enforceTimetableHodBranch, async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const branch = String(req.body?.branch || "").trim();
  const semester = Number(req.body?.semester);
  const academicSession = String(req.body?.academicSession || "").trim().slice(0, 40) || null;
  const effectiveFrom = String(req.body?.effectiveFrom || "").trim() || null;
  const notes = String(req.body?.notes || "").trim() || null;
  const reqStatus = String(req.body?.publishStatus || "draft").trim().toLowerCase();
  const publishStatus = ALLOWED_STATUSES.has(reqStatus) ? reqStatus : "draft";

  if (!title || !branch || !Number.isInteger(semester) || semester < 1 || semester > 6) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Title, Branch, and Semester (1 to 6) are required." });
  }
  if (effectiveFrom && !isValidDateStr(effectiveFrom)) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Effective Date must use YYYY-MM-DD format." });
  }

  const slots = parseScheduleInput(req.body?.scheduleJson ?? req.body?.slots);
  if (slots === null) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(400).json({ error: "Invalid schedule slots format." });
  }
  if (!req.file && slots.length === 0) {
    return res.status(400).json({ error: "Attach a timetable file or add at least one period slot." });
  }

  const { dbUser } = await getViewerContext(req);
  const record = await Timetable.create({
    title,
    branch,
    semester,
    academicSession,
    effectiveFrom,
    publishStatus,
    fileUrl: req.file ? "/uploads/timetables/" + req.file.filename : null,
    fileName: req.file ? String(req.file.originalname || req.file.filename).slice(0, 200) : null,
    scheduleJson: slots.length > 0 ? JSON.stringify(slots) : null,
    notes,
    uploadedById: req.user.sub,
    uploadedByName: dbUser?.fullName || req.user.loginId || req.user.role,
    uploadedByRole: String(req.user.role || "").toLowerCase(),
    publishedById: publishStatus === "published" ? req.user.sub : null,
    publishedAt: publishStatus === "published" ? new Date() : null,
  });

  await logAudit(req, {
    action: "timetable.create",
    resource: "Timetable",
    resourceId: record.id,
    details: { title, branch, semester, publishStatus, slotCount: slots.length, hasFile: Boolean(req.file) },
  });
  broadcastUpdate("Timetable", { action: "created", id: record.id });

  return res.status(201).json({
    message: publishStatus === "published" ? "Timetable created & published." : "Timetable saved as draft.",
    timetable: formatTimetable(record),
  });
});

// PATCH /api/timetables/:id — Admin or HOD Faculty only
router.patch("/:id", requireRole("admin", "faculty", "director"), requireHod(), handleTimetableUpload, enforceTimetableHodBranch, async (req, res) => {
  const record = await Timetable.findByPk(req.params.id);
  if (!record) {
    if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
    return res.status(404).json({ error: "Timetable not found." });
  }

  if (req.body?.title !== undefined) {
    const t = String(req.body.title).trim();
    if (!t) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Title cannot be empty." });
    }
    record.title = t;
  }
  if (req.body?.branch !== undefined) {
    const b = String(req.body.branch).trim();
    if (!b) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Branch cannot be empty." });
    }
    record.branch = b;
  }
  if (req.body?.semester !== undefined) {
    const sem = Number(req.body.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 6) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Semester must be between 1 and 6." });
    }
    record.semester = sem;
  }
  if (req.body?.academicSession !== undefined) {
    record.academicSession = String(req.body.academicSession).trim().slice(0, 40) || null;
  }
  if (req.body?.effectiveFrom !== undefined) {
    const d = String(req.body.effectiveFrom).trim();
    if (d && !isValidDateStr(d)) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Effective Date must use YYYY-MM-DD format." });
    }
    record.effectiveFrom = d || null;
  }
  if (req.body?.notes !== undefined) {
    record.notes = String(req.body.notes).trim() || null;
  }
  if (req.body?.scheduleJson !== undefined || req.body?.slots !== undefined) {
    const slots = parseScheduleInput(req.body.scheduleJson ?? req.body.slots);
    if (slots === null) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Invalid schedule slots format." });
    }
    record.scheduleJson = slots.length > 0 ? JSON.stringify(slots) : null;
  }
  if (req.body?.publishStatus !== undefined) {
    const s = String(req.body.publishStatus).trim().toLowerCase();
    if (!ALLOWED_STATUSES.has(s)) {
      if (req.file) safeRemoveFile(UPLOAD_DIR, req.file.filename);
      return res.status(400).json({ error: "Invalid status. Use draft, published, or archived." });
    }
    record.publishStatus = s;
    if (s === "published" && !record.publishedAt) {
      record.publishedAt = new Date();
      record.publishedById = req.user.sub;
    }
  }
  if (req.file) {
    const oldUrl = record.fileUrl;
    record.fileUrl = "/uploads/timetables/" + req.file.filename;
    record.fileName = String(req.file.originalname || req.file.filename).slice(0, 200);
    if (oldUrl) safeRemoveFile(UPLOAD_DIR, oldUrl);
  }

  await record.save();
  await logAudit(req, {
    action: "timetable.update",
    resource: "Timetable",
    resourceId: record.id,
    details: { title: record.title, branch: record.branch, semester: record.semester, publishStatus: record.publishStatus },
  });
  broadcastUpdate("Timetable", { action: "updated", id: record.id });

  return res.status(200).json({
    message: "Timetable updated.",
    timetable: formatTimetable(record),
  });
});

// PATCH /api/timetables/:id/status — Publish / Draft / Archive
router.patch("/:id/status", requireRole("admin", "faculty", "director"), requireHod(), enforceTimetableHodBranch, async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  if (!ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({ error: "Status must be draft, published, or archived." });
  }
  const record = await Timetable.findByPk(req.params.id);
  if (!record) return res.status(404).json({ error: "Timetable not found." });

  record.publishStatus = status;
  if (status === "published") {
    record.publishedAt = new Date();
    record.publishedById = req.user.sub;
  }
  await record.save();

  await logAudit(req, {
    action: "timetable.status_change",
    resource: "Timetable",
    resourceId: record.id,
    details: { status },
  });
  broadcastUpdate("Timetable", { action: "updated", id: record.id, status });

  return res.status(200).json({
    message: "Timetable marked as " + status + ".",
    timetable: formatTimetable(record),
  });
});

// DELETE /api/timetables/:id — Draft only; published/archived records must be archived (soft delete)
router.delete("/:id", requireRole("admin", "faculty", "director"), requireHod(), enforceTimetableHodBranch, async (req, res) => {
  const record = await Timetable.findByPk(req.params.id);
  if (!record) return res.status(404).json({ error: "Timetable not found." });

  if (record.publishStatus !== "draft") {
    await logAudit(req, {
      action: "timetable.delete_blocked",
      resource: "Timetable",
      resourceId: record.id,
      details: { publishStatus: record.publishStatus },
    });
    return res.status(403).json({
      error: "Published or archived timetables cannot be permanently deleted. Change status to archived instead.",
    });
  }

  const oldUrl = record.fileUrl;
  await record.destroy();
  if (oldUrl) safeRemoveFile(UPLOAD_DIR, oldUrl);

  await logAudit(req, {
    action: "timetable.draft_deleted",
    resource: "Timetable",
    resourceId: req.params.id,
  });
  broadcastUpdate("Timetable", { action: "deleted", id: req.params.id });

  return res.status(200).json({ message: "Draft timetable deleted." });
});

module.exports = router;