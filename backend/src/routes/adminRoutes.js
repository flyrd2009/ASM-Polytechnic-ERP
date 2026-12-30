const express = require("express");
const router = express.Router();

const adminController = require("../controllers/adminController");
const seatController = require("../controllers/seatController");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { validateCreateUser, validateUpdateUser } = require("../middleware/validators");
const { handlePhotoUpload } = require("../middleware/upload");
const { uploadUserPhoto } = require("../controllers/photoController");
const { User, Student, Parent, AuditLog } = require("../models");
const { auditMiddleware } = require("../utils/audit");
const { hashPassword } = require("../utils/password");

// Every route here is admin-only
router.use(requireAuth, requireRole("admin"));

function rejectAdminDirectorWrite(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin" || role === "director") {
    return res.status(403).json({ error: "This resource is view-only for Admin/Director." });
  }
  return next();
}

router.get("/users", adminController.listUsers);
router.post("/users", rejectAdminDirectorWrite, validateCreateUser, adminController.createUser);
router.patch("/users/:userId", rejectAdminDirectorWrite, validateUpdateUser, auditMiddleware("user.update", "User", "userId"), adminController.updateUser);
router.post("/users/:userId/photo", rejectAdminDirectorWrite, handlePhotoUpload, uploadUserPhoto);
router.post("/users/:userId/unlock", rejectAdminDirectorWrite, adminController.unlockUser);
router.patch("/users/:userId/status", rejectAdminDirectorWrite, auditMiddleware("user.status_change", "User", "userId"), adminController.setUserStatus);
router.post("/users/:userId/offboard", rejectAdminDirectorWrite, seatController.offboardUser);
router.post("/seats/handover", rejectAdminDirectorWrite, seatController.handoverSeat);
router.get("/seats/tenures", seatController.listSeatTenures);
router.delete("/users/:userId", rejectAdminDirectorWrite, auditMiddleware("user.delete", "User", "userId"), adminController.deleteUser);
router.post("/users/:userId/reset-password", rejectAdminDirectorWrite, auditMiddleware("user.password_reset", "User", "userId"), adminController.adminResetPassword);

// Bulk Excel Student Import (Semesters 1-6)
router.post("/students/import", rejectAdminDirectorWrite, async (req, res) => {
  const rows = Array.isArray(req.body?.students) ? req.body.students : [];
  if (rows.length === 0) {
    return res.status(400).json({ error: "No student rows provided for import." });
  }

  let imported = 0;
  let skipped = 0;

  for (const row of rows) {
    const enrollmentNo = String(row.enrollmentNo || "").trim();
    const fullName = String(row.fullName || "").trim();
    const branch = String(row.branch || "").trim();
    const sem = Number(row.semester || 1);

    if (!enrollmentNo || !fullName || !branch || sem < 1 || sem > 6) {
      skipped += 1;
      continue;
    }

    const existingStudent = await Student.findOne({ where: { enrollmentNo } });
    const existingUser = await User.findOne({ where: { loginId: enrollmentNo } });
    if (existingStudent || existingUser) {
      skipped += 1;
      continue;
    }

    const email =
      String(row.email || "").trim().toLowerCase() ||
      `${enrollmentNo.toLowerCase()}@asmpolytechnic.edu.in`;
    const passwordHash = await hashPassword(String(row.password || "Student@123"));

    const user = await User.create({
      loginId: enrollmentNo,
      email,
      fullName,
      phone: String(row.phone || "").trim() || null,
      passwordHash,
      role: "student",
      status: "active",
      forcePasswordReset: false,
    });

    const student = await Student.create({
      userId: user.id,
      enrollmentNo,
      branch,
      batchYear: Number(row.batchYear) || new Date().getFullYear(),
      currentSemester: sem,
      guardianName: String(row.fatherName || "").trim() || null,
      guardianPhone: String(row.parentPhone || "").trim() || null,
      address: String(row.address || "").trim() || null,
      admissionStatus: "active",
    });

    const parentPhone = String(row.parentPhone || "").trim();
    const fatherName = String(row.fatherName || "").trim();
    if (fatherName && parentPhone && Parent) {
      const parentLoginId = `P-${enrollmentNo}`;
      const existingParentUser = await User.findOne({ where: { loginId: parentLoginId } });
      if (!existingParentUser) {
        const parentUser = await User.create({
          loginId: parentLoginId,
          email: `${parentLoginId.toLowerCase()}@asmpolytechnic.edu.in`,
          fullName: fatherName,
          phone: parentPhone,
          passwordHash,
          role: "parent",
          status: "active",
          forcePasswordReset: false,
        });
        const parentRecord = await Parent.create({
          userId: parentUser.id,
          fullName: fatherName,
          phone: parentPhone,
          relationToStudent: "Father",
          address: String(row.address || "").trim() || null,
        });
        await student.update({ parentId: parentRecord.id });
      }
    }

    imported += 1;
  }

  return res.status(200).json({
    message: `Imported ${imported} students successfully.`,
    imported,
    skipped,
  });
});

router.get("/security-settings", adminController.getSecuritySettings);
router.patch("/security-settings/:role", rejectAdminDirectorWrite, auditMiddleware("security.update", "SecuritySetting", "role"), adminController.updateSecuritySettings);


// GET /api/admin/audit-logs — Admin-only audit trail viewer
router.get("/audit-logs", async (req, res) => {
  const where = {};
  if (req.query.action) where.action = String(req.query.action).trim();
  if (req.query.resource) where.resource = String(req.query.resource).trim();
  if (req.query.actorRole) where.actorRole = String(req.query.actorRole).trim().toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const logs = await AuditLog.findAll({ where, order: [["createdAt", "DESC"]], limit });
  return res.status(200).json({ logs });
});
module.exports = router;