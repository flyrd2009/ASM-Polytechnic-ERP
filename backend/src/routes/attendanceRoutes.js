const express = require("express");
const router = express.Router();

const attendanceController = require("../controllers/attendanceController");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { validateMarkAttendance } = require("../middleware/validators");

router.use(requireAuth);

// Self-service (student & linked parent)
router.get("/me", requireRole("student", "parent"), attendanceController.getMyAttendance);

// Admin/faculty (and parent strictly for their linked child)
router.get("/class", requireRole("admin", "faculty", "director"), attendanceController.getClassForDate);
router.post("/mark", requireRole("admin", "faculty", "director"), validateMarkAttendance, attendanceController.markAttendance);
router.get("/student/:studentId", requireRole("admin", "faculty", "parent", "director"), attendanceController.getStudentAttendance);

module.exports = router;