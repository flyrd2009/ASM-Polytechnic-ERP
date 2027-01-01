function buildEffectiveScope(user, assignments = []) {
  const baseRole = String(user?.role || "").toLowerCase();
  const isSuper = ["super_admin", "superadmin", "director", "admin"].includes(baseRole);

  if (isSuper) {
    return {
      isGlobal: true,
      canManageMapping: true,
      canPromoteSemester: true,
      firstYearAllBranches: true,
      allowedBranches: "*",
      allowedYears: [1, 2, 3],
      subjectIds: "*",
      partialStudentEdit: false,
      activeScopes: ["GLOBAL_ADMIN"],
    };
  }

  const allowedBranches = new Set();
  const allowedYears = new Set();
  const subjectIds = new Set();
  const activeScopes = new Set();

  let firstYearAllBranches = false;
  let canManageMapping = false;
  let canEditStudents = false;
  let canPromoteSemester = false;
  let hasSubjectTeacherOnly = false;

  for (const row of assignments) {
    if (!row?.is_active) continue;
    activeScopes.add(row.scope_type);

    if (row.scope_type === "FIRST_YEAR_HOD") {
      firstYearAllBranches = true;
      allowedYears.add(1);
      canManageMapping = true;
      canEditStudents = true;
      canPromoteSemester = true;
    } else if (row.scope_type === "BRANCH_HOD") {
      if (row.branch_code) allowedBranches.add(row.branch_code);
      for (const y of [2, 3]) allowedYears.add(y);
      canManageMapping = true;
      canEditStudents = true;
      canPromoteSemester = true;
    } else if (row.scope_type === "CLASS_COORDINATOR") {
      if (row.branch_code) allowedBranches.add(row.branch_code);
      if (row.year_num) allowedYears.add(Number(row.year_num));
      canEditStudents = true;
    } else if (row.scope_type === "SUBJECT_TEACHER") {
      if (row.branch_code) allowedBranches.add(row.branch_code);
      if (row.year_num) allowedYears.add(Number(row.year_num));
      if (row.subject_id) subjectIds.add(Number(row.subject_id));
      hasSubjectTeacherOnly = true;
    }
  }

  if (allowedBranches.size === 0 && user?.branch_code) {
    allowedBranches.add(user.branch_code);
  }

  return {
    isGlobal: false,
    canManageMapping,
    canPromoteSemester,
    firstYearAllBranches,
    allowedBranches: Array.from(allowedBranches),
    allowedYears: Array.from(allowedYears),
    subjectIds: Array.from(subjectIds),
    partialStudentEdit: hasSubjectTeacherOnly && !canEditStudents,
    activeScopes: Array.from(activeScopes),
  };
}

function createAcademicScopeMiddleware(queryAssignments) {
  return async function resolveAcademicScope(req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const session = req.query.academic_session || req.body?.academic_session || "2026-27";
      const rows = typeof queryAssignments === "function"
        ? await queryAssignments(req.user.id, session)
        : [];
      req.scope = buildEffectiveScope(req.user, rows);
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  buildEffectiveScope,
  createAcademicScopeMiddleware,
};