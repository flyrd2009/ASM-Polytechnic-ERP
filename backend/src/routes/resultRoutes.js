const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { Op } = require("sequelize");
const router = express.Router();

const ResultRecord = require("../models/ResultRecord");
const { User, Student, Parent } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "results");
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

const VALID_RESULT_STATUSES = new Set([
  "Pass",
  "Pass with Grace",
  "Pass with Back",
  "Fail",
  "Withheld",
  "Absent",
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
    const err = new Error("Only PDF, JPG, PNG, or WebP marksheet files are allowed.");
    err.status = 400;
    return cb(err);
  },
});

function handleUpload(req, res, next) {
  upload.single("marksheet")(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Marksheet file must be 10 MB or smaller."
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

function removeStoredMarksheet(marksheetUrl) {
  if (!marksheetUrl || !marksheetUrl.startsWith("/uploads/results/")) return;
  const fileName = path.basename(marksheetUrl);
  const fullPath = path.resolve(uploadDir, fileName);
  if (fullPath.startsWith(uploadDir + path.sep)) {
    removeUploadedFile(fullPath);
  }
}

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

function parseSubjects(raw) {
  if (raw === undefined || raw === null || raw === "") {
    return { subjects: [] };
  }
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return { error: "Invalid subject breakdown format." };
    }
  }
  if (!Array.isArray(arr)) {
    return { error: "Subject breakdown must be an array." };
  }

  const cleaned = [];
  for (const item of arr) {
    const name = String(item?.name || "").trim();
    const code = String(item?.code || "").trim();
    const hasTheory = item?.theoryMax !== "" && item?.theoryMax !== null && item?.theoryMax !== undefined;
    const hasPrac = item?.practicalMax !== "" && item?.practicalMax !== null && item?.practicalMax !== undefined;

    if (!name && !code && !hasTheory && !hasPrac) continue;
    if (!name) {
      return { error: "Each subject row must include a subject name." };
    }

    const theoryMax = hasTheory ? Number(item.theoryMax) : 0;
    const theoryObtained = item?.theoryObtained !== "" && item?.theoryObtained !== null && item?.theoryObtained !== undefined
      ? Number(item.theoryObtained)
      : 0;
    const practicalMax = hasPrac ? Number(item.practicalMax) : 0;
    const practicalObtained = item?.practicalObtained !== "" && item?.practicalObtained !== null && item?.practicalObtained !== undefined
      ? Number(item.practicalObtained)
      : 0;

    if (
      !Number.isFinite(theoryMax) || theoryMax < 0 ||
      !Number.isFinite(theoryObtained) || theoryObtained < 0 || theoryObtained > theoryMax ||
      !Number.isFinite(practicalMax) || practicalMax < 0 ||
      !Number.isFinite(practicalObtained) || practicalObtained < 0 || practicalObtained > practicalMax
    ) {
      return { error: `Invalid marks entered for subject "${name}".` };
    }

    if (theoryMax + practicalMax <= 0) {
      return { error: `Subject "${name}" must have theory or practical max marks greater than 0.` };
    }

    cleaned.push({
      code,
      name,
      theoryMax: Number(theoryMax.toFixed(2)),
      theoryObtained: Number(theoryObtained.toFixed(2)),
      practicalMax: Number(practicalMax.toFixed(2)),
      practicalObtained: Number(practicalObtained.toFixed(2)),
    });
  }

  return { subjects: cleaned };
}

function getDivision(percentage, status) {
  if (status === "Absent") return "Absent";
  if (status === "Withheld") return "Withheld";
  if (status === "Fail") return "Fail";
  if (status === "Pass with Back") return "Carry Over";
  if (percentage >= 75) return "First (Distinction)";
  if (percentage >= 60) return "First Division";
  if (percentage >= 50) return "Second Division";
  if (percentage >= 40) return "Third Division";
  return "Fail";
}

function computeResultSummary({ subjects, totalMaxInput, totalObtInput, requestedStatus, backSubjects }) {
  const statusInput = String(requestedStatus || "Auto").trim();
  const isSpecial = statusInput === "Absent" || statusInput === "Withheld";

  let totalMaxMarks = 0;
  let totalObtainedMarks = 0;

  if (subjects.length > 0) {
    for (const s of subjects) {
      totalMaxMarks += s.theoryMax + s.practicalMax;
      totalObtainedMarks += s.theoryObtained + s.practicalObtained;
    }
  } else {
    totalMaxMarks = Number(totalMaxInput);
    totalObtainedMarks = isSpecial ? 0 : Number(totalObtInput);
  }

  if (isSpecial) {
    if (!Number.isFinite(totalMaxMarks) || totalMaxMarks < 0) totalMaxMarks = 0;
    return {
      totalMaxMarks: Number(totalMaxMarks.toFixed(2)),
      totalObtainedMarks: 0,
      percentage: 0,
      resultStatus: statusInput,
      division: getDivision(0, statusInput),
    };
  }

  if (!Number.isFinite(totalMaxMarks) || totalMaxMarks <= 0) {
    return { error: "Total max marks must be greater than 0." };
  }
  if (!Number.isFinite(totalObtainedMarks) || totalObtainedMarks < 0 || totalObtainedMarks > totalMaxMarks) {
    return { error: "Total obtained marks must be between 0 and total max marks." };
  }

  totalMaxMarks = Number(totalMaxMarks.toFixed(2));
  totalObtainedMarks = Number(totalObtainedMarks.toFixed(2));
  const percentage = Number(((totalObtainedMarks / totalMaxMarks) * 100).toFixed(2));

  let resultStatus;
  if (statusInput && statusInput !== "Auto" && VALID_RESULT_STATUSES.has(statusInput)) {
    resultStatus = statusInput;
  } else if (String(backSubjects || "").trim()) {
    resultStatus = "Pass with Back";
  } else {
    resultStatus = percentage >= 40 ? "Pass" : "Fail";
  }

  return {
    totalMaxMarks,
    totalObtainedMarks,
    percentage,
    resultStatus,
    division: getDivision(percentage, resultStatus),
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
    // fallback if parentId column is not present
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


async function getUserBranch(reqUser) {
  const fromToken = String(reqUser?.branch || reqUser?.department || "").trim();
  if (fromToken) return fromToken;
  const u = await User.findByPk(reqUser?.sub).catch(() => null);
  return String(u?.branch || u?.department || "").trim();
}

router.use(requireAuth);

// GET /api/results — Admin & Faculty see all; Student & Parent see only published own/child results

function rejectAdminDirectorWrite(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin" || role === "director") {
    return res.status(403).json({ error: "This resource is view-only for Admin/Director." });
  }
  return next();
}

router.get("/", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const { branch, semester, academicSession, resultStatus, publishStatus, search } = req.query;
  const where = {};

  if (role === "student") {
    where.publishStatus = "published";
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
    where.publishStatus = "published";
    const children = await getParentChildren(req.user.sub);
    if (children.length === 0) {
      return res.status(200).json({ results: [] });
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
      return res.status(200).json({ results: [] });
    }
    where[Op.or] = orClauses;
  } else if (role === "faculty") {
    const facBranch = await getUserBranch(req.user);
    if (!facBranch) return res.status(200).json({ results: [] });
    where.branch = facBranch;
    if (publishStatus && publishStatus !== "ALL") {
      where.publishStatus = String(publishStatus).trim().toLowerCase();
    }
  } else if (publishStatus && publishStatus !== "ALL") {
    where.publishStatus = String(publishStatus).trim().toLowerCase();
  }

  if (branch && branch !== "ALL") where.branch = String(branch).trim();
  if (semester && semester !== "ALL") {
    const semNum = Number(semester);
    if (semNum >= 1 && semNum <= 6) where.semester = semNum;
  }
  if (academicSession && academicSession !== "ALL") {
    where.academicSession = String(academicSession).trim();
  }
  if (resultStatus && resultStatus !== "ALL") {
    where.resultStatus = String(resultStatus).trim();
  }

  let results = await ResultRecord.findAll({
    where,
    order: [
      ["semester", "DESC"],
      ["resultDate", "DESC"],
      ["createdAt", "DESC"],
    ],
  });

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    results = results.filter((r) =>
      `${r.studentName || ""} ${r.enrollmentNo || ""} ${r.rollNo || ""} ${r.academicSession || ""} ${r.backSubjects || ""}`
        .toLowerCase()
        .includes(q)
    );
  }

  return res.status(200).json({ results });
});

// POST /api/results — Admin & Faculty only
router.post("/", rejectAdminDirectorWrite, rejectAdminDirectorWrite, requireRole("faculty"), handleUpload, async (req, res) => {
  const enrollmentNo = String(req.body?.enrollmentNo || "").trim();
  const rollNo = String(req.body?.rollNo || "").trim();
  const studentName = String(req.body?.studentName || "").trim();
  const facBranch = await getUserBranch(req.user);
  if (!facBranch) {
    removeUploadedFile(req.file?.path);
    return res.status(403).json({ error: "Your faculty account has no branch assigned." });
  }
  const branch = facBranch;
  const semester = Number(req.body?.semester);
  const academicSession = String(req.body?.academicSession || "2026-27").trim();
  const examMonthYear = String(req.body?.examMonthYear || "").trim();
  const resultDateRaw = String(req.body?.resultDate || "").trim();
  const backSubjects = String(req.body?.backSubjects || "").trim();
  const remarks = String(req.body?.remarks || "").trim();
  const publishStatus = String(req.body?.publishStatus || "published").toLowerCase() === "draft" ? "draft" : "published";

  if (!enrollmentNo || !studentName || !branch || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({
      error: "Enrollment No, Student Name, Branch, and Semester (1 to 6) are required.",
    });
  }

  if (resultDateRaw && !isValidDateStr(resultDateRaw)) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: "Result date must be in YYYY-MM-DD format." });
  }

  let sgpa = null;
  if (req.body?.sgpa !== undefined && req.body?.sgpa !== null && String(req.body.sgpa).trim() !== "") {
    const parsedSgpa = Number(req.body.sgpa);
    if (!Number.isFinite(parsedSgpa) || parsedSgpa < 0 || parsedSgpa > 10) {
      removeUploadedFile(req.file?.path);
      return res.status(400).json({ error: "SGPA must be between 0 and 10." });
    }
    sgpa = Number(parsedSgpa.toFixed(2));
  }

  const parsedSubjects = parseSubjects(req.body?.subjectsJson);
  if (parsedSubjects.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: parsedSubjects.error });
  }

  const summary = computeResultSummary({
    subjects: parsedSubjects.subjects,
    totalMaxInput: req.body?.totalMaxMarks,
    totalObtInput: req.body?.totalObtainedMarks,
    requestedStatus: req.body?.resultStatus,
    backSubjects,
  });
  if (summary.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: summary.error });
  }

  try {
    let studentId = String(req.body?.studentId || "").trim() || null;
    let studentUserId = String(req.body?.studentUserId || "").trim() || null;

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

    const record = await ResultRecord.create({
      studentId,
      studentUserId,
      enrollmentNo,
      rollNo: rollNo || null,
      studentName,
      branch,
      semester,
      academicSession: academicSession || "2026-27",
      examMonthYear: examMonthYear || null,
      resultDate: resultDateRaw || null,
      subjects: parsedSubjects.subjects,
      totalMaxMarks: summary.totalMaxMarks,
      totalObtainedMarks: summary.totalObtainedMarks,
      percentage: summary.percentage,
      sgpa,
      division: summary.division,
      resultStatus: summary.resultStatus,
      backSubjects: backSubjects || null,
      publishStatus,
      remarks: remarks || null,
      marksheetUrl: req.file ? `/uploads/results/${req.file.filename}` : null,
      marksheetName: req.file ? req.file.originalname : null,
      marksheetMimeType: req.file ? req.file.mimetype : null,
      marksheetSize: req.file ? req.file.size : null,
      createdBy: req.user.sub,
      createdByName: creator?.fullName || req.user.role,
    });

    broadcastUpdate("ResultRecord", { action: "created", id: record.id });
    return res.status(201).json({
      message: publishStatus === "published" ? "Result published in real time." : "Result saved as draft.",
      result: record,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    throw err;
  }
});

// PATCH /api/results/:id/publish — Admin & Faculty toggle published/draft
router.patch("/:id/publish", rejectAdminDirectorWrite, rejectAdminDirectorWrite, requireRole("faculty"), async (req, res) => {
  const record = await ResultRecord.findByPk(req.params.id);
  if (!record) {
    return res.status(404).json({ error: "Result record not found." });
  }
  const facBranch = await getUserBranch(req.user);
  if (!facBranch || String(record.branch || "").toLowerCase() !== facBranch.toLowerCase()) {
    return res.status(403).json({ error: "You can only modify results for your own branch." });
  }

  const nextStatus = String(req.body?.publishStatus || "").toLowerCase();
  if (!["published", "draft"].includes(nextStatus)) {
    return res.status(400).json({ error: "publishStatus must be 'published' or 'draft'." });
  }

  await record.update({ publishStatus: nextStatus });
  broadcastUpdate("ResultRecord", { action: "updated", id: record.id, publishStatus: nextStatus });
  return res.status(200).json({
    message: nextStatus === "published" ? "Result published." : "Result moved to draft.",
    result: record,
  });
});

// PATCH /api/results/:id — Admin & Faculty only
router.patch("/:id", rejectAdminDirectorWrite, rejectAdminDirectorWrite, requireRole("faculty"), handleUpload, async (req, res) => {
  const record = await ResultRecord.findByPk(req.params.id);
  if (!record) {
    removeUploadedFile(req.file?.path);
    return res.status(404).json({ error: "Result record not found." });
  }
  const facBranch = await getUserBranch(req.user);
  if (!facBranch || String(record.branch || "").toLowerCase() !== facBranch.toLowerCase()) {
    removeUploadedFile(req.file?.path);
    return res.status(403).json({ error: "You can only modify results for your own branch." });
  }

  const enrollmentNo =
    req.body?.enrollmentNo !== undefined ? String(req.body.enrollmentNo).trim() : record.enrollmentNo;
  const rollNo =
    req.body?.rollNo !== undefined ? String(req.body.rollNo || "").trim() : record.rollNo || "";
  const studentName =
    req.body?.studentName !== undefined ? String(req.body.studentName).trim() : record.studentName;
  const branch =
    req.body?.branch !== undefined ? String(req.body.branch).trim() : record.branch;
  const semester =
    req.body?.semester !== undefined ? Number(req.body.semester) : Number(record.semester);
  const academicSession =
    req.body?.academicSession !== undefined ? String(req.body.academicSession).trim() : record.academicSession;
  const examMonthYear =
    req.body?.examMonthYear !== undefined ? String(req.body.examMonthYear || "").trim() : record.examMonthYear || "";
  const resultDateRaw =
    req.body?.resultDate !== undefined ? String(req.body.resultDate || "").trim() : record.resultDate || "";
  const backSubjects =
    req.body?.backSubjects !== undefined ? String(req.body.backSubjects || "").trim() : record.backSubjects || "";
  const remarks =
    req.body?.remarks !== undefined ? String(req.body.remarks || "").trim() : record.remarks || "";
  const publishStatus =
    req.body?.publishStatus !== undefined
      ? String(req.body.publishStatus).toLowerCase() === "draft"
        ? "draft"
        : "published"
      : record.publishStatus;
  const removeMarksheet = String(req.body?.removeMarksheet || "").toLowerCase() === "true";

  if (!enrollmentNo || !studentName || !branch || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({
      error: "Enrollment No, Student Name, Branch, and Semester (1 to 6) are required.",
    });
  }

  if (resultDateRaw && !isValidDateStr(resultDateRaw)) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: "Result date must be in YYYY-MM-DD format." });
  }

  let sgpa = record.sgpa;
  if (req.body?.sgpa !== undefined) {
    if (String(req.body.sgpa).trim() === "") {
      sgpa = null;
    } else {
      const parsedSgpa = Number(req.body.sgpa);
      if (!Number.isFinite(parsedSgpa) || parsedSgpa < 0 || parsedSgpa > 10) {
        removeUploadedFile(req.file?.path);
        return res.status(400).json({ error: "SGPA must be between 0 and 10." });
      }
      sgpa = Number(parsedSgpa.toFixed(2));
    }
  }

  const parsedSubjects =
    req.body?.subjectsJson !== undefined
      ? parseSubjects(req.body.subjectsJson)
      : { subjects: record.subjects || [] };
  if (parsedSubjects.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: parsedSubjects.error });
  }

  const summary = computeResultSummary({
    subjects: parsedSubjects.subjects,
    totalMaxInput: req.body?.totalMaxMarks !== undefined ? req.body.totalMaxMarks : record.totalMaxMarks,
    totalObtInput: req.body?.totalObtainedMarks !== undefined ? req.body.totalObtainedMarks : record.totalObtainedMarks,
    requestedStatus: req.body?.resultStatus !== undefined ? req.body.resultStatus : record.resultStatus,
    backSubjects,
  });
  if (summary.error) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({ error: summary.error });
  }

  const oldUrl = record.marksheetUrl;

  try {
    const updates = {
      enrollmentNo,
      rollNo: rollNo || null,
      studentName,
      branch,
      semester,
      academicSession: academicSession || record.academicSession,
      examMonthYear: examMonthYear || null,
      resultDate: resultDateRaw || null,
      subjects: parsedSubjects.subjects,
      totalMaxMarks: summary.totalMaxMarks,
      totalObtainedMarks: summary.totalObtainedMarks,
      percentage: summary.percentage,
      sgpa,
      division: summary.division,
      resultStatus: summary.resultStatus,
      backSubjects: backSubjects || null,
      publishStatus,
      remarks: remarks || null,
    };

    if (req.body?.studentId !== undefined) {
      updates.studentId = String(req.body.studentId || "").trim() || null;
    }
    if (req.body?.studentUserId !== undefined) {
      updates.studentUserId = String(req.body.studentUserId || "").trim() || null;
    }

    if (req.file) {
      updates.marksheetUrl = `/uploads/results/${req.file.filename}`;
      updates.marksheetName = req.file.originalname;
      updates.marksheetMimeType = req.file.mimetype;
      updates.marksheetSize = req.file.size;
    } else if (removeMarksheet) {
      updates.marksheetUrl = null;
      updates.marksheetName = null;
      updates.marksheetMimeType = null;
      updates.marksheetSize = null;
    }

    await record.update(updates);

    if ((req.file || removeMarksheet) && oldUrl) {
      removeStoredMarksheet(oldUrl);
    }

    broadcastUpdate("ResultRecord", { action: "updated", id: record.id });
    return res.status(200).json({
      message: "Result record updated.",
      result: record,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    throw err;
  }
});

// DELETE /api/results/:id — Admin & Faculty only
router.delete("/:id", rejectAdminDirectorWrite, rejectAdminDirectorWrite, requireRole("faculty"), async (req, res) => {
  const record = await ResultRecord.findByPk(req.params.id);
  if (!record) {
    return res.status(404).json({ error: "Result record not found." });
  }
  const facBranch = await getUserBranch(req.user);
  if (!facBranch || String(record.branch || "").toLowerCase() !== facBranch.toLowerCase()) {
    return res.status(403).json({ error: "You can only modify results for your own branch." });
  }

  const oldUrl = record.marksheetUrl;
  await record.destroy();
  removeStoredMarksheet(oldUrl);

  broadcastUpdate("ResultRecord", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Result record deleted." });
});

module.exports = router;