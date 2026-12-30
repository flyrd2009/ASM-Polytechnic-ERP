const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { Op } = require("sequelize");
const router = express.Router();

const PerformanceRecord = require("../models/PerformanceRecord");
const { User, Student, Parent } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "performance");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ALLOWED_EXT.has(ext) && ALLOWED_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error("Only PDF, JPG, PNG, or WebP files are allowed.");
    err.status = 400;
    return cb(err);
  },
});

function handleUpload(req, res, next) {
  upload.single("attachment")(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Attachment must be 10 MB or smaller."
        : err.message || "Invalid file upload.";
    return res.status(400).json({ error: message });
  });
}

function removeUploadedFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore disk cleanup failure
    }
  }
}

function removeStoredAttachment(attachmentUrl) {
  if (!attachmentUrl || !attachmentUrl.startsWith("/uploads/performance/")) return;
  const fileName = path.basename(attachmentUrl);
  const fullPath = path.resolve(uploadDir, fileName);
  if (fullPath.startsWith(uploadDir + path.sep)) {
    removeUploadedFile(fullPath);
  }
}

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

function computeScore({ maxMarks, obtainedMarks, isAbsent }) {
  const max = Number(maxMarks);
  if (!Number.isFinite(max) || max <= 0) {
    return { error: "Max marks must be a positive number." };
  }

  if (isAbsent) {
    return {
      maxMarks: Number(max.toFixed(2)),
      obtainedMarks: 0,
      percentage: 0,
      grade: "AB",
      resultStatus: "Absent",
    };
  }

  const obt = Number(obtainedMarks);
  if (!Number.isFinite(obt) || obt < 0 || obt > max) {
    return { error: "Obtained marks must be between 0 and max marks." };
  }

  const percentage = Number(((obt / max) * 100).toFixed(2));
  let grade = "F";
  if (percentage >= 90) grade = "A+";
  else if (percentage >= 80) grade = "A";
  else if (percentage >= 70) grade = "B+";
  else if (percentage >= 60) grade = "B";
  else if (percentage >= 50) grade = "C";
  else if (percentage >= 40) grade = "D";

  const resultStatus = percentage >= 40 ? "Pass" : "Fail";

  return {
    maxMarks: Number(max.toFixed(2)),
    obtainedMarks: Number(obt.toFixed(2)),
    percentage,
    grade,
    resultStatus,
  };
}

async function getParentChildren(userId) {
  if (!Parent || !Student) return [];
  const parent = await Parent.findOne({ where: { userId } });
  if (!parent) return [];

  try {
    const direct = await Student.findAll({ where: { parentId: parent.id } });
    if (direct.length > 0) return direct;
  } catch {
    // fallback if parentId column is not present in schema
  }

  if (typeof parent.getStudents === "function") {
    try {
      return await parent.getStudents();
    } catch {
      return [];
    }
  }
  return [];
}

router.use(requireAuth);

function rejectAdminWrite(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin" || role === "director") {
    return res.status(403).json({ error: "Performance records are view-only for Admin/Director." });
  }
  return next();
}


// GET /api/performance — Admin & Faculty see all; Student sees own; Parent sees linked child(ren)
function rejectAdminDirectorWrite(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin" || role === "director") {
    return res.status(403).json({ error: "This resource is view-only for Admin/Director." });
  }
  return next();
}

router.get("/", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const { branch, semester, examType, resultStatus, search } = req.query;
  const where = {};

  if (role === "student") {
    const student = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    const orClauses = [{ studentUserId: req.user.sub }];
    if (student?.id) orClauses.push({ studentId: String(student.id) });
    if (student?.enrollmentNo) {
      const rawEnr = String(student.enrollmentNo).trim();
      orClauses.push({
        enrollmentNo: { [Op.in]: [rawEnr, rawEnr.toUpperCase(), rawEnr.toLowerCase()] },
      });
    }
    where[Op.or] = orClauses;
  } else if (role === "parent") {
    const children = await getParentChildren(req.user.sub);
    if (children.length === 0) {
      return res.status(200).json({ records: [] });
    }
    const orClauses = [];
    for (const child of children) {
      if (child.id) orClauses.push({ studentId: String(child.id) });
      if (child.userId) orClauses.push({ studentUserId: String(child.userId) });
      if (child.enrollmentNo) {
        const rawEnr = String(child.enrollmentNo).trim();
        orClauses.push({
          enrollmentNo: { [Op.in]: [rawEnr, rawEnr.toUpperCase(), rawEnr.toLowerCase()] },
        });
      }
    }
    if (orClauses.length === 0) {
      return res.status(200).json({ records: [] });
    }
    where[Op.or] = orClauses;
  }

  if (branch && branch !== "ALL") where.branch = String(branch).trim();
  if (semester && semester !== "ALL") {
    const semNum = Number(semester);
    if (semNum >= 1 && semNum <= 6) where.semester = semNum;
  }
  if (examType && examType !== "ALL") where.examType = String(examType).trim();
  if (resultStatus && resultStatus !== "ALL") where.resultStatus = String(resultStatus).trim();

  let records = await PerformanceRecord.findAll({
    where,
    order: [
      ["examDate", "DESC"],
      ["createdAt", "DESC"],
    ],
  });

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    records = records.filter((r) =>
      `${r.studentName || ""} ${r.enrollmentNo || ""} ${r.subject || ""} ${r.examType || ""}`
        .toLowerCase()
        .includes(q)
    );
  }

  return res.status(200).json({ records });
});

// POST /api/performance — Admin & Faculty only
router.post("/", rejectAdminDirectorWrite, rejectAdminWrite, requireRole("admin", "faculty", "director"), handleUpload, async (req, res) => {
  const enrollmentNo = String(req.body?.enrollmentNo || "").trim();
  const studentName = String(req.body?.studentName || "").trim();
  const branch = String(req.body?.branch || "").trim();
  const semester = Number(req.body?.semester);
  const examType = String(req.body?.examType || "Sessional Test 1").trim();
  const subject = String(req.body?.subject || "").trim();
  const examDateRaw = String(req.body?.examDate || "").trim();
  const remarks = String(req.body?.remarks || "").trim();
  const isAbsent = String(req.body?.isAbsent || "").toLowerCase() === "true";

  if (!enrollmentNo || !studentName || !branch || !subject || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({
      error: "Enrollment No, Student Name, Branch, Semester (1 to 6), and Subject are required.",
    });
  }

  if (examDateRaw && !isValidDateStr(examDateRaw)) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: "Exam date must be in YYYY-MM-DD format." });
  }

  const score = computeScore({
    maxMarks: req.body?.maxMarks,
    obtainedMarks: req.body?.obtainedMarks,
    isAbsent,
  });
  if (score.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: score.error });
  }

  try {
    let studentId = String(req.body?.studentId || "").trim() || null;
    let studentUserId = String(req.body?.studentUserId || "").trim() || null;

    // Auto-link student record if entered manually by enrollment number
    if ((!studentId || !studentUserId) && Student) {
      const matched = await Student.findOne({
        where: {
          enrollmentNo: {
            [Op.in]: [enrollmentNo, enrollmentNo.toUpperCase(), enrollmentNo.toLowerCase()],
          },
        },
      }).catch(() => null);
      if (matched) {
        if (!studentId && matched.id) studentId = String(matched.id);
        if (!studentUserId && matched.userId) studentUserId = String(matched.userId);
      }
    }

    const creator = await User.findByPk(req.user.sub).catch(() => null);

    const record = await PerformanceRecord.create({
      studentId,
      studentUserId,
      enrollmentNo,
      studentName,
      branch,
      semester,
      examType: examType || "Sessional Test 1",
      subject,
      maxMarks: score.maxMarks,
      obtainedMarks: score.obtainedMarks,
      percentage: score.percentage,
      grade: score.grade,
      resultStatus: score.resultStatus,
      examDate: examDateRaw || null,
      remarks: remarks || null,
      attachmentUrl: req.file ? `/uploads/performance/${req.file.filename}` : null,
      attachmentName: req.file ? req.file.originalname : null,
      attachmentMimeType: req.file ? req.file.mimetype : null,
      attachmentSize: req.file ? req.file.size : null,
      createdBy: req.user.sub,
      createdByName: creator?.fullName || req.user.role,
    });

    broadcastUpdate("PerformanceRecord", { action: "created", id: record.id });
    return res.status(201).json({
      message: "Performance record published in real time.",
      record,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    throw err;
  }
});

// PATCH /api/performance/:id — Admin & Faculty only
router.patch("/:id", rejectAdminDirectorWrite, rejectAdminWrite, requireRole("admin", "faculty", "director"), handleUpload, async (req, res) => {
  const record = await PerformanceRecord.findByPk(req.params.id);
  if (!record) {
    removeUploadedFile(req.file?.path);
    return res.status(404).json({ error: "Performance record not found." });
  }

  const enrollmentNo =
    req.body?.enrollmentNo !== undefined ? String(req.body.enrollmentNo).trim() : record.enrollmentNo;
  const studentName =
    req.body?.studentName !== undefined ? String(req.body.studentName).trim() : record.studentName;
  const branch =
    req.body?.branch !== undefined ? String(req.body.branch).trim() : record.branch;
  const semester =
    req.body?.semester !== undefined ? Number(req.body.semester) : Number(record.semester);
  const examType =
    req.body?.examType !== undefined ? String(req.body.examType).trim() : record.examType;
  const subject =
    req.body?.subject !== undefined ? String(req.body.subject).trim() : record.subject;
  const examDateRaw =
    req.body?.examDate !== undefined ? String(req.body.examDate || "").trim() : record.examDate || "";
  const remarks =
    req.body?.remarks !== undefined ? String(req.body.remarks || "").trim() : record.remarks || "";
  const isAbsent =
    req.body?.isAbsent !== undefined
      ? String(req.body.isAbsent).toLowerCase() === "true"
      : record.resultStatus === "Absent";
  const removeAttachment = String(req.body?.removeAttachment || "").toLowerCase() === "true";

  if (!enrollmentNo || !studentName || !branch || !subject || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({
      error: "Enrollment No, Student Name, Branch, Semester (1 to 6), and Subject are required.",
    });
  }

  if (examDateRaw && !isValidDateStr(examDateRaw)) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: "Exam date must be in YYYY-MM-DD format." });
  }

  const score = computeScore({
    maxMarks: req.body?.maxMarks !== undefined ? req.body.maxMarks : record.maxMarks,
    obtainedMarks: req.body?.obtainedMarks !== undefined ? req.body.obtainedMarks : record.obtainedMarks,
    isAbsent,
  });
  if (score.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: score.error });
  }

  const oldAttachmentUrl = record.attachmentUrl;

  try {
    const updates = {
      enrollmentNo,
      studentName,
      branch,
      semester,
      examType: examType || record.examType,
      subject,
      maxMarks: score.maxMarks,
      obtainedMarks: score.obtainedMarks,
      percentage: score.percentage,
      grade: score.grade,
      resultStatus: score.resultStatus,
      examDate: examDateRaw || null,
      remarks: remarks || null,
    };

    if (req.body?.studentId !== undefined) {
      updates.studentId = String(req.body.studentId || "").trim() || null;
    }
    if (req.body?.studentUserId !== undefined) {
      updates.studentUserId = String(req.body.studentUserId || "").trim() || null;
    }

    if (req.file) {
      updates.attachmentUrl = `/uploads/performance/${req.file.filename}`;
      updates.attachmentName = req.file.originalname;
      updates.attachmentMimeType = req.file.mimetype;
      updates.attachmentSize = req.file.size;
    } else if (removeAttachment) {
      updates.attachmentUrl = null;
      updates.attachmentName = null;
      updates.attachmentMimeType = null;
      updates.attachmentSize = null;
    }

    await record.update(updates);

    if ((req.file || removeAttachment) && oldAttachmentUrl) {
      removeStoredAttachment(oldAttachmentUrl);
    }

    broadcastUpdate("PerformanceRecord", { action: "updated", id: record.id });
    return res.status(200).json({
      message: "Performance record updated.",
      record,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    throw err;
  }
});

// DELETE /api/performance/:id — Admin & Faculty only
router.delete("/:id", rejectAdminDirectorWrite, rejectAdminWrite, requireRole("admin", "faculty", "director"), async (req, res) => {
  const record = await PerformanceRecord.findByPk(req.params.id);
  if (!record) {
    return res.status(404).json({ error: "Performance record not found." });
  }

  const oldUrl = record.attachmentUrl;
  await record.destroy();
  removeStoredAttachment(oldUrl);

  broadcastUpdate("PerformanceRecord", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Performance record deleted." });
});

module.exports = router;