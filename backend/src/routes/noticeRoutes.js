const express = require("express");
const router = express.Router();
const noticeController = require("../controllers/noticeController");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");

// Public - view notices (still requires auth to know user role)
router.get("/", requireAuth, noticeController.getNotices);

// Admin/Faculty only - create and manage notices
router.post("/", requireAuth, requireRole("admin", "faculty", "director"), noticeController.createNotice);
router.delete("/:id", requireAuth, requireRole("admin", "faculty", "director"), noticeController.deleteNotice);

module.exports = router;
