const express = require("express");
const { Op } = require("sequelize");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const router = express.Router();

const { Homework, User, Student, Parent } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");
const { notifyBranchSemester } = require("../utils/notifier");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "homework");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 10 }, // Up to 10 files, 15MB each
});

router.use(requireAuth);

// GET /api/homework — All authenticated roles can read
router.get("/", async (req, res) => {
  const { branch, semester } = req.query;
  const role = String(req.user?.role || "").toLowerCase();
  const where = {};

  if (role === "student") {
    const st = await Student.findOne({ where: { userId: req.user.sub } });
    if (!st) return res.status(200).json({ homework: [] });
    where.branch = st.branch;
    where.semester = Number(st.currentSemester);
  } else if (role === "parent") {
    const parent = await Parent.findOne({ where: { userId: req.user.sub } });
    const children = parent ? await Student.findAll({ where: { parentId: parent.id } }) : [];
    if (!children.length) return res.status(200).json({ homework: [] });
    let pairs = children.map((c) => ({
      branch: c.branch,
      semester: Number(c.currentSemester),
    }));
    if (branch && branch !== "ALL") {
      pairs = pairs.filter((p) => String(p.branch) === String(branch));
    }
    if (semester && semester !== "ALL") {
      const semNum = Number(semester);
      if (semNum >= 1 && semNum <= 6) {
        pairs = pairs.filter((p) => p.semester === semNum);
      }
    }
    if (!pairs.length) return res.status(200).json({ homework: [] });
    where[Op.or] = pairs;
  } else {
    if (branch && branch !== "ALL") where.branch = branch;
    if (semester && semester !== "ALL") {
      const semNum = Number(semester);
      if (semNum >= 1 && semNum <= 6) where.semester = semNum;
    }
  }

  const list = await Homework.findAll({
    where,
    order: [["createdAt", "DESC"]],
  });

  return res.status(200).json({ homework: list });
});

// POST /api/homework — Only Admin & Faculty can upload homework + multiple files
router.post(
  "/",
  requireRole("faculty"),
  upload.array("files", 10),
  async (req, res) => {
    const { title, subject, description, branch, semester, dueDate } = req.body;
    const semNum = Number(semester);

    if (!title || !branch || !semNum || semNum < 1 || semNum > 6) {
      return res.status(400).json({
        error: "Title, valid 7 BTE Branch, and Semester (1 to 6) are required.",
      });
    }

    const creator = await User.findByPk(req.user.sub);
    const attachments = (req.files || []).map((f) => ({
      name: f.originalname,
      url: `/uploads/homework/${f.filename}`,
      size: f.size,
      mimeType: f.mimetype,
    }));

    const item = await Homework.create({
      title: String(title).trim(),
      subject: String(subject || "").trim() || "General",
      description: String(description || "").trim(),
      branch: String(branch).trim(),
      semester: semNum,
      dueDate: dueDate || null,
      attachments,
      createdBy: req.user.sub,
      createdByName: creator?.fullName || req.user.role,
    });

    broadcastUpdate("Homework", { action: "created", id: item.id });
    try {
      await notifyBranchSemester({
        branch: item.branch,
        semester: item.semester,
        includeParents: true,
        senderUserId: req.user.sub,
        type: "homework",
        priority: "normal",
        title: `New Homework: ${item.subject}`,
        message: `${item.title} (${item.branch}, Sem ${item.semester})${item.dueDate ? " • Due: " + item.dueDate : ""}`,
        voiceText: `New homework in ${item.subject}. ${item.title}.`,
        link: "/homework",
        entityType: "Homework",
        entityId: String(item.id),
      });
    } catch (notifyErr) {
      console.warn("Homework notification skipped:", notifyErr.message);
    }
    return res.status(201).json({ message: "Homework published.", homework: item });
  }
);

// DELETE /api/homework/:id — Only Admin & Faculty
router.delete("/:id", requireRole("faculty"), async (req, res) => {
  const item = await Homework.findByPk(req.params.id);
  if (!item) return res.status(404).json({ error: "Homework not found." });

  await item.destroy();
  broadcastUpdate("Homework", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Homework deleted." });
});

module.exports = router;