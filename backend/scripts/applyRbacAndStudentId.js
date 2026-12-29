const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_RBAC_BAK_DIR;

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

const modified = [];
function writeChecked(fp, content, isCjs, label) {
  if (isCjs) {
    new vm.Script(content, { filename: fp });
  }
  ensureDir(path.dirname(fp));
  if (fs.existsSync(fp)) {
    ensureDir(bakDir);
    const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
    const bak = path.join(bakDir, rel);
    if (!fs.existsSync(bak)) fs.copyFileSync(fp, bak);
    modified.push({ fp, bak, existed: true });
  } else {
    modified.push({ fp, bak: null, existed: false });
  }
  fs.writeFileSync(fp, content, "utf8");
  console.log("[OK] " + label);
}

function patchFile(rel, isCjs, transform) {
  const fp = path.join(root, rel);
  if (!fs.existsSync(fp)) {
    console.log("[MISSING] " + rel);
    return;
  }
  const orig = readLf(fp);
  const { next, notes } = transform(orig);
  if (next !== orig) {
    writeChecked(fp, next, isCjs, rel + (notes.length ? " (" + notes.join(", ") + ")" : ""));
  } else {
    console.log("[SKIP] " + rel + (notes.length ? " (" + notes.join(", ") + ")" : " (already updated)"));
  }
}

function rollbackAll() {
  for (let i = modified.length - 1; i >= 0; i -= 1) {
    const m = modified[i];
    try {
      if (m.existed && m.bak && fs.existsSync(m.bak)) {
        fs.copyFileSync(m.bak, m.fp);
        console.log("[RESTORED] " + path.relative(root, m.fp));
      } else if (!m.existed && fs.existsSync(m.fp)) {
        fs.unlinkSync(m.fp);
        console.log("[REMOVED] " + path.relative(root, m.fp));
      }
    } catch {}
  }
}

// -----------------------------------------------------------------------------
// 1. New utility: backend/src/utils/loginId.js (YearASMBranchRollNo)
// -----------------------------------------------------------------------------
const loginIdCode = `// Shared student & parent login ID generator
// Student format: YearASMBranchRollNo (e.g. 2026ASMCS001)
// Parent format : P-YearASMBranchRollNo (e.g. P-2026ASMCS001)

const BRANCH_SHORT_CODES = [
  [/computer\\s*science|\\bcse\\b|1695cs|\\bcs\\b/i, "CS"],
  [/information\\s*tech|1695it|\\bit\\b/i, "IT"],
  [/electronics|1695ec|\\bece\\b|\\bec\\b/i, "EC"],
  [/electrical|1695ee|\\bee\\b/i, "EE"],
  [/mechanical|1695me|\\bme\\b/i, "ME"],
  [/civil|1695ce|\\bce\\b/i, "CE"],
];

function extractBranchShortCode(branchInput) {
  const raw = String(branchInput || "").trim();
  if (!raw) return "GN";
  const cleaned = raw.replace(/\\([^)]*\\)/g, " ").trim();
  for (const [re, code] of BRANCH_SHORT_CODES) {
    if (re.test(raw) || re.test(cleaned)) return code;
  }
  const lettersOnly = cleaned.replace(/1695/g, "").replace(/[^a-zA-Z]/g, "").toUpperCase();
  return lettersOnly.slice(0, 4) || "GN";
}

function normalizeYear(yearInput) {
  const digits = String(yearInput || "").replace(/\\D/g, "");
  if (digits.length >= 4) return digits.slice(0, 4);
  if (digits.length === 2) return "20" + digits;
  return String(new Date().getFullYear());
}

function normalizeRollNo(rollInput, padWidth = 3) {
  const raw = String(rollInput || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!raw) return "001";
  if (/^\\d+$/.test(raw)) return raw.padStart(padWidth, "0");
  return raw;
}

function formatStudentLoginId({ year, branch, rollNo }) {
  const yyyy = normalizeYear(year);
  const branchCode = extractBranchShortCode(branch);
  const roll = normalizeRollNo(rollNo, 3);
  return yyyy + "ASM" + branchCode + roll;
}

function formatParentLoginId(studentLoginId) {
  const id = String(studentLoginId || "").trim().toUpperCase();
  if (!id) return "";
  return id.startsWith("P-") ? id : "P-" + id;
}

module.exports = {
  extractBranchShortCode,
  normalizeYear,
  normalizeRollNo,
  formatStudentLoginId,
  formatParentLoginId,
};
`;
writeChecked(path.join(backend, "src", "utils", "loginId.js"), loginIdCode, true, "backend/src/utils/loginId.js");

// -----------------------------------------------------------------------------
// 2. New models: AuditLog.js & ApprovalRequest.js (no fragile FK casing)
// -----------------------------------------------------------------------------
const auditModelCode = `const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    actorId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "actor_id",
    },
    actorLoginId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "actor_login_id",
    },
    actorRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "actor_role",
    },
    actorSubRole: {
      type: DataTypes.STRING(60),
      allowNull: true,
      field: "actor_sub_role",
    },
    action: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    resource: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    resourceId: {
      type: DataTypes.STRING(120),
      allowNull: true,
      field: "resource_id",
    },
    detailsJson: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "details_json",
    },
    ip: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.STRING(400),
      allowNull: true,
      field: "user_agent",
    },
  },
  {
    tableName: "audit_logs",
    underscored: true,
    timestamps: true,
    updatedAt: false,
    indexes: [
      { fields: ["actor_id"] },
      { fields: ["resource", "resource_id"] },
      { fields: ["action"] },
      { fields: ["created_at"] },
    ],
  }
);

module.exports = AuditLog;
`;
writeChecked(path.join(backend, "src", "models", "AuditLog.js"), auditModelCode, true, "backend/src/models/AuditLog.js");

const approvalModelCode = `const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const APPROVAL_TYPES = [
  "fee_refund",
  "fee_concession",
  "scholarship",
  "transaction_reversal",
  "fine_waiver",
  "lost_book_fine",
  "book_category_delete",
  "profile_change",
  "marks_unlock",
];

const ApprovalRequest = sequelize.define(
  "ApprovalRequest",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    type: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    resource: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    resourceId: {
      type: DataTypes.STRING(120),
      allowNull: true,
      field: "resource_id",
    },
    requesterId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "requester_id",
    },
    requesterLoginId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "requester_login_id",
    },
    requesterRole: {
      type: DataTypes.STRING(40),
      allowNull: false,
      field: "requester_role",
    },
    payloadJson: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "payload_json",
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "rejected"),
      defaultValue: "pending",
      allowNull: false,
    },
    approverId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approver_id",
    },
    approverLoginId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "approver_login_id",
    },
    decisionRemark: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "decision_remark",
    },
    decidedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "decided_at",
    },
  },
  {
    tableName: "approval_requests",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["status", "type"] },
      { fields: ["requester_id"] },
      { fields: ["resource", "resource_id"] },
    ],
  }
);

module.exports = { ApprovalRequest, APPROVAL_TYPES };
`;
writeChecked(path.join(backend, "src", "models", "ApprovalRequest.js"), approvalModelCode, true, "backend/src/models/ApprovalRequest.js");

// -----------------------------------------------------------------------------
// 3. New utility: backend/src/utils/audit.js (best-effort, never breaks requests)
// -----------------------------------------------------------------------------
const auditUtilCode = `const { AuditLog } = require("../models");

function getClientIp(req) {
  return String(req?.headers?.["x-forwarded-for"] || req?.ip || req?.socket?.remoteAddress || "")
    .split(",")[0]
    .trim()
    .slice(0, 95);
}

function sanitizeDetails(details) {
  if (!details || typeof details !== "object") return null;
  const hiddenKeys = /password|token|secret|hash|otp/i;
  const clean = {};
  for (const [k, v] of Object.entries(details)) {
    if (hiddenKeys.test(k)) {
      clean[k] = "[REDACTED]";
    } else if (v !== undefined) {
      clean[k] = v;
    }
  }
  try {
    return JSON.stringify(clean).slice(0, 4000);
  } catch {
    return null;
  }
}

async function logAudit(req, { action, resource, resourceId = null, details = null } = {}) {
  try {
    if (!AuditLog || !action || !resource) return;
    await AuditLog.create({
      actorId: req?.user?.sub || null,
      actorLoginId: req?.user?.loginId || null,
      actorRole: req?.user?.role ? String(req.user.role).toLowerCase() : null,
      actorSubRole: req?.user?.subRole ? String(req.user.subRole).toLowerCase() : null,
      action: String(action).slice(0, 118),
      resource: String(resource).slice(0, 78),
      resourceId: resourceId ? String(resourceId).slice(0, 118) : null,
      detailsJson: sanitizeDetails(details),
      ip: getClientIp(req) || null,
      userAgent: String(req?.headers?.["user-agent"] || "").slice(0, 390) || null,
    });
  } catch {
    // Non-blocking audit logging
  }
}

function auditMiddleware(action, resource, idParam = "id") {
  return (req, res, next) => {
    res.on("finish", () => {
      if (res.statusCode < 400) {
        logAudit(req, {
          action,
          resource,
          resourceId: (idParam && req.params?.[idParam]) || null,
          details: { method: req.method, path: req.originalUrl, statusCode: res.statusCode },
        });
      }
    });
    return next();
  };
}

module.exports = { logAudit, auditMiddleware };
`;
writeChecked(path.join(backend, "src", "utils", "audit.js"), auditUtilCode, true, "backend/src/utils/audit.js");

// -----------------------------------------------------------------------------
// 4. Register AuditLog & ApprovalRequest in backend/src/models/index.js
// -----------------------------------------------------------------------------
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("AuditLog")) {
    next = next.replace(
      'const QrLoginSession = require("./QrLoginSession");',
      'const QrLoginSession = require("./QrLoginSession");\nconst AuditLog = require("./AuditLog");\nconst { ApprovalRequest, APPROVAL_TYPES } = require("./ApprovalRequest");'
    );
    next = next.replace(
      /  QrLoginSession,\s*\n\};/,
      "  QrLoginSession,\n  AuditLog,\n  ApprovalRequest,\n  APPROVAL_TYPES,\n};"
    );
    notes.push("registered AuditLog & ApprovalRequest");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 5. Add nullable subRole (sub_role) column to User.js
// -----------------------------------------------------------------------------
patchFile("backend/src/models/User.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("subRole:")) {
    next = next.replace(
      '  address: {\n    type: DataTypes.TEXT,\n    allowNull: true,\n    field: "address",\n  },\n});',
      '  address: {\n    type: DataTypes.TEXT,\n    allowNull: true,\n    field: "address",\n  },\n  subRole: {\n    type: DataTypes.STRING(60),\n    allowNull: true,\n    field: "sub_role",\n  },\n});'
    );
    notes.push("added subRole");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 6. Upgrade backend/src/middleware/rbac.js (library + SUB_ROLES + requireSubRole + requireHod)
// -----------------------------------------------------------------------------
const rbacCode = `const ROLE_PERMISSIONS = {
  admin: {
    users: ["read", "write", "delete"],
    students: ["read", "write", "delete", "approve"],
    parents: ["read", "write", "delete"],
    documents: ["read", "write", "delete", "approve"],
    attendance: ["read", "write"],
    homework: ["read", "write", "delete"],
    syllabus: ["read", "write", "delete"],
    results: ["read", "write", "approve"],
    library: ["read", "approve"], // Admin: Read-only on Library + approvals (no direct book/issue mutation)
    leaves: ["read", "approve"], // Admin approves/rejects; never applies
    fees: ["read", "write", "approve"], // No hard delete; reversal entry required
    notices: ["read", "write", "delete"],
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
    results: ["read", "write"],
    library: ["read"],
    leaves: ["read", "write"], // Apply & track own leaves
    fees: [],
    notices: ["read", "write"],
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
    results: [],
    library: ["read", "write"], // No hard delete of issued/book records
    leaves: ["read", "write"], // Apply & track own leaves
    fees: ["read"], // Clearance status only via /api/fees/clearance/:studentId
    notices: ["read"],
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
    results: [],
    library: [],
    leaves: ["read", "write"], // Apply & track own leaves
    fees: ["read", "write"], // No hard delete; maker-checker reversal/refund requests
    notices: ["read"],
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
    results: ["read"], // Published linked child only
    library: ["read"], // Linked child issued books only
    leaves: ["read", "write"],
    fees: ["read"], // Linked child dues/receipts only
    notices: ["read"],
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
    results: ["read"], // Published own results only
    library: ["read"], // Own issued books only
    leaves: ["read", "write"], // Apply & withdraw own pending leaves
    fees: ["read"], // Own dues/history only
    notices: ["read"],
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
`;
writeChecked(path.join(backend, "src", "middleware", "rbac.js"), rbacCode, true, "backend/src/middleware/rbac.js (library + SUB_ROLES + requireHod)");

// -----------------------------------------------------------------------------
// 7. Block library from academic/fee upload folders in uploadAccess.js
// -----------------------------------------------------------------------------
patchFile("backend/src/middleware/uploadAccess.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("LIBRARY_BLOCKED_FOLDERS")) {
    next = next.replace(
      'const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results"]);',
      'const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results"]);\nconst LIBRARY_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "fees", "receipts"]);'
    );
    next = next.replace(
      '      if (role === "accounts" && ACCOUNTS_BLOCKED_FOLDERS.has(folder)) {',
      '      if (role === "accounts" && ACCOUNTS_BLOCKED_FOLDERS.has(folder)) {\n        return res.status(403).json({ error: "Forbidden." });\n      }\n      if (role === "library" && LIBRARY_BLOCKED_FOLDERS.has(folder)) {'
    );
    notes.push("added LIBRARY_BLOCKED_FOLDERS");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 8. libraryRoutes.js — Admin Read-Only + Block Hard Deletes + Audit Logs
// -----------------------------------------------------------------------------
patchFile("backend/src/routes/libraryRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("utils/audit")) {
    next = next.replace(
      'const { broadcastUpdate } = require("../utils/realtime");',
      'const { broadcastUpdate } = require("../utils/realtime");\nconst { logAudit, auditMiddleware } = require("../utils/audit");'
    );
    notes.push("imported audit");
  }

  // Ensure read routes include both admin & library
  for (const r of ['router.get("/meta", ', 'router.get("/books", ', 'router.get("/issues", ']) {
    const old1 = r + 'requireRole("admin", "faculty", "student", "parent")';
    const rep = r + 'requireRole("admin", "library", "faculty", "student", "parent")';
    if (next.includes(old1)) {
      next = next.replace(old1, rep);
      notes.push("read:" + r);
    }
  }

  // Write/Manage routes: library role ONLY (Admin is Read-Only per Section 1)
  const writeSpecs = [
    ['router.get("/borrowers",', "library.borrowers.view", null],
    ['router.post("/books",', "library.book.create", "LibraryBook"],
    ['router.patch("/books/:id",', "library.book.update", "LibraryBook"],
    ['router.post("/issues",', "library.issue.create", "LibraryIssue"],
    ['router.patch("/issues/:id/return",', "library.issue.return", "LibraryIssue"],
  ];
  for (const [prefix, act, resName] of writeSpecs) {
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped + '\\s*requireRole\\([^)]*\\),');
    if (re.test(next)) {
      const replacement = resName && !next.includes('"' + act + '"')
        ? prefix + ' requireRole("library"), auditMiddleware("' + act + '", "' + resName + '"),'
        : prefix + ' requireRole("library"),';
      next = next.replace(re, replacement);
      notes.push("write-lock:" + prefix);
    }
  }

  // Block direct DELETE on books & issued records (soft delete / approval required)
  const bookDelRe = /router\.delete\("\/books\/:id",\s*requireRole\([^)]*\),/;
  if (bookDelRe.test(next) && !next.includes("library.book.delete_blocked")) {
    next = next.replace(
      bookDelRe,
      'router.delete("/books/:id", requireRole("library", "admin"), async (req, res) => {\n  await logAudit(req, { action: "library.book.delete_blocked", resource: "LibraryBook", resourceId: req.params.id });\n  return res.status(403).json({ error: "Direct book deletion is restricted. Submit a book_category_delete or archive approval request." });\n},'
    );
    notes.push("blocked book delete");
  }
  const issueDelRe = /router\.delete\("\/issues\/:id",\s*requireRole\([^)]*\),/;
  if (issueDelRe.test(next) && !next.includes("library.issue.delete_blocked")) {
    next = next.replace(
      issueDelRe,
      'router.delete("/issues/:id", requireRole("library", "admin"), async (req, res) => {\n  await logAudit(req, { action: "library.issue.delete_blocked", resource: "LibraryIssue", resourceId: req.params.id });\n  return res.status(403).json({ error: "Issued book records cannot be permanently deleted." });\n},'
    );
    notes.push("blocked issue delete");
  }

  return { next, notes };
});

// -----------------------------------------------------------------------------
// 9. feeRoutes.js — Library clearance-only view, block hard delete, reversal request + audit
// -----------------------------------------------------------------------------
const feeRoutesCode = `const express = require("express");
const router = express.Router();
const { Op } = require("sequelize");
const feeController = require("../controllers/feeController");
const { FeeRecord, ApprovalRequest } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { validators, validateRequest } = require("../middleware/validators");
const { logAudit, auditMiddleware } = require("../utils/audit");

// Student / Parent - view own / linked child fees
router.get("/my", requireAuth, feeController.getMyFees);

// Library / Accounts / Admin - clearance-only view (NO amounts or receipts exposed to library)
router.get("/clearance/:studentId", requireAuth, requireRole("admin", "accounts", "library"), async (req, res) => {
  const pendingCount = await FeeRecord.count({
    where: {
      studentId: req.params.studentId,
      status: { [Op.in]: ["pending", "partial"] },
    },
  });
  return res.status(200).json({
    studentId: req.params.studentId,
    clearanceStatus: pendingCount === 0 ? "Cleared" : "Pending",
    hasPendingDues: pendingCount > 0,
    pendingCount,
  });
});

// Admin / Accounts - manage fees (audited)
router.get("/", requireAuth, requireRole("admin", "accounts"), feeController.getAllFees);
router.post(
  "/",
  requireAuth,
  requireRole("admin", "accounts"),
  validators.fee,
  validateRequest,
  auditMiddleware("fee.create", "FeeRecord"),
  feeController.createFee
);
router.patch(
  "/:id/pay",
  requireAuth,
  requireRole("admin", "accounts"),
  auditMiddleware("fee.mark_paid", "FeeRecord"),
  feeController.markFeeAsPaid
);

// Block direct financial deletion — reversal entry workflow is mandatory
router.delete("/:id", requireAuth, requireRole("admin", "accounts"), async (req, res) => {
  await logAudit(req, {
    action: "fee.delete_blocked",
    resource: "FeeRecord",
    resourceId: req.params.id,
  });
  return res.status(403).json({
    error: "Direct deletion of financial transactions is prohibited. Use POST /api/fees/:id/request-reversal instead.",
  });
});

// Request reversal entry (goes into Maker-Checker approval workflow)
router.post("/:id/request-reversal", requireAuth, requireRole("admin", "accounts"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5) {
    return res.status(400).json({ error: "Please provide a clear reason (at least 5 characters) for reversal." });
  }
  const fee = await FeeRecord.findByPk(req.params.id);
  if (!fee) return res.status(404).json({ error: "Fee record not found." });

  const request = await ApprovalRequest.create({
    type: "transaction_reversal",
    resource: "FeeRecord",
    resourceId: fee.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || null,
    requesterRole: String(req.user.role || "").toLowerCase(),
    payloadJson: JSON.stringify({ feeId: fee.id, amount: fee.amount, status: fee.status, transactionId: fee.transactionId }),
    reason,
    status: "pending",
  });

  await logAudit(req, {
    action: "fee.reversal_requested",
    resource: "FeeRecord",
    resourceId: fee.id,
    details: { approvalId: request.id, reason },
  });

  return res.status(201).json({
    message: "Reversal request submitted for maker-checker approval.",
    approvalRequest: request,
  });
});

module.exports = router;
`;
writeChecked(path.join(backend, "src", "routes", "feeRoutes.js"), feeRoutesCode, true, "backend/src/routes/feeRoutes.js (clearance + delete block + reversal workflow)");

// -----------------------------------------------------------------------------
// 10. leaveRoutes.js — Student/Staff pending-only leave withdrawal + audit log
// -----------------------------------------------------------------------------
patchFile("backend/src/routes/leaveRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("utils/audit")) {
    next = next.replace(
      'const { broadcastUpdate } = require("../utils/realtime");',
      'const { broadcastUpdate } = require("../utils/realtime");\nconst { logAudit, auditMiddleware } = require("../utils/audit");'
    );
    notes.push("imported audit");
  }
  if (!next.includes('router.delete("/:id"')) {
    next = next.replace(
      'router.patch("/:id/status", requireRole("admin"),',
      'router.patch("/:id/status", requireRole("admin"), auditMiddleware("leave.decision", "LeaveApplication"),'
    );
    const withdrawRoute = [
      "",
      "// DELETE /api/leaves/:id — Applicant can withdraw ONLY their own pending leave",
      'router.delete("/:id", async (req, res) => {',
      "  const leave = await LeaveApplication.findByPk(req.params.id);",
      '  if (!leave) return res.status(404).json({ error: "Leave request not found." });',
      '  if (String(leave.userId) !== String(req.user.sub)) {',
      '    return res.status(403).json({ error: "You can only withdraw your own leave application." });',
      "  }",
      '  if (String(leave.status || "").toLowerCase() !== "pending") {',
      '    return res.status(403).json({ error: "Processed leave applications cannot be deleted." });',
      "  }",
      "  await leave.destroy();",
      '  await logAudit(req, { action: "leave.withdrawn", resource: "LeaveApplication", resourceId: req.params.id });',
      '  broadcastUpdate("LeaveApplication", { action: "deleted", id: req.params.id });',
      '  return res.status(200).json({ message: "Pending leave application withdrawn." });',
      "});",
      "",
    ].join("\n");
    next = next.replace("module.exports = router;", withdrawRoute + "module.exports = router;");
    notes.push("added pending-only withdraw + decision audit");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 11. studentRoutes.js — Library field-privacy scoping filter + update audit
// -----------------------------------------------------------------------------
patchFile("backend/src/routes/studentRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("scopeForLibrary")) {
    const helper = [
      'const { auditMiddleware } = require("../utils/audit");',
      "",
      "function pickLibraryStudentFields(s) {",
      '  if (!s || typeof s !== "object") return s;',
      "  return {",
      "    id: s.id,",
      "    userId: s.userId,",
      "    enrollmentNo: s.enrollmentNo,",
      "    studentCode: s.studentCode,",
      "    branch: s.branch,",
      "    batchYear: s.batchYear,",
      "    batch: s.batch,",
      "    currentSemester: s.currentSemester,",
      "    yearLabel: s.yearLabel,",
      "    yearSem: s.yearSem,",
      "    admissionStatus: s.admissionStatus,",
      "    User: s.User",
      "      ? {",
      "          id: s.User.id,",
      "          fullName: s.User.fullName,",
      "          loginId: s.User.loginId,",
      "          status: s.User.status,",
      "          photoUrl: s.User.photoUrl || null,",
      "        }",
      "      : undefined,",
      "  };",
      "}",
      "",
      "function scopeForLibrary(req, res, next) {",
      '  if (String(req.user?.role || "").toLowerCase() !== "library") return next();',
      "  const origJson = res.json.bind(res);",
      "  res.json = (body) => {",
      '    if (body && typeof body === "object") {',
      "      if (Array.isArray(body.students)) {",
      "        body = { ...body, students: body.students.map(pickLibraryStudentFields) };",
      "      }",
      "      if (body.student) {",
      "        body = { ...body, student: pickLibraryStudentFields(body.student) };",
      "      }",
      "    }",
      "    return origJson(body);",
      "  };",
      "  return next();",
      "}",
      "",
    ].join("\n");

    next = next.replace(
      'const { requireRole } = require("../middleware/rbac");',
      'const { requireRole } = require("../middleware/rbac");\n' + helper
    );
    next = next.replace(
      'router.get("/", requireRole("admin", "faculty", "accounts", "library"), studentController.listStudents);',
      'router.get("/", requireRole("admin", "faculty", "accounts", "library"), scopeForLibrary, studentController.listStudents);'
    );
    next = next.replace(
      'router.get("/:studentId", requireRole("admin", "faculty", "accounts", "library"), studentController.getStudent);',
      'router.get("/:studentId", requireRole("admin", "faculty", "accounts", "library"), scopeForLibrary, studentController.getStudent);'
    );
    next = next.replace(
      'router.patch("/:studentId", requireRole("admin", "faculty"), studentController.updateStudent);',
      'router.patch("/:studentId", requireRole("admin", "faculty"), auditMiddleware("student.update", "Student", "studentId"), studentController.updateStudent);'
    );
    notes.push("library field scoping + student update audit");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 12. importRoutes.js — Auto-generate YearASMBranchRollNo if studentCode blank or AUTO
// -----------------------------------------------------------------------------
patchFile("backend/src/routes/importRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("formatStudentLoginId")) {
    next = next.replace(
      'const { requireRole } = require("../middleware/rbac");',
      'const { requireRole } = require("../middleware/rbac");\nconst { formatStudentLoginId, formatParentLoginId } = require("../utils/loginId");'
    );
    const oldEvalHead = [
      '  const candidateEnrs = rawRows.map((r) => String(r?.enrollmentNo || "").trim()).filter(Boolean);',
      '  const candidateLogins = rawRows.map((r) => String(r?.studentCode || r?.loginId || r?.enrollmentNo || "").trim()).filter(Boolean);',
      '',
      '  const existingStudents = await Student.findAll({',
      '    where: candidateEnrs.length ? { enrollmentNo: { [Op.in]: candidateEnrs } } : { enrollmentNo: "" },',
      '    attributes: ["enrollmentNo"],',
      '  });',
      '  const existingUsers = await User.findAll({',
      '    where: candidateLogins.length ? { loginId: { [Op.in]: candidateLogins } } : { loginId: "" },',
      '    attributes: ["loginId"],',
      '  });',
      '',
      '  const dbEnrs = new Set(existingStudents.map((s) => String(s.enrollmentNo).toLowerCase()));',
      '  const dbLogins = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));',
      '  const seenEnrs = new Set();',
      '  const seenLogins = new Set();',
      '',
      '  const evaluated = rawRows.map((row, idx) => {',
      '    const rowNo = Number(row?.rowNo) || idx + 2;',
      '    const enrollmentNo = String(row?.enrollmentNo || "").trim();',
      '    const studentCode = String(row?.studentCode || row?.loginId || enrollmentNo).trim();',
      '    const fullName = String(row?.fullName || "").trim();',
      '    const branch = normalizeBranchName(row?.branch);',
      '    const currentSemester = Number(row?.semester || row?.currentSemester || 1);',
      '    const safeSlug = studentCode.toLowerCase().replace(/[^a-z0-9._-]/g, "");',
      '    const rawEmail = cleanEmail(row?.email);',
      '    const email = rawEmail && isValidEmail(rawEmail) ? rawEmail : (safeSlug ? `${safeSlug}@asmpolytechnic.edu.in` : "");',
      '    const batch = String(row?.batch || "2026-2029").trim();',
      '    const batchYear = Number(String(batch).split("-")[0]) || 2026;',
    ].join("\n");

    const newEvalHead = [
      '  // Resolve studentCode using YearASMBranchRollNo when blank or AUTO',
      '  const prepped = rawRows.map((row, idx) => {',
      '    const branch = normalizeBranchName(row?.branch);',
      '    const batch = String(row?.batch || "2026-2029").trim();',
      '    const batchYear = Number(String(batch).split("-")[0]) || new Date().getFullYear();',
      '    const enrollmentNo = String(row?.enrollmentNo || "").trim();',
      '    const explicitId = String(row?.studentCode || row?.loginId || "").trim();',
      '    const rollNo = String(row?.rollNo || "").trim();',
      '    const shouldAuto = !explicitId || explicitId.toUpperCase() === "AUTO";',
      '    const studentCode = shouldAuto && branch',
      '      ? formatStudentLoginId({ year: batchYear, branch, rollNo: rollNo || String(idx + 1) })',
      '      : (explicitId || enrollmentNo);',
      '    const parentLoginId = String(row?.parentLoginId || "").trim() || (studentCode ? formatParentLoginId(studentCode) : null);',
      '    return { row, idx, branch, batch, batchYear, enrollmentNo, studentCode, parentLoginId };',
      '  });',
      '',
      '  const candidateEnrs = prepped.map((x) => x.enrollmentNo).filter(Boolean);',
      '  const candidateLogins = prepped.map((x) => x.studentCode).filter(Boolean);',
      '',
      '  const existingStudents = await Student.findAll({',
      '    where: candidateEnrs.length ? { enrollmentNo: { [Op.in]: candidateEnrs } } : { enrollmentNo: "" },',
      '    attributes: ["enrollmentNo"],',
      '  });',
      '  const existingUsers = await User.findAll({',
      '    where: candidateLogins.length ? { loginId: { [Op.in]: candidateLogins } } : { loginId: "" },',
      '    attributes: ["loginId"],',
      '  });',
      '',
      '  const dbEnrs = new Set(existingStudents.map((s) => String(s.enrollmentNo).toLowerCase()));',
      '  const dbLogins = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));',
      '  const seenEnrs = new Set();',
      '  const seenLogins = new Set();',
      '',
      '  const evaluated = prepped.map(({ row, idx, branch, batch, batchYear, enrollmentNo, studentCode, parentLoginId: resolvedParentId }) => {',
      '    const rowNo = Number(row?.rowNo) || idx + 2;',
      '    const fullName = String(row?.fullName || "").trim();',
      '    const currentSemester = Number(row?.semester || row?.currentSemester || 1);',
      '    const safeSlug = studentCode.toLowerCase().replace(/[^a-z0-9._-]/g, "");',
      '    const rawEmail = cleanEmail(row?.email);',
      '    const email = rawEmail && isValidEmail(rawEmail) ? rawEmail : (safeSlug ? `${safeSlug}@asmpolytechnic.edu.in` : "");',
    ].join("\n");

    if (next.includes(oldEvalHead)) {
      next = next.replace(oldEvalHead, newEvalHead);
      next = next.replace(
        'parentLoginId: String(row?.parentLoginId || "").trim() || null,',
        'parentLoginId: resolvedParentId || null,'
      );
      notes.push("YearASMBranchRollNo + P- parentLoginId");
    } else {
      console.log("[WARN] importRoutes.js eval block exact match failed — skipped safely.");
    }
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 13. adminController.js — validate & persist subRole + AUTO student loginId
// -----------------------------------------------------------------------------
patchFile("backend/src/controllers/adminController.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("isValidSubRole")) {
    next = next.replace(
      'const { User, ROLES, Student, StudentDocument, Parent, SecuritySetting, LoginAttempt, Session } = require("../models");',
      'const { User, ROLES, Student, StudentDocument, Parent, SecuritySetting, LoginAttempt, Session } = require("../models");\nconst { isValidSubRole } = require("../middleware/rbac");\nconst { formatStudentLoginId } = require("../utils/loginId");'
    );
    if (!next.includes("isValidSubRole")) {
      next = 'const { isValidSubRole } = require("../middleware/rbac");\nconst { formatStudentLoginId } = require("../utils/loginId");\n' + next;
    }
    next = next.replace(
      'const { loginId, email, fullName, role, phone, studentProfile, designation, department, qualification, employmentType, category, joiningDate, address } = req.body;',
      'let { loginId, email, fullName, role, subRole, phone, studentProfile, designation, department, qualification, employmentType, category, joiningDate, address } = req.body;\n  if (role === "student" && (!loginId || String(loginId).trim().toUpperCase() === "AUTO") && studentProfile?.branch) {\n    loginId = formatStudentLoginId({ year: studentProfile.batchYear, branch: studentProfile.branch, rollNo: studentProfile.rollNo || "001" });\n  }\n  if (subRole !== undefined && subRole !== null && String(subRole).trim() !== "") {\n    subRole = String(subRole).trim().toLowerCase();\n    if (!isValidSubRole(role, subRole)) return res.status(400).json({ error: `Invalid subRole \'${subRole}\' for role \'${role}\'.` });\n  } else { subRole = null; }'
    );
    next = next.replace(
      '        role,\n',
      '        role,\n        subRole,\n'
    );
    notes.push("subRole validation + AUTO YearASMBranchRollNo");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 14. adminRoutes.js — Add GET /api/admin/audit-logs + audit hooks on sensitive actions
// -----------------------------------------------------------------------------
patchFile("backend/src/routes/adminRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("/audit-logs")) {
    next = next.replace(
      'const { User, Student, Parent } = require("../models");',
      'const { User, Student, Parent, AuditLog } = require("../models");\nconst { auditMiddleware } = require("../utils/audit");'
    );
    next = next.replace(
      'router.patch("/users/:userId", validateUpdateUser, adminController.updateUser);',
      'router.patch("/users/:userId", validateUpdateUser, auditMiddleware("user.update", "User", "userId"), adminController.updateUser);'
    );
    next = next.replace(
      'router.patch("/users/:userId/status", adminController.setUserStatus);',
      'router.patch("/users/:userId/status", auditMiddleware("user.status_change", "User", "userId"), adminController.setUserStatus);'
    );
    next = next.replace(
      'router.delete("/users/:userId", adminController.deleteUser);',
      'router.delete("/users/:userId", auditMiddleware("user.delete", "User", "userId"), adminController.deleteUser);'
    );
    next = next.replace(
      'router.post("/users/:userId/reset-password", adminController.adminResetPassword);',
      'router.post("/users/:userId/reset-password", auditMiddleware("user.password_reset", "User", "userId"), adminController.adminResetPassword);'
    );
    next = next.replace(
      'router.patch("/security-settings/:role", adminController.updateSecuritySettings);',
      'router.patch("/security-settings/:role", auditMiddleware("security.update", "SecuritySetting", "role"), adminController.updateSecuritySettings);'
    );
    const auditRoute = [
      "",
      "// GET /api/admin/audit-logs — Admin-only audit trail viewer",
      'router.get("/audit-logs", async (req, res) => {',
      "  const where = {};",
      '  if (req.query.action) where.action = String(req.query.action).trim();',
      '  if (req.query.resource) where.resource = String(req.query.resource).trim();',
      '  if (req.query.actorRole) where.actorRole = String(req.query.actorRole).trim().toLowerCase();',
      "  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);",
      '  const logs = await AuditLog.findAll({ where, order: [["createdAt", "DESC"]], limit });',
      "  return res.status(200).json({ logs });",
      "});",
      "",
    ].join("\n");
    next = next.replace("module.exports = router;", auditRoute + "module.exports = router;");
    notes.push("added /audit-logs + audit hooks");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 15. New route: backend/src/routes/approvalRoutes.js (Maker-Checker Workflow)
// -----------------------------------------------------------------------------
const approvalRouteCode = `const express = require("express");
const router = express.Router();
const { ApprovalRequest, APPROVAL_TYPES } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");

router.use(requireAuth);

// GET /api/approvals/my — Requester sees own submitted approval requests
router.get("/my", async (req, res) => {
  const requests = await ApprovalRequest.findAll({
    where: { requesterId: req.user.sub },
    order: [["createdAt", "DESC"]],
  });
  return res.status(200).json({ requests });
});

// POST /api/approvals — Submit approval request (fine waiver, fee concession, profile change, marks unlock, etc.)
router.post("/", async (req, res) => {
  const type = String(req.body?.type || "").trim().toLowerCase();
  const resource = String(req.body?.resource || "").trim();
  const resourceId = req.body?.resourceId ? String(req.body.resourceId).trim() : null;
  const reason = String(req.body?.reason || "").trim();

  if (!APPROVAL_TYPES.includes(type)) {
    return res.status(400).json({ error: "Invalid approval type. Allowed: " + APPROVAL_TYPES.join(", ") });
  }
  if (!resource || reason.length < 5) {
    return res.status(400).json({ error: "resource and reason (at least 5 characters) are required." });
  }

  let payloadJson = null;
  if (req.body?.payload && typeof req.body.payload === "object") {
    try { payloadJson = JSON.stringify(req.body.payload).slice(0, 4000); } catch {}
  }

  const request = await ApprovalRequest.create({
    type,
    resource,
    resourceId,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || null,
    requesterRole: String(req.user.role || "").toLowerCase(),
    payloadJson,
    reason,
    status: "pending",
  });

  await logAudit(req, {
    action: "approval.created",
    resource: "ApprovalRequest",
    resourceId: request.id,
    details: { type, targetResource: resource, targetId: resourceId },
  });

  return res.status(201).json({ message: "Approval request submitted.", request });
});

// GET /api/approvals — Admin-only queue
router.get("/", requireRole("admin"), async (req, res) => {
  const where = {};
  if (req.query.status) where.status = String(req.query.status).trim().toLowerCase();
  if (req.query.type) where.type = String(req.query.type).trim().toLowerCase();
  const requests = await ApprovalRequest.findAll({
    where,
    order: [["createdAt", "DESC"]],
    limit: 200,
  });
  return res.status(200).json({ requests });
});

// PATCH /api/approvals/:id/decision — Admin-only with Maker-Checker (no self-approval)
router.patch("/:id/decision", requireRole("admin"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  const remark = String(req.body?.remark || "").trim() || null;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
  }

  const item = await ApprovalRequest.findByPk(req.params.id);
  if (!item) return res.status(404).json({ error: "Approval request not found." });
  if (item.status !== "pending") {
    return res.status(409).json({ error: "Request is already " + item.status + "." });
  }
  if (String(item.requesterId) === String(req.user.sub)) {
    return res.status(403).json({ error: "Maker-checker rule: you cannot approve or reject your own request." });
  }

  await item.update({
    status,
    approverId: req.user.sub,
    approverLoginId: req.user.loginId || null,
    decisionRemark: remark,
    decidedAt: new Date(),
  });

  await logAudit(req, {
    action: "approval." + status,
    resource: "ApprovalRequest",
    resourceId: item.id,
    details: { type: item.type, targetResource: item.resource, targetId: item.resourceId, remark },
  });

  return res.status(200).json({ message: "Approval request " + status + ".", request: item });
});

module.exports = router;
`;
writeChecked(path.join(backend, "src", "routes", "approvalRoutes.js"), approvalRouteCode, true, "backend/src/routes/approvalRoutes.js");

// -----------------------------------------------------------------------------
// 16. Mount /api/approvals in backend/src/server.js (localhost CORS stays untouched)
// -----------------------------------------------------------------------------
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("approvalRoutes")) {
    next = next.replace(
      'const libraryRoutes = require("./routes/libraryRoutes");',
      'const libraryRoutes = require("./routes/libraryRoutes");\nconst approvalRoutes = require("./routes/approvalRoutes");'
    );
    next = next.replace(
      'app.use("/api/library", libraryRoutes);',
      'app.use("/api/library", libraryRoutes);\napp.use("/api/approvals", approvalRoutes);'
    );
    notes.push("mounted /api/approvals");
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 17. Frontend sync: Library.jsx (Admin Read-Only), EnrollStudentForm.jsx, ImportStudentsModal.jsx, AddStaffModal.jsx
// -----------------------------------------------------------------------------
patchFile("frontend/src/pages/Library.jsx", false, (src) => {
  const notes = [];
  let next = src;
  const target = 'const isAdmin = ["admin", "library"].includes(String(user?.role || "").toLowerCase());';
  const fallback = 'const isAdmin = String(user?.role || "").toLowerCase() === "admin";';
  const rep = 'const isAdmin = String(user?.role || "").toLowerCase() === "library";';
  if (next.includes(target)) {
    next = next.replace(target, rep);
    notes.push("Admin set to read-only; Library manages books/issues");
  } else if (next.includes(fallback)) {
    next = next.replace(fallback, rep);
    notes.push("Library role granted management; Admin read-only");
  }
  return { next, notes };
});

patchFile("frontend/src/components/EnrollStudentForm.jsx", false, (src) => {
  const notes = [];
  let next = src;
  const fnRe = /export function generateStudentId\([\s\S]*?\n\}/;
  const newFn = [
    "export function generateStudentId(branchName, existingCount = 0, batchYearInput = null, rollNoInput = null) {",
    "  const yearDigits = String(batchYearInput || new Date().getFullYear()).replace(/\\D/g, \"\");",
    "  const yyyy = yearDigits.length >= 4 ? yearDigits.slice(0, 4) : String(new Date().getFullYear());",
    "  const raw = String(branchName || \"\").trim();",
    "  let branchCode = \"GN\";",
    "  if (/computer\\s*science|\\bcse\\b|1695cs|\\bcs\\b/i.test(raw)) branchCode = \"CS\";",
    "  else if (/information\\s*tech|1695it|\\bit\\b/i.test(raw)) branchCode = \"IT\";",
    "  else if (/electronics|1695ec|\\bece\\b|\\bec\\b/i.test(raw)) branchCode = \"EC\";",
    "  else if (/electrical|1695ee|\\bee\\b/i.test(raw)) branchCode = \"EE\";",
    "  else if (/mechanical|1695me|\\bme\\b/i.test(raw)) branchCode = \"ME\";",
    "  else if (/civil|1695ce|\\bce\\b/i.test(raw)) branchCode = \"CE\";",
    "  else {",
    "    const matched = ASM_BRANCHES.find((b) => b.name === branchName);",
    "    branchCode = String(matched?.code || \"GN\").replace(/1695/g, \"\").replace(/[^A-Z]/gi, \"\").toUpperCase().slice(0, 4) || \"GN\";",
    "  }",
    "  const rawRoll = String(rollNoInput || existingCount + 1).trim().toUpperCase().replace(/[^A-Z0-9]/g, \"\");",
    "  const rollPart = /^\\d+$/.test(rawRoll) ? rawRoll.padStart(3, \"0\") : (rawRoll || \"001\");",
    "  return `${yyyy}ASM${branchCode}${rollPart}`;",
    "}",
  ].join("\n");
  if (fnRe.test(next) && !next.includes("`${yyyy}ASM${branchCode}${rollPart}`")) {
    next = next.replace(fnRe, newFn);
    notes.push("YearASMBranchRollNo format");
  }
  return { next, notes };
});

patchFile("frontend/src/components/admin/ImportStudentsModal.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (next.includes('"STU26-1695CS-001"')) {
    next = next.replace('"STU26-1695CS-001"', '"2026ASMCS001"');
    notes.push("sample ID -> 2026ASMCS001");
  }
  return { next, notes };
});

patchFile("frontend/src/components/admin/AddStaffModal.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('role === "library"')) {
    const m = next.match(/export function generateEmployeeId\([\s\S]*?\n\}/);
    if (m && m[0].includes('else if (role === "admin")') && /code\s*=\s*"ADM"/.test(m[0])) {
      const updated = m[0].replace(
        /else if \(role === "admin"\)\s*\{/,
        'else if (role === "library") {\n    code = "LIB";\n  } else if (role === "admin") {'
      );
      next = next.replace(m[0], updated);
      notes.push("generateEmployeeId LIB");
    } else {
      console.log("[INFO] AddStaffModal generateEmployeeId lines left unchanged for inspection:");
      const lines = next.split("\n");
      for (let i = 62; i < Math.min(78, lines.length); i++) {
        console.log("  " + (i + 1) + ": " + lines[i]);
      }
    }
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// 18. Self-tests + SQLite schema sync (sub_role + audit_logs + approval_requests) + vite build
// -----------------------------------------------------------------------------
(async () => {
  console.log("\n=== 1. Login ID Format Self-Test ===");
  const { formatStudentLoginId, formatParentLoginId } = require(path.join(backend, "src", "utils", "loginId.js"));
  const s1 = formatStudentLoginId({ year: 2026, branch: "Computer Science & Engineering (BTE Code-1695)", rollNo: "1" });
  const s2 = formatStudentLoginId({ year: "2026-2029", branch: "Electrical Engineering", rollNo: "12" });
  console.log("  CS roll 1 -> " + s1 + " (Parent: " + formatParentLoginId(s1) + ")");
  console.log("  EE roll 12 -> " + s2 + " (Parent: " + formatParentLoginId(s2) + ")");

  console.log("\n=== 2. SQLite Additive Schema Sync ===");
  const { sequelize, AuditLog, ApprovalRequest } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    if (sequelize.getDialect() === "sqlite") {
      const [cols] = await sequelize.query("PRAGMA table_info(`User`);");
      const hasSubRole = cols.some((c) => c.name === "sub_role");
      if (!hasSubRole) {
        await sequelize.query("ALTER TABLE `User` ADD COLUMN `sub_role` VARCHAR(60);");
        console.log("[PASS] Added column User.sub_role");
      } else {
        console.log("[SKIP] User.sub_role already exists.");
      }
    }
    await AuditLog.sync();
    console.log("[PASS] Table audit_logs ready.");
    await ApprovalRequest.sync();
    console.log("[PASS] Table approval_requests ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 3. Frontend Build Verification (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 1 + Phase 2 core RBAC & YearASMBranchRollNo built cleanly!");
  console.log("Backups saved in: " + bakDir);
})().catch((err) => {
  console.error("\n[ROLLBACK] Error encountered:", err.message || err);
  rollbackAll();
  process.exit(1);
});