const express = require("express");
const router = express.Router();

const studentController = require("../controllers/studentController");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { auditMiddleware } = require("../utils/audit");

function pickLibraryStudentFields(s) {
  if (!s || typeof s !== "object") return s;
  return {
    id: s.id,
    userId: s.userId,
    enrollmentNo: s.enrollmentNo,
    studentCode: s.studentCode,
    branch: s.branch,
    batchYear: s.batchYear,
    batch: s.batch,
    currentSemester: s.currentSemester,
    yearLabel: s.yearLabel,
    yearSem: s.yearSem,
    admissionStatus: s.admissionStatus,
    User: s.User
      ? {
          id: s.User.id,
          fullName: s.User.fullName,
          loginId: s.User.loginId,
          status: s.User.status,
          photoUrl: s.User.photoUrl || null,
        }
      : undefined,
  };
}

function scopeForLibrary(req, res, next) {
  if (String(req.user?.role || "").toLowerCase() !== "library") return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === "object") {
      if (Array.isArray(body.students)) {
        body = { ...body, students: body.students.map(pickLibraryStudentFields) };
      }
      if (body.student) {
        body = { ...body, student: pickLibraryStudentFields(body.student) };
      }
    }
    return origJson(body);
  };
  return next();
}

const { validateCreateStudentProfile } = require("../middleware/validators");
const { handlePhotoUpload } = require("../middleware/upload");
const { uploadStudentPhoto } = require("../controllers/photoController");

router.use(requireAuth);

// Self-service (student role)
router.get("/me", requireRole("student"), studentController.getMyProfile);
router.post("/me/documents", requireRole("student"), studentController.addMyDocument);
router.post("/me/certificate-requests", requireRole("student"), studentController.requestCertificate);

// Admin/faculty management
router.post("/", requireRole("admin", "faculty", "director"), validateCreateStudentProfile, studentController.createProfile);
router.get("/", requireRole("admin", "faculty", "accounts", "library", "director"), scopeForLibrary, studentController.listStudents);
router.get("/certificate-requests", requireRole("admin", "faculty", "director"), studentController.listCertificateRequests);
router.patch("/certificate-requests/:requestId", requireRole("admin", "faculty", "director"), studentController.updateCertificateRequest);
router.get("/unlinked-accounts", requireRole("admin", "faculty", "director"), studentController.listUnlinkedStudentAccounts);
router.post("/:studentId/photo", requireRole("admin", "faculty", "director"), handlePhotoUpload, uploadStudentPhoto);
router.get("/:studentId", requireRole("admin", "faculty", "accounts", "library", "director"), scopeForLibrary, studentController.getStudent);
router.patch("/:studentId", requireRole("admin", "faculty", "director"), auditMiddleware("student.update", "Student", "studentId"), studentController.updateStudent);
router.post("/:studentId/documents", requireRole("admin", "faculty", "director"), studentController.addDocumentForStudent);
router.patch("/documents/:docId/verify", requireRole("admin", "faculty", "director"), studentController.verifyDocument);

module.exports = router;
