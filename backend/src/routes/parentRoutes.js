const express = require("express");
const router = express.Router();

const parentController = require("../controllers/parentController");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { validateCreateParent, validateUpdateParent, validateBulkCreateStudents, validateBulkUpdateStudents } = require("../middleware/validators");

// Admin/faculty management
router.use(requireAuth);

// Admin-only routes
router.post("/", requireRole("admin"), validateCreateParent, parentController.createParent);
router.get("/", requireRole("admin", "faculty", "director"), parentController.listParents);
router.post("/bulk-create-students", requireRole("admin"), validateBulkCreateStudents, parentController.bulkCreateStudents);
router.post("/bulk-update-students", requireRole("admin"), validateBulkUpdateStudents, parentController.bulkUpdateStudents);
router.get("/:parentId", requireRole("admin", "faculty", "director"), parentController.getParent);
router.patch("/:parentId", requireRole("admin"), validateUpdateParent, parentController.updateParent);
router.post("/:parentId/link-students", requireRole("admin"), parentController.linkStudents);
router.post("/:parentId/unlink-students", requireRole("admin"), parentController.unlinkStudents);
router.delete("/:parentId", requireRole("admin"), parentController.deleteParent);

// Parent self-service (role="parent")
router.get("/me/children", requireRole("parent"), parentController.getMyChildren);
router.post("/me/select-child", requireRole("parent"), parentController.selectChild);
router.get("/me/children/:childId", requireRole("parent"), parentController.getChildDetails);

module.exports = router;