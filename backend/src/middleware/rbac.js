const ROLE_PERMISSIONS = {
  admin: {
    users: ["read", "write", "delete"],
    students: ["read", "write", "delete", "approve"],
    parents: ["read", "write", "delete"],
    documents: ["read", "write", "delete", "approve"],
    attendance: ["read", "write"],
    homework: ["read", "write", "delete"],
    syllabus: ["read", "write", "delete"],
    departments: ["read", "write", "approve"],
    subjects: ["read", "write", "approve"],
    assignments: ["read", "write", "approve"],
    timetable: ["read", "write", "approve"],
    results: ["read", "write", "approve"],
    library: ["read", "approve"], // Admin: Read-only on Library + approvals (no direct book/issue mutation)
    leaves: ["read", "approve"], // Admin approves/rejects; never applies
    fees: ["read", "write", "approve"], // No hard delete; reversal entry required
    expenses: ["read", "write", "approve"],
    salary: ["read", "write", "approve"],
    reconciliation: ["read", "write", "approve"],
    notices: ["read", "write", "delete"],
    messages: ["read", "write"],
    complaints: ["read", "write", "approve"], // Review/resolve; no hard delete
    approvals: ["read", "approve"],
    audit: ["read"],
    security: ["read", "write"],
  },
  faculty: {
    users: [],
    students: ["read"],
    parents: ["read"],
    documents: ["read"],
    attendance: ["read", "write"],
    homework: ["read", "write", "delete"],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"], // HOD manages branch subjects & assignments
    assignments: ["read"],
    timetable: ["read"], // Write/publish requires HOD sub-role
    results: ["read", "write"],
    library: ["read"],
    leaves: ["read", "write"], // Apply & track own leaves
    fees: [],
    expenses: [],
    salary: ["read"], // Own approved/paid slips only
    reconciliation: [],
    notices: ["read", "write"],
    messages: ["read", "write"], // Assigned classes/parents only
    complaints: [],
    approvals: ["read", "write"],
    audit: [],
    security: [],
  },
  library: {
    users: [],
    students: ["read"], // Limited library-related fields only (enforced in studentRoutes)
    parents: [],
    documents: [],
    attendance: [],
    homework: [],
    syllabus: [],
    departments: [],
    subjects: [],
    assignments: [],
    timetable: [],
    results: [],
    library: ["read", "write"], // No hard delete of issued/book records
    leaves: ["read", "write"], // Apply & track own leaves
    fees: ["read"], // Clearance status only via /api/fees/clearance/:studentId
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read"],
    messages: ["read", "write"],
    complaints: [],
    approvals: ["read", "write"], // Fine waivers / category delete requests
    audit: [],
    security: [],
  },
  accounts: {
    users: [],
    students: ["read"], // Read-only student directory for fee verification
    parents: ["read"],
    documents: ["read"],
    attendance: [],
    homework: [],
    syllabus: [],
    departments: [],
    subjects: [],
    assignments: [],
    timetable: [],
    results: [],
    library: [],
    leaves: ["read", "write"], // Apply & track own leaves
    fees: ["read", "write"], // No hard delete; maker-checker reversal/refund requests
    expenses: ["read", "write"], // Approval by Admin / Manager (no self-approve)
    salary: ["read", "write"],
    reconciliation: ["read", "write"], // Verify requires Manager / Admin
    notices: ["read"],
    messages: ["read", "write"],
    complaints: [],
    approvals: ["read", "write"],
    audit: ["read"],
    security: [],
  },
  parent: {
    users: [],
    students: ["read"], // Linked child only
    parents: ["read"],
    documents: ["read"],
    attendance: ["read"], // Linked child only
    homework: ["read"],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"], // Linked child semester only
    assignments: ["read"],
    timetable: ["read"], // Linked child published only
    results: ["read"], // Published linked child only
    library: ["read"], // Linked child issued books only
    leaves: ["read", "write"],
    fees: ["read"], // Linked child dues/receipts only
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read"],
    messages: ["read", "write"], // Linked child faculty/admin only
    complaints: ["read", "write"], // Own complaints only; no delete after processing
    approvals: ["read", "write"],
    audit: [],
    security: [],
  },
  director: {
    users: ["read"],
    students: ["read"],
    parents: ["read"],
    documents: ["read"],
    attendance: ["read"],
    homework: ["read"],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"],
    assignments: ["read"],
    timetable: ["read"],
    results: ["read"],
    library: ["read"],
    leaves: ["read", "approve"],
    fees: ["read"],
    expenses: ["read"],
    salary: ["read"],
    reconciliation: ["read"],
    notices: ["read", "write", "delete"],
    messages: ["read", "write"],
    complaints: ["read", "write"],
    approvals: ["read", "approve"],
    audit: ["read"],
    security: [],
  },
  admissions: {
    users: [],
    students: ["read", "write"],
    parents: ["read", "write"],
    documents: ["read", "write", "approve"],
    attendance: [],
    homework: [],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"],
    assignments: [],
    timetable: ["read"],
    results: ["read"],
    library: [],
    leaves: ["read", "write"],
    fees: ["read"],
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read", "write"],
    messages: ["read", "write"],
    complaints: ["read", "write"],
    approvals: ["read", "write"],
    audit: [],
    security: [],
  },
  img: {
    users: ["read"],
    students: ["read"],
    parents: ["read"],
    documents: ["read"],
    attendance: ["read"],
    homework: ["read"],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"],
    assignments: ["read"],
    timetable: ["read"],
    results: ["read"],
    library: ["read"],
    leaves: ["read", "write"],
    fees: [],
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read", "write", "delete"],
    messages: ["read", "write"],
    complaints: ["read", "write"],
    approvals: ["read", "write"],
    audit: ["read"],
    security: [],
  },
  tp_cell: {
    users: [],
    students: ["read"],
    parents: ["read"],
    documents: ["read"],
    attendance: ["read"],
    homework: [],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"],
    assignments: [],
    timetable: ["read"],
    results: ["read"],
    library: [],
    leaves: ["read", "write"],
    fees: [],
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read", "write"],
    messages: ["read", "write"],
    complaints: ["read", "write"],
    approvals: ["read", "write"],
    audit: [],
    security: [],
  },
  student: {
    users: [],
    students: ["read"], // Own profile only
    parents: ["read"],
    documents: ["read", "write"], // View & upload own documents
    attendance: ["read"],
    homework: ["read"],
    syllabus: ["read"],
    departments: ["read"],
    subjects: ["read"], // Own semester only
    assignments: ["read"],
    timetable: ["read"], // Own branch+sem published only
    results: ["read"], // Published own results only
    library: ["read"], // Own issued books only
    leaves: ["read", "write"], // Apply & withdraw own pending leaves
    fees: ["read"], // Own dues/history only
    expenses: [],
    salary: [],
    reconciliation: [],
    notices: ["read"],
    messages: ["read", "write"],
    complaints: ["read", "write"], // Own complaints only; no delete after processing
    approvals: ["read", "write"], // Profile sensitive field requests
    audit: [],
    security: [],
  },
};

const SUB_ROLES = {
  admin: ["super_admin", "college_admin", "hod", "exam_controller"],
  faculty: ["hod", "senior_faculty", "junior_faculty", "lab_instructor"],
  library: ["chief_librarian", "librarian", "assistant_librarian"],
  accounts: ["accounts_manager", "accountant", "cashier"],
  student: ["regular", "lateral_entry"],
  parent: ["guardian"],
  director: ["director", "principal"],
  admissions: ["admission_head", "admission_officer"],
  img: ["img_lead", "img_member"],
  tp_cell: ["tp_officer", "placement_coordinator"],
};

function isValidSubRole(role, subRole) {
  if (!subRole) return true;
  const r = String(role || "").toLowerCase();
  const s = String(subRole || "").toLowerCase();
  const list = SUB_ROLES[r] || [];
  return list.includes(s);
}

function hasPermission(role, resource, action) {
  const perms = ROLE_PERMISSIONS[String(role || "").toLowerCase()];
  if (!perms) return false;
  const allowed = perms[resource] || [];
  return allowed.includes(action);
}

function requireRole(...allowedRoles) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    const userRole = String(req.user.role || "").toLowerCase();
    req.permissions = ROLE_PERMISSIONS[userRole] || {};
    if (!normalized.includes(userRole)) {
      return res.status(403).json({
        error: "Access denied for role '" + userRole + "'.",
      });
    }
    return next();
  };
}

function requirePermission(resource, action) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    const userRole = String(req.user.role || "").toLowerCase();
    req.permissions = ROLE_PERMISSIONS[userRole] || {};
    if (!hasPermission(userRole, resource, action)) {
      return res.status(403).json({
        error: "Role '" + userRole + "' does not have '" + action + "' privilege on '" + resource + "'.",
      });
    }
    return next();
  };
}

function requireSubRole(...allowedSubRoles) {
  const normalized = allowedSubRoles.map((s) => String(s).toLowerCase());
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    const role = String(req.user.role || "").toLowerCase();
    if (role === "admin") return next();
    const { User } = require("../models");
    const dbUser = await User.findByPk(req.user.sub, { attributes: ["id", "role", "subRole"] });
    const subRole = String(dbUser?.subRole || "").toLowerCase();
    if (!subRole || !normalized.includes(subRole)) {
      return res.status(403).json({
        error: "This action requires sub-role: " + normalized.join(", ") + ".",
      });
    }
    req.user.subRole = subRole;
    return next();
  };
}

function requireHod() {
  return requireSubRole("hod");
}

module.exports = {
  ROLE_PERMISSIONS,
  SUB_ROLES,
  isValidSubRole,
  hasPermission,
  requireRole,
  requirePermission,
  requireSubRole,
  requireHod,
};
