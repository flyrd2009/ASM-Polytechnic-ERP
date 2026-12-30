const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const router = express.Router();

const SyllabusItem = require("../models/SyllabusItem");
const { User } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole, requireHod } = require("../middleware/rbac");
const { getFacultyScope } = require("../utils/facultyScope");
const { extractBranchShortCode } = require("../utils/loginId");
const { broadcastUpdate } = require("../utils/realtime");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "syllabus");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_EXT = new Set([".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/octet-stream",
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
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ALLOWED_EXT.has(ext) && ALLOWED_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error("Only PDF, DOC, DOCX, JPG, PNG, or WebP syllabus files are allowed.");
    err.status = 400;
    return cb(err);
  },
});

function handleUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Syllabus file must be 20 MB or smaller."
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

function removeStoredFile(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith("/uploads/syllabus/")) return;
  const fileName = path.basename(fileUrl);
  const fullPath = path.resolve(uploadDir, fileName);
  if (fullPath.startsWith(uploadDir + path.sep)) {
    removeUploadedFile(fullPath);
  }
}

router.use(requireAuth);

// GET /api/syllabus — Admin, Faculty, Student & Parent can view/download branch-wise syllabus
router.get("/", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const { branch, semester, syllabusType, academicYear, search } = req.query;
  const role = String(req.user?.role || "").toLowerCase();
  let lockedBranchForFaculty = "";
  if (role === "faculty") {
    const scope = await getFacultyScope(req.user.sub);
    const dbUser = await User.findByPk(req.user.sub, { attributes: ["branch", "department"] });
    lockedBranchForFaculty = String(scope?.hodBranchCode || dbUser?.branch || dbUser?.department || "").trim();
  }
  const where = {};

  if (role === "faculty") {
    const requestedCode = extractBranchShortCode(branch);
    const lockedCode = extractBranchShortCode(lockedBranchForFaculty);
    if (lockedCode) {
      where.branch = lockedBranchForFaculty;
    } else if (requestedCode) {
      where.branch = String(branch).trim();
    }
  } else if (branch && branch !== "ALL") {
    where.branch = String(branch).trim();
  }
  if (semester && semester !== "ALL") {
    const semNum = Number(semester);
    if (semNum >= 1 && semNum <= 6) where.semester = semNum;
  }
  if (syllabusType && syllabusType !== "ALL") {
    where.syllabusType = String(syllabusType).trim();
  }
  if (academicYear && academicYear !== "ALL") {
    where.academicYear = String(academicYear).trim();
  }

  let items = await SyllabusItem.findAll({
    where,
    order: [
      ["branch", "ASC"],
      ["semester", "ASC"],
      ["createdAt", "DESC"],
    ],
  });

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    items = items.filter((item) =>
      `${item.title || ""} ${item.branch || ""} ${item.subjectCode || ""} ${item.syllabusType || ""} ${item.fileName || ""} ${item.description || ""}`
        .toLowerCase()
        .includes(q)
    );
  }

  return res.status(200).json({ syllabus: items });
});

// POST /api/syllabus — Admin only: upload branch-wise syllabus file
async function enforceSyllabusHodBranch(req, res, next) {
  if (String(req.user.role || "").toLowerCase() === "admin") return next();
  const scope = await getFacultyScope(req.user.sub);
  if (!scope.isHod) {
    removeUploadedFile(req.file?.path);
    return res.status(403).json({ error: "HOD access required to manage syllabus." });
  }
  if (!scope.hodBranchCode) return next();
  if (req.body?.branch !== undefined && String(req.body.branch).trim()) {
    if (extractBranchShortCode(req.body.branch) !== scope.hodBranchCode) {
      removeUploadedFile(req.file?.path);
      return res.status(403).json({ error: `HOD can only manage syllabus for branch '${scope.hodBranchCode}'.` });
    }
  }
  if (req.params?.id) {
    const existing = await SyllabusItem.findByPk(req.params.id, { attributes: ["id", "branch"] });
    if (existing && extractBranchShortCode(existing.branch) !== scope.hodBranchCode) {
      removeUploadedFile(req.file?.path);
      return res.status(403).json({ error: `HOD can only manage syllabus for branch '${scope.hodBranchCode}'.` });
    }
  }
  return next();
}

router.post("/", requireRole("admin", "faculty", "director"), requireHod(), handleUpload, enforceSyllabusHodBranch, async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const branch = String(req.body?.branch || "").trim();
  const semester = Number(req.body?.semester);
  const syllabusType = String(req.body?.syllabusType || "Full Semester Syllabus").trim();
  const subjectCode = String(req.body?.subjectCode || "").trim();
  const academicYear = String(req.body?.academicYear || "2026-27").trim();
  const description = String(req.body?.description || "").trim();

  if (!req.file) {
    return res.status(400).json({ error: "Please attach a syllabus file (PDF, DOC, DOCX, or image)." });
  }

  if (!title || !branch || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file.path);
    return res.status(400).json({
      error: "Title, Branch, and Semester (1 to 6) are required.",
    });
  }

  try {
    const creator = await User.findByPk(req.user.sub).catch(() => null);

    const item = await SyllabusItem.create({
      title,
      branch,
      semester,
      syllabusType: syllabusType || "Full Semester Syllabus",
      subjectCode: subjectCode || null,
      academicYear: academicYear || "2026-27",
      description: description || null,
      fileUrl: `/uploads/syllabus/${req.file.filename}`,
      fileName: req.file.originalname,
      fileMimeType: req.file.mimetype,
      fileSize: req.file.size,
      uploadedBy: req.user.sub,
      uploadedByName: creator?.fullName || "Admin",
    });

    broadcastUpdate("SyllabusItem", { action: "created", id: item.id });
    return res.status(201).json({
      message: "Syllabus uploaded and published in real time.",
      item,
    });
  } catch (err) {
    removeUploadedFile(req.file.path);
    throw err;
  }
});

// PATCH /api/syllabus/:id — Admin only: update metadata and/or replace file
router.patch("/:id", requireRole("admin", "faculty", "director"), requireHod(), handleUpload, enforceSyllabusHodBranch, async (req, res) => {
  const item = await SyllabusItem.findByPk(req.params.id);
  if (!item) {
    removeUploadedFile(req.file?.path);
    return res.status(404).json({ error: "Syllabus item not found." });
  }

  const title =
    req.body?.title !== undefined ? String(req.body.title).trim() : item.title;
  const branch =
    req.body?.branch !== undefined ? String(req.body.branch).trim() : item.branch;
  const semester =
    req.body?.semester !== undefined ? Number(req.body.semester) : Number(item.semester);
  const syllabusType =
    req.body?.syllabusType !== undefined
      ? String(req.body.syllabusType).trim()
      : item.syllabusType;
  const subjectCode =
    req.body?.subjectCode !== undefined
      ? String(req.body.subjectCode || "").trim()
      : item.subjectCode || "";
  const academicYear =
    req.body?.academicYear !== undefined
      ? String(req.body.academicYear).trim()
      : item.academicYear;
  const description =
    req.body?.description !== undefined
      ? String(req.body.description || "").trim()
      : item.description || "";

  if (!title || !branch || !semester || semester < 1 || semester > 6) {
    removeUploadedFile(req.file?.path);
    return res.status(400).json({
      error: "Title, Branch, and Semester (1 to 6) are required.",
    });
  }

  const oldFileUrl = item.fileUrl;

  try {
    const updates = {
      title,
      branch,
      semester,
      syllabusType: syllabusType || item.syllabusType,
      subjectCode: subjectCode || null,
      academicYear: academicYear || item.academicYear,
      description: description || null,
    };

    if (req.file) {
      updates.fileUrl = `/uploads/syllabus/${req.file.filename}`;
      updates.fileName = req.file.originalname;
      updates.fileMimeType = req.file.mimetype;
      updates.fileSize = req.file.size;
    }

    await item.update(updates);

    if (req.file && oldFileUrl) {
      removeStoredFile(oldFileUrl);
    }

    broadcastUpdate("SyllabusItem", { action: "updated", id: item.id });
    return res.status(200).json({
      message: "Syllabus updated in real time.",
      item,
    });
  } catch (err) {
    removeUploadedFile(req.file?.path);
    throw err;
  }
});

// DELETE /api/syllabus/:id — Admin only
router.delete("/:id", requireRole("admin", "faculty", "director"), requireHod(), enforceSyllabusHodBranch, async (req, res) => {
  const item = await SyllabusItem.findByPk(req.params.id);
  if (!item) {
    return res.status(404).json({ error: "Syllabus item not found." });
  }

  const oldFileUrl = item.fileUrl;
  await item.destroy();
  removeStoredFile(oldFileUrl);

  broadcastUpdate("SyllabusItem", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Syllabus deleted." });
});

module.exports = router;