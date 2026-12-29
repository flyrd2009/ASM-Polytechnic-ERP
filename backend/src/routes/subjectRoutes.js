const express = require("express");
const { Op } = require("sequelize");
const router = express.Router();

const models = require("../models");
const { Department, Subject, FacultyAssignment, SUBJECT_TYPES, User, Student } = models;
const { requireAuth } = require("../middleware/auth");
const { requireRole, requireHod } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { getParentChildren } = require("../utils/erpHelpers");
const { extractBranchShortCode } = require("../utils/loginId");
const { getFacultyScope } = require("../utils/facultyScope");

const TYPE_SET = new Set(SUBJECT_TYPES || ["theory", "practical", "project", "elective"]);

const DEFAULT_DEPARTMENTS = [
  { name: "Computer Science & Engineering", code: "CS", description: "Diploma in Computer Science & Engineering" },
  { name: "Information Technology", code: "IT", description: "Diploma in Information Technology" },
  { name: "Electrical Engineering", code: "EE", description: "Diploma in Electrical Engineering" },
  { name: "Electronics Engineering", code: "EC", description: "Diploma in Electronics Engineering" },
  { name: "Mechanical Engineering", code: "ME", description: "Diploma in Mechanical Engineering" },
  { name: "Civil Engineering", code: "CE", description: "Diploma in Civil Engineering" },
];

async function ensureDefaultDepartments() {
  const count = await Department.count();
  if (count === 0) {
    for (const d of DEFAULT_DEPARTMENTS) {
      await Department.findOrCreate({
        where: { code: d.code },
        defaults: { ...d, isActive: true, createdByLoginId: "system" },
      });
    }
  }
}

async function getViewerContext(req) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin") {
    return { role, isAdmin: true, isHod: false, canManageSubjects: true, canManageDepartments: true, hodBranchCode: null, department: null, assignments: [], subjectIds: [] };
  }
  if (role === "faculty") {
    const scope = await getFacultyScope(req.user.sub);
    return {
      role,
      isAdmin: false,
      isHod: scope.isHod,
      canManageSubjects: scope.isHod,
      canManageDepartments: false,
      hodBranchCode: scope.hodBranchCode,
      department: scope.department,
      assignments: scope.assignments,
      subjectIds: scope.subjectIds,
    };
  }
  return { role, isAdmin: false, isHod: false, canManageSubjects: false, canManageDepartments: false, hodBranchCode: null, department: null, assignments: [], subjectIds: [] };
}

function enforceHodBranch(ctx, targetBranchOrCode, res) {
  if (ctx.isAdmin || !ctx.hodBranchCode) return true;
  const code = extractBranchShortCode(targetBranchOrCode);
  if (code !== ctx.hodBranchCode) {
    res.status(403).json({
      error: `HOD can only manage subjects and assignments within department '${ctx.hodBranchCode}'.`,
    });
    return false;
  }
  return true;
}

router.use(requireAuth);

// -----------------------------------------------------------------------------
// META (also supplies facultyOptions cleanly ONLY for Admin/HOD)
// -----------------------------------------------------------------------------
router.get("/meta", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  await ensureDefaultDepartments();
  const ctx = await getViewerContext(req);
  const departments = await Department.findAll({
    where: ctx.isAdmin ? {} : { isActive: true },
    order: [["name", "ASC"]],
  });

  let facultyOptions = [];
  if (ctx.canManageSubjects && User) {
    const rawFaculty = await User.findAll({
      where: { role: "faculty", status: "active" },
      attributes: ["id", "fullName", "loginId", "subRole", "department", "designation"],
      order: [["fullName", "ASC"]],
    });
    facultyOptions = ctx.isAdmin
      ? rawFaculty
      : rawFaculty.filter((f) => {
          const isOtherHod = String(f.subRole || "").toLowerCase() === "hod" && String(f.id) !== String(req.user.sub);
          if (isOtherHod) return false;
          if (!ctx.hodBranchCode) return true;
          return extractBranchShortCode(f.department) === ctx.hodBranchCode;
        });
  }

  let hodOptions = [];
  if (ctx.isAdmin && User) {
    hodOptions = await User.findAll({
      where: { role: { [Op.in]: ["faculty", "admin"] }, status: "active" },
      attributes: ["id", "fullName", "loginId", "role", "subRole", "department"],
      order: [["fullName", "ASC"]],
    });
  }

  return res.status(200).json({
    subjectTypes: SUBJECT_TYPES,
    departments,
    facultyOptions,
    hodOptions,
    canManageSubjects: ctx.canManageSubjects,
    canManageDepartments: ctx.canManageDepartments,
    isHod: ctx.isHod,
    hodBranchCode: ctx.hodBranchCode,
    department: ctx.department,
  });
});

// -----------------------------------------------------------------------------
// DEPARTMENTS (Admin Full CRUD with Soft-Deactivate; others Read-Only)
// -----------------------------------------------------------------------------
router.get("/departments", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  await ensureDefaultDepartments();
  const role = String(req.user.role || "").toLowerCase();
  const includeInactive = role === "admin" && req.query?.includeInactive === "true";
  const departments = await Department.findAll({
    where: includeInactive ? {} : { isActive: true },
    order: [["name", "ASC"]],
  });
  return res.status(200).json({ departments });
});

router.post("/departments", requireRole("admin"), async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const rawCode = String(req.body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const code = rawCode || extractBranchShortCode(name);
  const description = String(req.body?.description || "").trim().slice(0, 280) || null;
  const hodUserId = String(req.body?.hodUserId || "").trim() || null;

  if (name.length < 3 || !code) {
    return res.status(400).json({ error: "Department name (min 3 chars) and code are required." });
  }

  const all = await Department.findAll();
  const dup = all.find((d) => d.name.toLowerCase() === name.toLowerCase() || d.code.toLowerCase() === code.toLowerCase());
  if (dup) {
    return res.status(409).json({ error: "Department with that name or code already exists." });
  }

  let hodName = null;
  let validHodId = null;
  if (hodUserId && User) {
    const hod = await User.findByPk(hodUserId, { attributes: ["id", "fullName", "role", "status"] });
    if (!hod || !["admin", "faculty"].includes(String(hod.role).toLowerCase()) || hod.status !== "active") {
      return res.status(400).json({ error: "Selected HOD must be an active Faculty or Admin user." });
    }
    validHodId = hod.id;
    hodName = hod.fullName;
  }

  const dept = await Department.create({
    name,
    code,
    hodUserId: validHodId,
    hodName,
    description,
    isActive: true,
    createdByLoginId: req.user.loginId || "admin",
  });

  await logAudit(req, { action: "department.create", resource: "Department", resourceId: dept.id, details: { name, code, hodName } });
  broadcastUpdate("Department", { action: "created", id: dept.id });
  return res.status(201).json({ message: "Department created.", department: dept });
});

router.patch("/departments/:id", requireRole("admin"), async (req, res) => {
  const dept = await Department.findByPk(req.params.id);
  if (!dept) return res.status(404).json({ error: "Department not found." });

  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 3) return res.status(400).json({ error: "Department name must be at least 3 chars." });
    const dup = await Department.findOne({ where: { id: { [Op.ne]: dept.id }, name } });
    if (dup) return res.status(409).json({ error: "Another department already uses that name." });
    dept.name = name;
  }
  if (req.body?.code !== undefined) {
    const code = String(req.body.code).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) return res.status(400).json({ error: "Department code cannot be empty." });
    const dup = await Department.findOne({ where: { id: { [Op.ne]: dept.id }, code } });
    if (dup) return res.status(409).json({ error: "Another department already uses that code." });
    dept.code = code;
  }
  if (req.body?.description !== undefined) {
    dept.description = String(req.body.description).trim().slice(0, 280) || null;
  }
  if (req.body?.hodUserId !== undefined) {
    const hodId = String(req.body.hodUserId || "").trim();
    if (!hodId) {
      dept.hodUserId = null;
      dept.hodName = null;
    } else {
      const hod = await User.findByPk(hodId, { attributes: ["id", "fullName", "role", "status"] });
      if (!hod || !["admin", "faculty"].includes(String(hod.role).toLowerCase()) || hod.status !== "active") {
        return res.status(400).json({ error: "Selected HOD must be an active Faculty or Admin user." });
      }
      dept.hodUserId = hod.id;
      dept.hodName = hod.fullName;
    }
  }

  await dept.save();
  await logAudit(req, { action: "department.update", resource: "Department", resourceId: dept.id, details: { name: dept.name, code: dept.code, hodName: dept.hodName } });
  broadcastUpdate("Department", { action: "updated", id: dept.id });
  return res.status(200).json({ message: "Department updated.", department: dept });
});

router.patch("/departments/:id/status", requireRole("admin"), async (req, res) => {
  const dept = await Department.findByPk(req.params.id);
  if (!dept) return res.status(404).json({ error: "Department not found." });
  const isActive = Boolean(req.body?.isActive);
  dept.isActive = isActive;
  await dept.save();
  await logAudit(req, { action: "department.status_change", resource: "Department", resourceId: dept.id, details: { isActive } });
  broadcastUpdate("Department", { action: "updated", id: dept.id });
  return res.status(200).json({ message: isActive ? "Department reactivated." : "Department deactivated.", department: dept });
});

router.delete("/departments/:id", requireRole("admin"), async (req, res) => {
  await logAudit(req, { action: "department.delete_blocked", resource: "Department", resourceId: req.params.id });
  return res.status(403).json({ error: "Hard delete is disabled. Deactivate the department instead." });
});

// -----------------------------------------------------------------------------
// FACULTY-CLASS ASSIGNMENTS (Must stay BEFORE /:id!)
// -----------------------------------------------------------------------------
router.get("/assignments", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const ctx = await getViewerContext(req);
  const all = await FacultyAssignment.findAll({
    order: [["academicSession", "DESC"], ["semester", "ASC"], ["subjectCode", "ASC"]],
  });

  let rows = all;
  if (ctx.isAdmin) {
    if (req.query?.includeInactive !== "true") rows = rows.filter((a) => a.isActive);
  } else if (ctx.role === "faculty") {
    if (ctx.isHod) {
      if (ctx.hodBranchCode) rows = rows.filter((a) => a.branchCode === ctx.hodBranchCode);
      if (req.query?.includeInactive !== "true") rows = rows.filter((a) => a.isActive);
    } else {
      rows = rows.filter((a) => String(a.facultyUserId) === String(req.user.sub) && a.isActive);
    }
  } else if (ctx.role === "student") {
    const st = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    if (!st) return res.status(200).json({ assignments: [] });
    const myCode = extractBranchShortCode(st.branch);
    rows = rows.filter((a) => a.isActive && a.branchCode === myCode && Number(a.semester) === Number(st.currentSemester));
  } else if (ctx.role === "parent") {
    const children = await getParentChildren(models, req.user.sub);
    const meta = children.map((c) => ({ code: extractBranchShortCode(c.branch), sem: Number(c.currentSemester) }));
    rows = rows.filter((a) => a.isActive && meta.some((m) => m.code === a.branchCode && m.sem === Number(a.semester)));
  }

  return res.status(200).json({ assignments: rows });
});

router.post("/assignments", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  const ctx = await getViewerContext(req);
  const facultyUserId = String(req.body?.facultyUserId || "").trim();
  const subjectId = String(req.body?.subjectId || "").trim();
  const section = String(req.body?.section || "A").trim().toUpperCase().slice(0, 15) || "A";
  const academicSession = String(req.body?.academicSession || "2026-27").trim().slice(0, 30) || "2026-27";

  if (!facultyUserId || !subjectId) {
    return res.status(400).json({ error: "Faculty member and Subject are required." });
  }

  const [faculty, subject] = await Promise.all([
    User.findByPk(facultyUserId, { attributes: ["id", "fullName", "loginId", "role", "status"] }),
    Subject.findByPk(subjectId),
  ]);

  if (!faculty || String(faculty.role).toLowerCase() !== "faculty" || faculty.status !== "active") {
    return res.status(400).json({ error: "Selected user must be an active Faculty member." });
  }
  if (!subject || !subject.isActive) {
    return res.status(404).json({ error: "Selected subject not found or inactive." });
  }
  if (!enforceHodBranch(ctx, subject.branchCode, res)) return;

  const existing = await FacultyAssignment.findOne({
    where: { facultyUserId, subjectId, section, academicSession, isActive: true },
  });
  if (existing) {
    return res.status(409).json({ error: "This faculty member is already assigned to this subject, section, and session." });
  }

  const assignment = await FacultyAssignment.create({
    facultyUserId: faculty.id,
    facultyLoginId: faculty.loginId,
    facultyName: faculty.fullName,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    branch: subject.branch,
    branchCode: subject.branchCode,
    semester: subject.semester,
    section,
    academicSession,
    isActive: true,
    assignedById: req.user.sub,
    assignedByLoginId: req.user.loginId || req.user.role,
  });

  await logAudit(req, {
    action: "faculty_assignment.create",
    resource: "FacultyAssignment",
    resourceId: assignment.id,
    details: { facultyLoginId: faculty.loginId, subjectCode: subject.code, branchCode: subject.branchCode, semester: subject.semester, section, academicSession },
  });
  broadcastUpdate("FacultyAssignment", { action: "created", id: assignment.id });
  return res.status(201).json({ message: "Faculty assigned to subject.", assignment });
});

router.patch("/assignments/:id/status", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  const ctx = await getViewerContext(req);
  const assignment = await FacultyAssignment.findByPk(req.params.id);
  if (!assignment) return res.status(404).json({ error: "Assignment not found." });
  if (!enforceHodBranch(ctx, assignment.branchCode, res)) return;

  const isActive = Boolean(req.body?.isActive);
  assignment.isActive = isActive;
  await assignment.save();

  await logAudit(req, {
    action: "faculty_assignment.status_change",
    resource: "FacultyAssignment",
    resourceId: assignment.id,
    details: { isActive, subjectCode: assignment.subjectCode, facultyLoginId: assignment.facultyLoginId },
  });
  broadcastUpdate("FacultyAssignment", { action: "updated", id: assignment.id });
  return res.status(200).json({ message: isActive ? "Assignment reactivated." : "Assignment deactivated.", assignment });
});

router.delete("/assignments/:id", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  await logAudit(req, { action: "faculty_assignment.delete_blocked", resource: "FacultyAssignment", resourceId: req.params.id });
  return res.status(403).json({ error: "Hard delete is disabled. Deactivate the assignment instead." });
});

// -----------------------------------------------------------------------------
// SUBJECTS (Level 3 Role/Class/Assignment Scoped)
// -----------------------------------------------------------------------------
router.get("/", requireRole("admin", "faculty", "student", "parent", "director"), async (req, res) => {
  const ctx = await getViewerContext(req);
  const all = await Subject.findAll({
    order: [["branchCode", "ASC"], ["semester", "ASC"], ["code", "ASC"]],
  });

  let scope = "all";
  let userBranch = null;
  let userSemester = null;
  let rows = all;

  if (ctx.isAdmin) {
    scope = "admin_all";
    if (req.query?.includeInactive !== "true") rows = rows.filter((s) => s.isActive);
  } else if (ctx.role === "faculty") {
    if (ctx.isHod) {
      scope = "hod_department";
      if (ctx.hodBranchCode) rows = rows.filter((s) => s.branchCode === ctx.hodBranchCode);
      if (req.query?.includeInactive !== "true") rows = rows.filter((s) => s.isActive);
    } else {
      scope = "assigned_only";
      const assignedSet = new Set(ctx.subjectIds);
      rows = rows.filter((s) => s.isActive && assignedSet.has(String(s.id)));
    }
  } else if (ctx.role === "student") {
    scope = "own_semester";
    const st = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    if (!st) {
      return res.status(200).json({ subjects: [], scope, canManageSubjects: false, userBranch: null, userSemester: null });
    }
    userBranch = st.branch;
    userSemester = Number(st.currentSemester);
    const myCode = extractBranchShortCode(st.branch);
    rows = rows.filter((s) => s.isActive && s.branchCode === myCode && Number(s.semester) === userSemester);
  } else if (ctx.role === "parent") {
    scope = "linked_children";
    const children = await getParentChildren(models, req.user.sub);
    const meta = children.map((c) => ({ code: extractBranchShortCode(c.branch), sem: Number(c.currentSemester) }));
    rows = rows.filter((s) => s.isActive && meta.some((m) => m.code === s.branchCode && m.sem === Number(s.semester)));
  }

  // Optional query filters
  const branchF = String(req.query?.branch || "").trim();
  const semF = Number(req.query?.semester);
  const typeF = String(req.query?.subjectType || "").trim().toLowerCase();
  const search = String(req.query?.search || "").trim().toLowerCase();

  if (branchF && branchF.toUpperCase() !== "ALL") {
    const code = extractBranchShortCode(branchF);
    rows = rows.filter((s) => s.branchCode === code || String(s.branch).toLowerCase().includes(branchF.toLowerCase()));
  }
  if (Number.isInteger(semF) && semF >= 1 && semF <= 6) {
    rows = rows.filter((s) => Number(s.semester) === semF);
  }
  if (typeF && TYPE_SET.has(typeF)) {
    rows = rows.filter((s) => s.subjectType === typeF);
  }
  if (search) {
    rows = rows.filter((s) => `${s.code} ${s.name} ${s.branch} ${s.subjectType}`.toLowerCase().includes(search));
  }

  return res.status(200).json({
    subjects: rows,
    scope,
    canManageSubjects: ctx.canManageSubjects,
    canManageDepartments: ctx.canManageDepartments,
    hodBranchCode: ctx.hodBranchCode,
    userBranch,
    userSemester,
  });
});

router.post("/", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  await ensureDefaultDepartments();
  const ctx = await getViewerContext(req);

  const code = String(req.body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const name = String(req.body?.name || "").trim();
  const branch = String(req.body?.branch || "").trim();
  const branchCode = extractBranchShortCode(branch);
  const semester = Number(req.body?.semester);
  const subjectType = String(req.body?.subjectType || "theory").trim().toLowerCase();
  const credits = Number(req.body?.credits ?? 4);
  const maxMarks = Number(req.body?.maxMarks ?? 100);

  if (!code || name.length < 2 || !branch || !Number.isInteger(semester) || semester < 1 || semester > 6) {
    return res.status(400).json({ error: "Code, Subject Name, Branch, and Semester (1-6) are required." });
  }
  if (!TYPE_SET.has(subjectType)) {
    return res.status(400).json({ error: "Invalid subjectType." });
  }
  if (!Number.isFinite(credits) || credits < 0.5 || credits > 12) {
    return res.status(400).json({ error: "Credits must be between 0.5 and 12." });
  }
  if (!Number.isInteger(maxMarks) || maxMarks < 10 || maxMarks > 500) {
    return res.status(400).json({ error: "Max marks must be an integer between 10 and 500." });
  }
  if (!enforceHodBranch(ctx, branchCode, res)) return;

  const existing = await Subject.findOne({ where: { code } });
  if (existing) return res.status(409).json({ error: `Subject code '${code}' already exists.` });

  const dept = await Department.findOne({ where: { code: branchCode } });

  const subject = await Subject.create({
    code,
    name,
    branch,
    branchCode,
    semester,
    departmentId: dept ? dept.id : null,
    subjectType,
    credits: Number(credits.toFixed(1)),
    maxMarks,
    isActive: true,
    createdByLoginId: req.user.loginId || req.user.role,
  });

  await logAudit(req, {
    action: "subject.create",
    resource: "Subject",
    resourceId: subject.id,
    details: { code, name, branchCode, semester, subjectType },
  });
  broadcastUpdate("Subject", { action: "created", id: subject.id });
  return res.status(201).json({ message: `Subject '${code}' added.`, subject });
});

router.patch("/:id", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  const ctx = await getViewerContext(req);
  const subject = await Subject.findByPk(req.params.id);
  if (!subject) return res.status(404).json({ error: "Subject not found." });
  if (!enforceHodBranch(ctx, subject.branchCode, res)) return;

  if (req.body?.code !== undefined) {
    const code = String(req.body.code).trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (!code) return res.status(400).json({ error: "Subject code cannot be empty." });
    const dup = await Subject.findOne({ where: { id: { [Op.ne]: subject.id }, code } });
    if (dup) return res.status(409).json({ error: `Subject code '${code}' already exists.` });
    subject.code = code;
  }
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 2) return res.status(400).json({ error: "Subject name must be at least 2 characters." });
    subject.name = name;
  }
  if (req.body?.branch !== undefined) {
    const branch = String(req.body.branch).trim();
    const nextCode = extractBranchShortCode(branch);
    if (!enforceHodBranch(ctx, nextCode, res)) return;
    subject.branch = branch;
    subject.branchCode = nextCode;
    const dept = await Department.findOne({ where: { code: nextCode } });
    subject.departmentId = dept ? dept.id : null;
  }
  if (req.body?.semester !== undefined) {
    const sem = Number(req.body.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 6) {
      return res.status(400).json({ error: "Semester must be between 1 and 6." });
    }
    subject.semester = sem;
  }
  if (req.body?.subjectType !== undefined) {
    const st = String(req.body.subjectType).trim().toLowerCase();
    if (!TYPE_SET.has(st)) return res.status(400).json({ error: "Invalid subjectType." });
    subject.subjectType = st;
  }
  if (req.body?.credits !== undefined) {
    const c = Number(req.body.credits);
    if (!Number.isFinite(c) || c < 0.5 || c > 12) return res.status(400).json({ error: "Invalid credits." });
    subject.credits = Number(c.toFixed(1));
  }
  if (req.body?.maxMarks !== undefined) {
    const mm = Number(req.body.maxMarks);
    if (!Number.isInteger(mm) || mm < 10 || mm > 500) return res.status(400).json({ error: "Invalid max marks." });
    subject.maxMarks = mm;
  }

  await subject.save();
  await logAudit(req, { action: "subject.update", resource: "Subject", resourceId: subject.id, details: { code: subject.code, branchCode: subject.branchCode, semester: subject.semester } });
  broadcastUpdate("Subject", { action: "updated", id: subject.id });
  return res.status(200).json({ message: "Subject updated.", subject });
});

router.patch("/:id/status", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  const ctx = await getViewerContext(req);
  const subject = await Subject.findByPk(req.params.id);
  if (!subject) return res.status(404).json({ error: "Subject not found." });
  if (!enforceHodBranch(ctx, subject.branchCode, res)) return;

  const isActive = Boolean(req.body?.isActive);
  subject.isActive = isActive;
  await subject.save();

  await logAudit(req, { action: "subject.status_change", resource: "Subject", resourceId: subject.id, details: { isActive, code: subject.code } });
  broadcastUpdate("Subject", { action: "updated", id: subject.id });
  return res.status(200).json({ message: isActive ? "Subject reactivated." : "Subject deactivated.", subject });
});

router.delete("/:id", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  await logAudit(req, { action: "subject.delete_blocked", resource: "Subject", resourceId: req.params.id });
  return res.status(403).json({ error: "Hard delete is disabled. Deactivate the subject instead." });
});


// -----------------------------------------------------------------------------
// HOD BRANCH ROSTER (Strictly scoped to HOD's own branch; no other HODs)
// -----------------------------------------------------------------------------
router.get("/hod-roster", requireRole("admin", "faculty", "director"), requireHod(), async (req, res) => {
  const ctx = await getViewerContext(req);
  const { Student } = require("../models");
  const allFaculty = await User.findAll({
    where: { role: "faculty", status: "active" },
    attributes: ["id", "fullName", "loginId", "subRole", "department", "designation", "email", "phone"],
    order: [["fullName", "ASC"]],
  });
  const faculty = ctx.isAdmin
    ? allFaculty
    : allFaculty.filter((f) => {
        const isOtherHod = String(f.subRole || "").toLowerCase() === "hod" && String(f.id) !== String(req.user.sub);
        if (isOtherHod) return false;
        if (!ctx.hodBranchCode) return true;
        return extractBranchShortCode(f.department) === ctx.hodBranchCode;
      });

  const allStudents = Student
    ? await Student.findAll({
        include: User ? [{ model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "status"], required: false }] : [],
        order: [["enrollmentNo", "ASC"]],
      })
    : [];
  const students = ctx.isAdmin
    ? allStudents
    : allStudents.filter((s) => !ctx.hodBranchCode || extractBranchShortCode(s.branch) === ctx.hodBranchCode);

  return res.status(200).json({
    branchCode: ctx.hodBranchCode || "ALL",
    department: ctx.department || "All Branches",
    faculty,
    students: students.map((s) => ({
      id: s.id,
      userId: s.userId,
      enrollmentNo: s.enrollmentNo,
      branch: s.branch,
      currentSemester: s.currentSemester,
      fullName: s.User?.fullName || s.enrollmentNo,
      loginId: s.User?.loginId || s.enrollmentNo,
      email: s.User?.email || "",
      phone: s.User?.phone || "",
      status: s.User?.status || s.admissionStatus || "active",
    })),
  });
});

module.exports = router;