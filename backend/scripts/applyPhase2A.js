const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "_backups", `phase2a-${stamp}`);
const legacyBakDir = path.join(root, "_backups", "legacy");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readUtf8(p) {
  return fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
}

function backupFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  ensureDir(backupDir);
  const rel = path.relative(root, filePath).replace(/[\\/]/g, "__");
  fs.copyFileSync(filePath, path.join(backupDir, rel));
}

function writeChecked(filePath, content, isCommonJs, label) {
  if (isCommonJs) {
    new vm.Script(content, { filename: filePath });
  }
  ensureDir(path.dirname(filePath));
  if (fs.existsSync(filePath)) backupFile(filePath);
  fs.writeFileSync(filePath, content, "utf8");
  console.log(`[OK] ${label}`);
}

// 1. Archive stray .bak files cleanly outside src/
for (const base of [path.join(backend, "src"), path.join(frontend, "src")]) {
  if (!fs.existsSync(base)) continue;
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(fp);
      else if (ent.name.endsWith(".bak")) {
        ensureDir(legacyBakDir);
        const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
        fs.renameSync(fp, path.join(legacyBakDir, rel));
        console.log(`[ARCHIVE] ${path.relative(root, fp)} -> _backups/legacy/${rel}`);
      }
    }
  };
  walk(base);
}

// 2. Shared Branch & Semester Constants: backend/src/constants/branches.js
const branchesCode = `const ASM_BRANCHES = [
  { code: "1634ME", shortTab: "Mech Engg (1634)", name: "Mechanical Engineering (BTE Code-1634)" },
  { code: "1634EC", shortTab: "ECE (1634)", name: "Electronics & Communication Engineering (BTE Code-1634)" },
  { code: "1695CE", shortTab: "Civil Engg (1695)", name: "Civil Engineering (BTE Code-1695)" },
  { code: "1695EE", shortTab: "Electrical Engg (1695)", name: "Electrical Engineering (BTE Code-1695)" },
  { code: "1695CS", shortTab: "CSE (1695)", name: "Computer Science & Engineering (BTE Code-1695)" },
  { code: "1695MA", shortTab: "Mech Automobile (1695)", name: "Mechanical Engineering (Automobile) (BTE Code-1695)" },
  { code: "1695MP", shortTab: "Mech Production (1695)", name: "Mechanical Engineering (Production) (BTE Code-1695)" },
];

const ASM_BRANCH_NAMES = ASM_BRANCHES.map((b) => b.name);

const LEGACY_BRANCH_MAP = {
  "computer engineering": "Computer Science & Engineering (BTE Code-1695)",
  "computer science & engineering": "Computer Science & Engineering (BTE Code-1695)",
  "computer science and engineering": "Computer Science & Engineering (BTE Code-1695)",
  "cse": "Computer Science & Engineering (BTE Code-1695)",
  "mechanical engineering": "Mechanical Engineering (BTE Code-1634)",
  "mechanical engineering (automobile)": "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "mechanical engineering (production)": "Mechanical Engineering (Production) (BTE Code-1695)",
  "civil engineering": "Civil Engineering (BTE Code-1695)",
  "electrical engineering": "Electrical Engineering (BTE Code-1695)",
  "electronics engineering": "Electronics & Communication Engineering (BTE Code-1634)",
  "electronics & communication engineering": "Electronics & Communication Engineering (BTE Code-1634)",
};

const LEGACY_BRANCH_NAMES = [
  "Computer Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
  "Electronics Engineering",
];

// Accepts both canonical 7 BTE names and legacy 5 names so existing SQLite rows stay valid
const ALL_ACCEPTED_BRANCHES = Array.from(new Set([...ASM_BRANCH_NAMES, ...LEGACY_BRANCH_NAMES]));
const SEMESTERS = [1, 2, 3, 4, 5, 6];

function normalizeBranchName(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  const exact = ASM_BRANCHES.find(
    (b) =>
      b.name.toLowerCase() === lower ||
      b.code.toLowerCase() === lower ||
      b.shortTab.toLowerCase() === lower
  );
  if (exact) return exact.name;

  if (LEGACY_BRANCH_MAP[lower]) return LEGACY_BRANCH_MAP[lower];

  const stripped = lower.replace(/\\(\\s*bte\\s*code[-\\s]*\\d+\\s*\\)/gi, "").replace(/\\s+/g, " ").trim();
  if (LEGACY_BRANCH_MAP[stripped]) return LEGACY_BRANCH_MAP[stripped];

  const strippedMatch = ASM_BRANCHES.find(
    (b) => b.name.toLowerCase().replace(/\\(\\s*bte\\s*code[-\\s]*\\d+\\s*\\)/gi, "").replace(/\\s+/g, " ").trim() === stripped
  );
  return strippedMatch ? strippedMatch.name : null;
}

module.exports = {
  ASM_BRANCHES,
  ASM_BRANCH_NAMES,
  LEGACY_BRANCH_NAMES,
  ALL_ACCEPTED_BRANCHES,
  SEMESTERS,
  normalizeBranchName,
};
`;
writeChecked(path.join(backend, "src", "constants", "branches.js"), branchesCode, true, "backend/src/constants/branches.js");

// Strip BOM from frontend/src/constants/branches.js if present
const feBranchesPath = path.join(frontend, "src", "constants", "branches.js");
if (fs.existsSync(feBranchesPath)) {
  const rawFe = fs.readFileSync(feBranchesPath, "utf8");
  if (rawFe.charCodeAt(0) === 0xFEFF) {
    writeChecked(feBranchesPath, rawFe.slice(1), false, "frontend/src/constants/branches.js (stripped UTF-8 BOM)");
  }
}

// 3. Shared Backend Helpers: backend/src/utils/erpHelpers.js
const helpersCode = `const fs = require("fs");
const path = require("path");

function isValidDateStr(val) {
  return /^\\d{4}-\\d{2}-\\d{2}$/.test(String(val || "").trim());
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return \`\${y}-\${m}-\${d}\`;
}

function enrollmentVariants(value) {
  const raw = String(value || "").trim();
  if (!raw) return [];
  return Array.from(new Set([raw, raw.toUpperCase(), raw.toLowerCase()]));
}

function safeRemoveFile(baseDir, fileUrl) {
  if (!baseDir || !fileUrl) return false;
  const resolvedBase = path.resolve(baseDir);
  const fileName = path.basename(String(fileUrl));
  const fullPath = path.resolve(resolvedBase, fileName);
  if (!fullPath.startsWith(resolvedBase + path.sep)) return false;
  if (!fs.existsSync(fullPath)) return false;
  try {
    fs.unlinkSync(fullPath);
    return true;
  } catch {
    return false;
  }
}

async function getParentChildren(models, userId) {
  const { Parent, Student } = models || {};
  if (!Parent || !Student || !userId) return [];
  const parent = await Parent.findOne({ where: { userId } });
  if (!parent) return [];

  try {
    const direct = await Student.findAll({ where: { parentId: parent.id } });
    if (direct.length > 0) return direct;
  } catch {
    // fallback to Sequelize association getter
  }

  if (typeof parent.getChildren === "function") {
    try { return await parent.getChildren(); } catch {}
  }
  if (typeof parent.getStudents === "function") {
    try { return await parent.getStudents(); } catch {}
  }
  return [];
}

module.exports = {
  isValidDateStr,
  getTodayStr,
  enrollmentVariants,
  safeRemoveFile,
  getParentChildren,
};
`;
writeChecked(path.join(backend, "src", "utils", "erpHelpers.js"), helpersCode, true, "backend/src/utils/erpHelpers.js");

// 4. Versioned SQLite Migration Runner: backend/src/utils/sqliteMigrations.js
const migrationCode = `async function getExistingColumns(sequelize, tableName) {
  const [rows] = await sequelize.query(\`PRAGMA table_info("\${tableName}")\`);
  return new Set((rows || []).map((r) => String(r.name)));
}

async function tableExists(sequelize, tableName) {
  const [rows] = await sequelize.query(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    { replacements: [tableName] }
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function addColumnsIfMissing(sequelize, tableName, columns) {
  if (!(await tableExists(sequelize, tableName))) return;
  const existing = await getExistingColumns(sequelize, tableName);
  for (const col of columns) {
    if (existing.has(col.name)) continue;
    await sequelize.query(\`ALTER TABLE "\${tableName}" ADD COLUMN "\${col.name}" \${col.def}\`);
    console.log(\`[MIGRATE] Added column \${tableName}.\${col.name}\`);
  }
}

async function addIndexIfPossible(sequelize, indexName, tableName, columnList) {
  if (!(await tableExists(sequelize, tableName))) return;
  const existing = await getExistingColumns(sequelize, tableName);
  if (!columnList.every((c) => existing.has(c))) return;
  const colsSql = columnList.map((c) => \`"\${c}"\`).join(", ");
  await sequelize.query(\`CREATE INDEX IF NOT EXISTS "\${indexName}" ON "\${tableName}" (\${colsSql})\`);
}

function resolveTableName(models, key, fallback) {
  const m = models[key];
  if (!m || typeof m.getTableName !== "function") return fallback;
  const t = m.getTableName();
  return typeof t === "string" ? t : (t && t.tableName) || fallback;
}

const MIGRATIONS = [
  {
    id: "20261218_001_user_staff_and_student_meta_columns",
    async up(sequelize, models) {
      const userTable = resolveTableName(models, "User", "User");
      await addColumnsIfMissing(sequelize, userTable, [
        { name: "designation", def: "TEXT" },
        { name: "department", def: "TEXT" },
        { name: "qualification", def: "TEXT" },
        { name: "employment_type", def: "TEXT" },
        { name: "category", def: "TEXT" },
        { name: "joining_date", def: "TEXT" },
        { name: "address", def: "TEXT" },
      ]);

      const studentTable = resolveTableName(models, "Student", "Student");
      await addColumnsIfMissing(sequelize, studentTable, [
        { name: "student_code", def: "TEXT" },
        { name: "father_name", def: "TEXT" },
        { name: "year_label", def: "TEXT" },
        { name: "year_sem", def: "TEXT" },
        { name: "category", def: "TEXT" },
        { name: "permanent_address", def: "TEXT" },
        { name: "permanent_pin", def: "TEXT" },
        { name: "communication_address", def: "TEXT" },
        { name: "communication_pin", def: "TEXT" },
        { name: "residence_type", def: "TEXT" },
        { name: "course", def: "TEXT" },
        { name: "batch", def: "TEXT" },
        { name: "promotion_sem", def: "TEXT" },
        { name: "registration_date", def: "TEXT" },
        { name: "parent_login_id", def: "TEXT" },
      ]);
    },
  },
  {
    id: "20261218_002_performance_indexes",
    async up(sequelize, models) {
      await addIndexIfPossible(sequelize, "idx_user_role", resolveTableName(models, "User", "User"), ["role"]);
      await addIndexIfPossible(sequelize, "idx_user_email", resolveTableName(models, "User", "User"), ["email"]);
      await addIndexIfPossible(sequelize, "idx_student_branch_sem", resolveTableName(models, "Student", "Student"), ["branch", "current_semester"]);
      await addIndexIfPossible(sequelize, "idx_student_parent", resolveTableName(models, "Student", "Student"), ["parentId"]);
      await addIndexIfPossible(sequelize, "idx_leave_user_status", resolveTableName(models, "LeaveApplication", "LeaveApplication"), ["userId", "status"]);
      await addIndexIfPossible(sequelize, "idx_fee_student_due", resolveTableName(models, "FeeRecord", "FeeRecord"), ["studentId", "dueDate"]);
      await addIndexIfPossible(sequelize, "idx_calendar_date", "calendar_events", ["event_date"]);
      await addIndexIfPossible(sequelize, "idx_gallery_cat", "gallery_photos", ["category"]);
      await addIndexIfPossible(sequelize, "idx_perf_branch_sem", "performance_records", ["branch", "semester"]);
      await addIndexIfPossible(sequelize, "idx_perf_enr", "performance_records", ["enrollment_no"]);
      await addIndexIfPossible(sequelize, "idx_res_branch_sem_pub", "result_records", ["branch", "semester", "publish_status"]);
      await addIndexIfPossible(sequelize, "idx_res_enr", "result_records", ["enrollment_no"]);
      await addIndexIfPossible(sequelize, "idx_syl_branch_sem", "syllabus_items", ["branch", "semester"]);
      await addIndexIfPossible(sequelize, "idx_lib_book_type_sub", "library_books", ["book_type", "subject"]);
      await addIndexIfPossible(sequelize, "idx_lib_issue_status", "library_issues", ["status", "due_date"]);
    },
  },
];

async function runSqliteMigrations(sequelize) {
  if (sequelize.getDialect() !== "sqlite") return;

  // Improve SQLite concurrency for parallel Dashboard fetches + SSE
  try {
    await sequelize.query("PRAGMA journal_mode = WAL;");
    await sequelize.query("PRAGMA busy_timeout = 5000;");
    await sequelize.query("PRAGMA foreign_keys = ON;");
  } catch (err) {
    console.warn("[MIGRATE] SQLite pragma setup warning:", err.message);
  }

  await sequelize.query(
    'CREATE TABLE IF NOT EXISTS "schema_migrations" ("id" TEXT PRIMARY KEY, "applied_at" TEXT NOT NULL)'
  );
  const [appliedRows] = await sequelize.query('SELECT "id" FROM "schema_migrations"');
  const applied = new Set((appliedRows || []).map((r) => String(r.id)));
  const models = sequelize.models || {};

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.id)) continue;
    await mig.up(sequelize, models);
    await sequelize.query(
      'INSERT OR IGNORE INTO "schema_migrations" ("id", "applied_at") VALUES (?, ?)',
      { replacements: [mig.id, new Date().toISOString()] }
    );
    console.log(\`[MIGRATE] Applied \${mig.id}\`);
  }
}

module.exports = { runSqliteMigrations };
`;
writeChecked(path.join(backend, "src", "utils", "sqliteMigrations.js"), migrationCode, true, "backend/src/utils/sqliteMigrations.js");

// 5. Update User.js (add nullable DB staff HR columns)
const userPath = path.join(backend, "src", "models", "User.js");
let userCode = readUtf8(userPath);
if (!userCode.includes("employmentType")) {
  const staffCols = `  lastLoginIp: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  designation: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "designation",
  },
  department: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "department",
  },
  qualification: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "qualification",
  },
  employmentType: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "employment_type",
  },
  category: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "category",
  },
  joiningDate: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "joining_date",
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: "address",
  },`;
  const nextUser = userCode.replace(
    /lastLoginIp:\s*\{\s*type:\s*DataTypes\.STRING,\s*allowNull:\s*true,\s*\},/,
    staffCols
  );
  if (nextUser !== userCode) {
    writeChecked(userPath, nextUser, true, "backend/src/models/User.js (added 7 staff DB columns)");
  } else {
    console.log("[WARN] User.js anchor not matched; skipped.");
  }
} else {
  console.log("[SKIP] User.js already has staff DB columns.");
}

// 6. Update Student.js (7 BTE branches + legacy aliases + nullable registration DB columns)
const studentPath = path.join(backend, "src", "models", "Student.js");
let stCode = readUtf8(studentPath);
if (!stCode.includes("ALL_ACCEPTED_BRANCHES")) {
  const updatedSt = stCode
    .replace(
      'const sequelize = require("../config/db");',
      'const sequelize = require("../config/db");\nconst { ALL_ACCEPTED_BRANCHES } = require("../constants/branches");'
    )
    .replace(
      /const BRANCHES = \[[^\]]*\];/,
      "const BRANCHES = ALL_ACCEPTED_BRANCHES;"
    )
    .replace(
      /admissionStatus:\s*\{[\s\S]*?field:\s*"admission_status",\s*\},/,
      `admissionStatus: {
    type: DataTypes.ENUM("active", "on_leave", "graduated", "dropped_out"),
    defaultValue: "active",
    field: "admission_status",
  },
  studentCode: { type: DataTypes.STRING, allowNull: true, field: "student_code" },
  fatherName: { type: DataTypes.STRING, allowNull: true, field: "father_name" },
  yearLabel: { type: DataTypes.STRING, allowNull: true, field: "year_label" },
  yearSem: { type: DataTypes.STRING, allowNull: true, field: "year_sem" },
  category: { type: DataTypes.STRING, allowNull: true, field: "category" },
  permanentAddress: { type: DataTypes.TEXT, allowNull: true, field: "permanent_address" },
  permanentPin: { type: DataTypes.STRING, allowNull: true, field: "permanent_pin" },
  communicationAddress: { type: DataTypes.TEXT, allowNull: true, field: "communication_address" },
  communicationPin: { type: DataTypes.STRING, allowNull: true, field: "communication_pin" },
  residenceType: { type: DataTypes.STRING, allowNull: true, field: "residence_type" },
  course: { type: DataTypes.STRING, allowNull: true, field: "course" },
  batch: { type: DataTypes.STRING, allowNull: true, field: "batch" },
  promotionSem: { type: DataTypes.STRING, allowNull: true, field: "promotion_sem" },
  registrationDate: { type: DataTypes.STRING, allowNull: true, field: "registration_date" },
  parentLoginId: { type: DataTypes.STRING, allowNull: true, field: "parent_login_id" },`
    );
  if (updatedSt !== stCode) {
    writeChecked(studentPath, updatedSt, true, "backend/src/models/Student.js (7 BTE branches + 15 DB registration columns)");
  } else {
    console.log("[WARN] Student.js anchor not matched; skipped.");
  }
} else {
  console.log("[SKIP] Student.js already updated.");
}

// 7. Centralize all 7 new models in backend/src/models/index.js
const idxPath = path.join(backend, "src", "models", "index.js");
let idxCode = readUtf8(idxPath);
if (!idxCode.includes("CalendarEvent")) {
  const newImports = `const { Parent } = require("./Parent");
const CalendarEvent = require("./CalendarEvent");
const GalleryPhoto = require("./GalleryPhoto");
const PerformanceRecord = require("./PerformanceRecord");
const ResultRecord = require("./ResultRecord");
const SyllabusItem = require("./SyllabusItem");
const LibraryBook = require("./LibraryBook");
const LibraryIssue = require("./LibraryIssue");`;

  const newAssocs = `FeeRecord.belongsTo(User, { foreignKey: "studentId", as: "student" });

// Library relationships
if (!LibraryBook.associations.issues) {
  LibraryBook.hasMany(LibraryIssue, { foreignKey: "bookId", as: "issues" });
  LibraryIssue.belongsTo(LibraryBook, { foreignKey: "bookId", as: "book" });
}`;

  const newExports = `  Parent,
  CalendarEvent,
  GalleryPhoto,
  PerformanceRecord,
  ResultRecord,
  SyllabusItem,
  LibraryBook,
  LibraryIssue,`;

  let nextIdx = idxCode
    .replace('const { Parent } = require("./Parent");', newImports)
    .replace('FeeRecord.belongsTo(User, { foreignKey: "studentId", as: "student" });', newAssocs)
    .replace(/  Parent,\s*\r?\n\};/, `${newExports}\n};`);

  if (nextIdx !== idxCode && nextIdx.includes("LibraryIssue,")) {
    writeChecked(idxPath, nextIdx, true, "backend/src/models/index.js (registered all 7 new models)");
  } else {
    console.log("[WARN] models/index.js anchor mismatch; skipped.");
  }
} else {
  console.log("[SKIP] models/index.js already includes new models.");
}

// 8. Register all 7 new models in backend/src/utils/realtime.js TRACKED_MODELS
const rtPath = path.join(backend, "src", "utils", "realtime.js");
let rtCode = readUtf8(rtPath);
if (!rtCode.includes('"CalendarEvent"')) {
  const nextRt = rtCode.replace(
    '"Announcement",',
    `"Announcement",\n  "CalendarEvent",\n  "GalleryPhoto",\n  "PerformanceRecord",\n  "ResultRecord",\n  "SyllabusItem",\n  "LibraryBook",\n  "LibraryIssue",`
  );
  if (nextRt !== rtCode) {
    writeChecked(rtPath, nextRt, true, "backend/src/utils/realtime.js (tracked all 7 new models)");
  }
} else {
  console.log("[SKIP] realtime.js already tracks new models.");
}

// 9. Create backend/src/routes/importRoutes.js (Atomic Batch Staff & Student Excel Import)
const importRouteCode = `const express = require("express");
const crypto = require("crypto");
const { Op } = require("sequelize");
const router = express.Router();

const { sequelize, User, Student } = require("../models");
const { hashPassword } = require("../utils/password");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");
const { normalizeBranchName } = require("../constants/branches");

const ALLOWED_STAFF_ROLES = new Set(["faculty", "accounts", "admin"]);

function generateTempPassword() {
  const hex = crypto.randomBytes(4).toString("hex");
  return \`Asm@\${hex}A9\`;
}

function normalizeStaffRole(raw) {
  const r = String(raw || "").trim().toLowerCase();
  if (["faculty", "teacher", "lecturer", "hod", "staff"].includes(r)) return "faculty";
  if (["accounts", "accountant", "finance"].includes(r)) return "accounts";
  if (["admin", "administrator"].includes(r)) return "admin";
  return "";
}

function cleanEmail(val) {
  return String(val || "").trim().toLowerCase();
}

function isValidEmail(val) {
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(val);
}

router.use(requireAuth, requireRole("admin"));

// POST /api/admin/import/staff — Dry-run validation & single-transaction batch creation
router.post("/staff", async (req, res) => {
  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  const dryRun = Boolean(req.body?.dryRun);

  if (rawRows.length === 0) {
    return res.status(400).json({ error: "No staff rows provided." });
  }
  if (rawRows.length > 500) {
    return res.status(400).json({ error: "Maximum 500 rows per batch import." });
  }

  const candidateIds = rawRows.map((r) => String(r?.loginId || "").trim()).filter(Boolean);
  const candidateEmails = rawRows.map((r) => cleanEmail(r?.email)).filter(Boolean);

  const existingUsers = await User.findAll({
    where: {
      [Op.or]: [
        ...(candidateIds.length ? [{ loginId: { [Op.in]: candidateIds } }] : []),
        ...(candidateEmails.length ? [{ email: { [Op.in]: candidateEmails } }] : []),
      ],
    },
    attributes: ["loginId", "email"],
  });

  const existingLoginIds = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));
  const existingEmails = new Set(existingUsers.map((u) => String(u.email).toLowerCase()));
  const seenIds = new Set();
  const seenEmails = new Set();

  const evaluated = rawRows.map((row, idx) => {
    const rowNo = Number(row?.rowNo) || idx + 2;
    const loginId = String(row?.loginId || "").trim();
    const fullName = String(row?.fullName || "").trim();
    const role = normalizeStaffRole(row?.role);
    const email = cleanEmail(row?.email);
    const phone = String(row?.phone || "").replace(/\\D/g, "");
    const designation = String(row?.designation || "").trim() || null;
    const rawDept = String(row?.department || "").trim();
    const department = normalizeBranchName(rawDept) || rawDept || null;
    const qualification = String(row?.qualification || "").trim() || null;
    const employmentType = String(row?.employmentType || "").trim() || "Permanent";
    const category = String(row?.category || "").trim() || "GEN";
    const joiningDate = String(row?.joiningDate || "").trim() || null;
    const address = String(row?.address || "").trim() || null;

    const issues = [];
    if (!loginId) issues.push("Missing Employee ID");
    else if (existingLoginIds.has(loginId.toLowerCase())) issues.push("Duplicate Employee ID in DB");
    else if (seenIds.has(loginId.toLowerCase())) issues.push("Duplicate Employee ID in file");

    if (!fullName) issues.push("Missing Full Name");
    if (!role || !ALLOWED_STAFF_ROLES.has(role)) issues.push("Invalid Role (use faculty/accounts/admin)");

    if (!email || !isValidEmail(email)) issues.push("Invalid Email");
    else if (existingEmails.has(email)) issues.push("Duplicate Email in DB");
    else if (seenEmails.has(email)) issues.push("Duplicate Email in file");

    if (loginId) seenIds.add(loginId.toLowerCase());
    if (email) seenEmails.add(email);

    return {
      rowNo,
      loginId,
      fullName,
      role,
      email,
      phone: phone || null,
      designation,
      department,
      qualification,
      employmentType,
      category,
      joiningDate,
      address,
      valid: issues.length === 0,
      issues,
    };
  });

  const validRows = evaluated.filter((r) => r.valid);
  const invalidRows = evaluated.filter((r) => !r.valid);

  if (dryRun) {
    return res.status(200).json({
      dryRun: true,
      total: evaluated.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  if (validRows.length === 0) {
    return res.status(400).json({
      error: "No valid staff rows to import.",
      validCount: 0,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  // Hash temp passwords outside transaction to keep SQLite write lock tiny
  const prepared = [];
  for (const r of validRows) {
    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);
    prepared.push({ ...r, tempPassword, passwordHash });
  }

  const outcomes = [];
  await sequelize.transaction(async (t) => {
    for (const p of prepared) {
      await User.create(
        {
          loginId: p.loginId,
          fullName: p.fullName,
          role: p.role,
          email: p.email,
          phone: p.phone,
          passwordHash: p.passwordHash,
          status: "active",
          forcePasswordReset: true,
          designation: p.designation,
          department: p.department,
          qualification: p.qualification,
          employmentType: p.employmentType,
          category: p.category,
          joiningDate: p.joiningDate,
          address: p.address,
        },
        { transaction: t }
      );
      outcomes.push({
        "Employee ID": p.loginId,
        "Full Name": p.fullName,
        Role: p.role,
        Email: p.email,
        Department: p.department || "",
        Status: "Created",
        "Temp Password": p.tempPassword,
        Error: "",
      });
    }
  });

  for (const bad of invalidRows) {
    outcomes.push({
      "Employee ID": bad.loginId || "",
      "Full Name": bad.fullName || "",
      Role: bad.role || "",
      Email: bad.email || "",
      Department: bad.department || "",
      Status: "Skipped",
      "Temp Password": "",
      Error: bad.issues.join("; "),
    });
  }

  broadcastUpdate("User", { action: "bulk_created", count: prepared.length });
  return res.status(201).json({
    message: \`Staff import complete: \${prepared.length} created, \${invalidRows.length} skipped.\`,
    createdCount: prepared.length,
    failedCount: invalidRows.length,
    outcomes,
  });
});

// POST /api/admin/import/students — Dry-run validation & single-transaction batch creation
router.post("/students", async (req, res) => {
  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  const dryRun = Boolean(req.body?.dryRun);

  if (rawRows.length === 0) {
    return res.status(400).json({ error: "No student rows provided." });
  }
  if (rawRows.length > 500) {
    return res.status(400).json({ error: "Maximum 500 rows per batch import." });
  }

  const candidateEnrs = rawRows.map((r) => String(r?.enrollmentNo || "").trim()).filter(Boolean);
  const candidateLogins = rawRows.map((r) => String(r?.studentCode || r?.loginId || r?.enrollmentNo || "").trim()).filter(Boolean);

  const existingStudents = await Student.findAll({
    where: candidateEnrs.length ? { enrollmentNo: { [Op.in]: candidateEnrs } } : { enrollmentNo: "" },
    attributes: ["enrollmentNo"],
  });
  const existingUsers = await User.findAll({
    where: candidateLogins.length ? { loginId: { [Op.in]: candidateLogins } } : { loginId: "" },
    attributes: ["loginId"],
  });

  const dbEnrs = new Set(existingStudents.map((s) => String(s.enrollmentNo).toLowerCase()));
  const dbLogins = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));
  const seenEnrs = new Set();
  const seenLogins = new Set();

  const evaluated = rawRows.map((row, idx) => {
    const rowNo = Number(row?.rowNo) || idx + 2;
    const enrollmentNo = String(row?.enrollmentNo || "").trim();
    const studentCode = String(row?.studentCode || row?.loginId || enrollmentNo).trim();
    const fullName = String(row?.fullName || "").trim();
    const branch = normalizeBranchName(row?.branch);
    const currentSemester = Number(row?.semester || row?.currentSemester || 1);
    const safeSlug = studentCode.toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const rawEmail = cleanEmail(row?.email);
    const email = rawEmail && isValidEmail(rawEmail) ? rawEmail : (safeSlug ? \`\${safeSlug}@asmpolytechnic.edu.in\` : "");
    const batch = String(row?.batch || "2026-2029").trim();
    const batchYear = Number(String(batch).split("-")[0]) || 2026;

    const issues = [];
    if (!enrollmentNo) issues.push("Missing Enrollment No");
    else if (dbEnrs.has(enrollmentNo.toLowerCase())) issues.push("Duplicate Enrollment No in DB");
    else if (seenEnrs.has(enrollmentNo.toLowerCase())) issues.push("Duplicate Enrollment No in file");

    if (!studentCode) issues.push("Missing Student / Login ID");
    else if (dbLogins.has(studentCode.toLowerCase())) issues.push("Duplicate Login ID in DB");
    else if (seenLogins.has(studentCode.toLowerCase())) issues.push("Duplicate Login ID in file");

    if (!fullName) issues.push("Missing Full Name");
    if (!branch) issues.push(\`Unknown Branch (\${row?.branch || "blank"})\`);
    if (!Number.isInteger(currentSemester) || currentSemester < 1 || currentSemester > 6) {
      issues.push("Semester must be 1-6");
    }
    if (!email) issues.push("Cannot determine email");

    if (enrollmentNo) seenEnrs.add(enrollmentNo.toLowerCase());
    if (studentCode) seenLogins.add(studentCode.toLowerCase());

    return {
      rowNo,
      enrollmentNo,
      studentCode,
      fullName,
      branch,
      currentSemester,
      email,
      phone: String(row?.phone || "").replace(/\\D/g, "") || null,
      fatherName: String(row?.fatherName || "").trim() || null,
      guardianName: String(row?.guardianName || row?.fatherName || "").trim() || null,
      guardianPhone: String(row?.guardianPhone || row?.parentPhone || "").replace(/\\D/g, "") || null,
      category: String(row?.category || "").trim() || null,
      permanentAddress: String(row?.permanentAddress || row?.address || "").trim() || null,
      permanentPin: String(row?.permanentPin || "").trim() || null,
      communicationAddress: String(row?.communicationAddress || row?.address || "").trim() || null,
      communicationPin: String(row?.communicationPin || "").trim() || null,
      residenceType: String(row?.residenceType || "").trim() || null,
      batch,
      batchYear,
      yearSem: String(row?.yearSem || \`Sem \${currentSemester}\`).trim(),
      registrationDate: String(row?.registrationDate || "").trim() || null,
      parentLoginId: String(row?.parentLoginId || "").trim() || null,
      valid: issues.length === 0,
      issues,
    };
  });

  const validRows = evaluated.filter((r) => r.valid);
  const invalidRows = evaluated.filter((r) => !r.valid);

  if (dryRun) {
    return res.status(200).json({
      dryRun: true,
      total: evaluated.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  if (validRows.length === 0) {
    return res.status(400).json({
      error: "No valid student rows to import.",
      validCount: 0,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  const prepared = [];
  for (const r of validRows) {
    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);
    prepared.push({ ...r, tempPassword, passwordHash });
  }

  const outcomes = [];
  await sequelize.transaction(async (t) => {
    for (const p of prepared) {
      const user = await User.create(
        {
          loginId: p.studentCode,
          fullName: p.fullName,
          role: "student",
          email: p.email,
          phone: p.phone,
          passwordHash: p.passwordHash,
          status: "active",
          forcePasswordReset: true,
          category: p.category,
          address: p.permanentAddress,
        },
        { transaction: t }
      );
      await Student.create(
        {
          userId: user.id,
          enrollmentNo: p.enrollmentNo,
          studentCode: p.studentCode,
          branch: p.branch,
          batchYear: p.batchYear,
          currentSemester: p.currentSemester,
          fatherName: p.fatherName,
          guardianName: p.guardianName,
          guardianPhone: p.guardianPhone,
          address: p.permanentAddress,
          permanentAddress: p.permanentAddress,
          permanentPin: p.permanentPin,
          communicationAddress: p.communicationAddress,
          communicationPin: p.communicationPin,
          category: p.category,
          residenceType: p.residenceType,
          batch: p.batch,
          yearSem: p.yearSem,
          registrationDate: p.registrationDate,
          parentLoginId: p.parentLoginId,
          admissionStatus: "active",
        },
        { transaction: t }
      );
      outcomes.push({
        "Enrollment No": p.enrollmentNo,
        "Student ID": p.studentCode,
        "Full Name": p.fullName,
        Branch: p.branch,
        Semester: p.currentSemester,
        Status: "Created",
        "Temp Password": p.tempPassword,
        Error: "",
      });
    }
  });

  for (const bad of invalidRows) {
    outcomes.push({
      "Enrollment No": bad.enrollmentNo || "",
      "Student ID": bad.studentCode || "",
      "Full Name": bad.fullName || "",
      Branch: bad.branch || "",
      Semester: bad.currentSemester || "",
      Status: "Skipped",
      "Temp Password": "",
      Error: bad.issues.join("; "),
    });
  }

  broadcastUpdate("User", { action: "bulk_created", count: prepared.length });
  broadcastUpdate("Student", { action: "bulk_created", count: prepared.length });
  return res.status(201).json({
    message: \`Student import complete: \${prepared.length} created, \${invalidRows.length} skipped.\`,
    createdCount: prepared.length,
    failedCount: invalidRows.length,
    outcomes,
  });
});

module.exports = router;
`;
writeChecked(path.join(backend, "src", "routes", "importRoutes.js"), importRouteCode, true, "backend/src/routes/importRoutes.js");

// 10. Wire sqliteMigrations & importRoutes into backend/src/server.js
const srvPath = path.join(backend, "src", "server.js");
let srvCode = readUtf8(srvPath);
let srvNext = srvCode;
if (!srvNext.includes("./routes/importRoutes")) {
  srvNext = srvNext.replace(
    'const adminRoutes = require("./routes/adminRoutes");',
    'const adminRoutes = require("./routes/adminRoutes");\nconst importRoutes = require("./routes/importRoutes");'
  );
}
if (!srvNext.includes('"/api/admin/import"')) {
  srvNext = srvNext.replace(
    'app.use("/api/admin", adminRoutes);',
    'app.use("/api/admin/import", importRoutes);\napp.use("/api/admin", adminRoutes);'
  );
}
if (!srvNext.includes("runSqliteMigrations")) {
  srvNext = srvNext.replace(
    'if (!isSqlite) {\n      await require("./utils/migrate").runMigrations();\n    }',
    'if (!isSqlite) {\n      await require("./utils/migrate").runMigrations();\n    } else {\n      await require("./utils/sqliteMigrations").runSqliteMigrations(sequelize);\n    }'
  );
  if (!srvNext.includes("runSqliteMigrations")) {
    // CRLF fallback
    srvNext = srvNext.replace(
      'if (!isSqlite) {\r\n      await require("./utils/migrate").runMigrations();\r\n    }',
      'if (!isSqlite) {\r\n      await require("./utils/migrate").runMigrations();\r\n    } else {\r\n      await require("./utils/sqliteMigrations").runSqliteMigrations(sequelize);\r\n    }'
    );
  }
}
if (srvNext !== srvCode) {
  writeChecked(srvPath, srvNext, true, "backend/src/server.js (mounted /api/admin/import + SQLite migrations)");
} else {
  console.log("[SKIP] server.js already wired.");
}

// 11. Fix /api/fees 403 for Student & Parent in Dashboard.jsx, Fees.jsx, and feeController.js
const dashPath = path.join(frontend, "src", "pages", "Dashboard.jsx");
if (fs.existsSync(dashPath)) {
  const dashOrig = readUtf8(dashPath);
  const dashNext = dashOrig.replace(
    /\["admin",\s*"accounts",\s*"student"\]\.includes\(role\)\s*\?\s*api\.get\("\/fees"\)\.catch\(\(\)\s*=>\s*\(\{\s*data:\s*\{\s*fees:\s*\[\]\s*\}\s*\}\)\)\s*:\s*Promise\.resolve\(\{\s*data:\s*\{\s*fees:\s*\[\]\s*\}\s*\}\),/,
    '["admin", "accounts"].includes(role)\n        ? api.get("/fees").catch(() => ({ data: { fees: [] } }))\n        : role === "student"\n        ? api.get("/fees/my").catch(() => ({ data: { fees: [] } }))\n        : Promise.resolve({ data: { fees: [] } }),'
  );
  if (dashNext !== dashOrig) {
    writeChecked(dashPath, dashNext, false, "frontend/src/pages/Dashboard.jsx (student calls /fees/my)");
  } else {
    console.log("[SKIP] Dashboard.jsx fees call already updated or pattern differed.");
  }
}

const feesUiPath = path.join(frontend, "src", "pages", "Fees.jsx");
if (fs.existsSync(feesUiPath)) {
  const feesOrig = readUtf8(feesUiPath);
  const feesNext = feesOrig.replace(
    /api\.get\("\/fees"\),/,
    'api.get(canWrite ? "/fees" : "/fees/my"),'
  );
  if (feesNext !== feesOrig) {
    writeChecked(feesUiPath, feesNext, false, "frontend/src/pages/Fees.jsx (student/parent call /fees/my)");
  } else {
    console.log("[SKIP] Fees.jsx already updated.");
  }
}

// Upgrade getMyFees in feeController.js to support parent role + safe empty return
const feeCtrlPath = path.join(backend, "src", "controllers", "feeController.js");
if (fs.existsSync(feeCtrlPath)) {
  const fcOrig = readUtf8(feeCtrlPath);
  if (!fcOrig.includes("getParentChildren")) {
    const fcNext = fcOrig
      .replace(
        'const { FeeRecord, Student } = require("../models");',
        'const models = require("../models");\nconst { FeeRecord, Student } = models;\nconst { getParentChildren } = require("../utils/erpHelpers");'
      )
      .replace(
        /async function getMyFees\(req, res\) \{[\s\S]*?\n\}/,
        `async function getMyFees(req, res) {
  try {
    const role = String(req.user?.role || "").toLowerCase();
    if (role === "parent") {
      const children = await getParentChildren(models, req.user.sub);
      if (children.length === 0) return res.status(200).json({ fees: [] });
      const childIds = children.map((c) => c.id).filter(Boolean);
      const fees = await FeeRecord.findAll({
        where: { studentId: { [Op.in]: childIds } },
        order: [["dueDate", "ASC"]],
      });
      return res.status(200).json({ fees });
    }

    const student = await Student.findOne({ where: { userId: req.user.sub } });
    if (!student) {
      return res.status(200).json({ fees: [] });
    }

    const fees = await FeeRecord.findAll({
      where: { studentId: student.id },
      order: [["dueDate", "ASC"]],
    });

    return res.status(200).json({ fees });
  } catch (err) {
    console.error("Error fetching my fees:", err);
    return res.status(500).json({ error: "Internal server error while fetching fees." });
  }
}`
      );
    if (fcNext !== fcOrig) {
      writeChecked(feeCtrlPath, fcNext, true, "backend/src/controllers/feeController.js (parent support + empty-safe /fees/my)");
    }
  } else {
    console.log("[SKIP] feeController.js already updated.");
  }
}

// 12. Upgrade ImportStaffModal.jsx to use single-request backend batch import API with dry-run
const impModalPath = path.join(frontend, "src", "components", "admin", "ImportStaffModal.jsx");
if (fs.existsSync(impModalPath)) {
  const impModalCode = `import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { notifyLocalTabs } from "../../hooks/useRealtimeSync";

function normKey(key) {
  return String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function excelDateToIso(val) {
  if (!val && val !== 0) return "";
  if (typeof val === "number" && Number.isFinite(val)) {
    const parsed = XLSX.SSF?.parse_date_code?.(val);
    if (parsed?.y && parsed?.m && parsed?.d) {
      return \`\${parsed.y}-\${String(parsed.m).padStart(2, "0")}-\${String(parsed.d).padStart(2, "0")}\`;
    }
  }
  return String(val).trim();
}

function pickValue(rowMap, keys) {
  for (const k of keys) {
    if (rowMap[k] !== undefined && rowMap[k] !== null && String(rowMap[k]).trim() !== "") {
      return rowMap[k];
    }
  }
  return "";
}

function parseRowsFromWorkbook(wb) {
  const sheetName = wb.SheetNames.includes("Employees") ? "Employees" : wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) return [];
  const rawObjects = XLSX.utils.sheet_to_json(ws, { defval: "" });
  const parsed = [];

  for (let i = 0; i < rawObjects.length; i += 1) {
    const rowMap = {};
    for (const [k, v] of Object.entries(rawObjects[i])) {
      rowMap[normKey(k)] = v;
    }
    const loginId = String(pickValue(rowMap, ["employeeid", "empid", "loginid", "userid"])).trim();
    const fullName = String(pickValue(rowMap, ["fullname", "name", "employeename", "staffname"])).trim();
    const email = String(pickValue(rowMap, ["email", "emailid", "officialemail"])).trim().toLowerCase();
    if (!loginId && !fullName && !email) continue;

    parsed.push({
      rowNo: i + 2,
      loginId,
      fullName,
      role: String(pickValue(rowMap, ["role", "userrole"])).trim(),
      email,
      phone: String(pickValue(rowMap, ["phone", "mobile", "mobileno", "contact"])).replace(/\\D/g, ""),
      designation: String(pickValue(rowMap, ["designation", "post"])).trim(),
      department: String(pickValue(rowMap, ["departmentbranch", "department", "branch", "dept"])).trim(),
      qualification: String(pickValue(rowMap, ["qualification", "degree"])).trim(),
      employmentType: String(pickValue(rowMap, ["employmenttype", "jobtype"])).trim() || "Permanent",
      category: String(pickValue(rowMap, ["category"])).trim() || "GEN",
      joiningDate: excelDateToIso(pickValue(rowMap, ["joiningdate", "doj", "dateofjoining"])),
      address: String(pickValue(rowMap, ["address", "city"])).trim(),
    });
  }
  return parsed;
}

export default function ImportStaffModal({ isOpen = true, onClose, onImported }) {
  const fileRef = useRef(null);
  const [rawRows, setRawRows] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  function handleDownloadTemplate() {
    const sample = [
      {
        "Employee ID": "EMP26-1695CS-001",
        "Full Name": "Sandeep Tiwari",
        Role: "faculty",
        Designation: "Head of Department",
        "Department / Branch": "Computer Science & Engineering (BTE Code-1695)",
        Email: "sandeep.tiwari@asmp.ac.in",
        Phone: "9000000301",
        Qualification: "M.Tech (CSE)",
        "Employment Type": "Permanent",
        Category: "GEN",
        "Joining Date": "2024-07-15",
        Address: "Mathura, UP",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    XLSX.writeFile(wb, "ASM_Employee_Import_Template.xlsx");
  }

  async function handleFileChange(e) {
    setError("");
    setReport(null);
    setPreviewRows([]);
    setRawRows([]);
    const file = e.target.files?.[0];
    if (!file) {
      setFileName("");
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const parsed = parseRowsFromWorkbook(wb);
      if (parsed.length === 0) {
        setError("No employee rows found in the selected sheet.");
        return;
      }
      setFileName(file.name);
      setRawRows(parsed);
      setValidating(true);
      const { data } = await api.post("/admin/import/staff", { rows: parsed, dryRun: true });
      setPreviewRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not validate this Excel/CSV file."));
    } finally {
      setValidating(false);
    }
  }

  async function handleRunImport() {
    if (rawRows.length === 0) return;
    setImporting(true);
    setError("");
    try {
      const { data } = await api.post("/admin/import/staff", { rows: rawRows, dryRun: false });
      setReport({
        createdCount: data?.createdCount || 0,
        failedCount: data?.failedCount || 0,
        outcomes: Array.isArray(data?.outcomes) ? data.outcomes : [],
      });
      try { notifyLocalTabs("User"); } catch {}
      onImported?.(data?.message || "Staff batch import complete.");
    } catch (err) {
      setError(getErrorMessage(err, "Batch import failed."));
    } finally {
      setImporting(false);
    }
  }

  function handleDownloadReport() {
    if (!report?.outcomes?.length) return;
    const ws = XLSX.utils.json_to_sheet(report.outcomes);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Import Report");
    XLSX.writeFile(wb, "ASM_Staff_Import_Credentials.xlsx");
  }

  const validCount = previewRows.filter((r) => r.valid).length;
  const invalidCount = previewRows.length - validCount;

  return (
    <div className="erp-modal-backdrop" onClick={() => !importing && onClose?.()} role="dialog" aria-modal="true">
      <div className="erp-modal" style={{ maxWidth: "820px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Import Staff / Faculty (Batch Atomic Upload)</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Validates duplicates on the server before saving directly to the database
            </p>
          </div>
          <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-modal-close">x</button>
        </div>

        <div className="erp-modal-body space-y-4">
          {error && (
            <div className="erp-alert erp-alert-danger" role="alert">
              <span>!</span>
              <div>{error}</div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              disabled={importing || validating}
              className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"
            />
            <button type="button" onClick={handleDownloadTemplate} className="erp-btn erp-btn-secondary erp-btn-sm">
              Download Sample Template
            </button>
          </div>

          {validating && <div className="text-xs" style={{ color: "var(--text-muted)" }}>Validating rows against database...</div>}

          {previewRows.length > 0 && !report && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium">{fileName}</span>
                <span className="erp-badge erp-badge-success">{validCount} Valid</span>
                {invalidCount > 0 && <span className="erp-badge erp-badge-danger">{invalidCount} Will Skip</span>}
              </div>
              <div className="erp-table-container max-h-64 overflow-y-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Email</th>
                      <th>Server Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => (
                      <tr key={\`\${r.rowNo}-\${r.loginId}\`}>
                        <td className="font-mono text-xs">{r.rowNo}</td>
                        <td className="font-mono text-xs">{r.loginId || "-"}</td>
                        <td className="text-xs font-medium">{r.fullName || "-"}</td>
                        <td className="text-xs capitalize">{r.role || "-"}</td>
                        <td className="text-xs">{r.email || "-"}</td>
                        <td>
                          {r.valid ? (
                            <span className="erp-badge erp-badge-success">Ready</span>
                          ) : (
                            <span className="erp-badge erp-badge-danger" title={r.issues.join(", ")}>{r.issues[0]}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {report && (
            <div className="space-y-3">
              <div className="erp-alert erp-alert-info">
                <span>OK</span>
                <div>
                  Import complete: <strong>{report.createdCount}</strong> created, <strong>{report.failedCount}</strong> skipped.
                </div>
              </div>
              <div className="erp-table-container max-h-64 overflow-y-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Temp Password / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.outcomes.map((o, idx) => (
                      <tr key={idx}>
                        <td className="font-mono text-xs">{o["Employee ID"]}</td>
                        <td className="text-xs">{o["Full Name"]}</td>
                        <td className="text-xs capitalize">{o.Role}</td>
                        <td>
                          <span className={\`erp-badge \${o.Status === "Created" ? "erp-badge-success" : "erp-badge-danger"}\`}>
                            {o.Status}
                          </span>
                        </td>
                        <td className="font-mono text-xs">{o.Status === "Created" ? o["Temp Password"] : o.Error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="erp-modal-footer flex-wrap justify-between">
          <div>
            {report && (
              <button type="button" onClick={handleDownloadReport} className="erp-btn erp-btn-secondary erp-btn-sm">
                Download Credentials (.xlsx)
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-btn erp-btn-secondary erp-btn-sm">
              Close
            </button>
            {!report && (
              <button
                type="button"
                disabled={importing || validating || validCount === 0}
                onClick={handleRunImport}
                className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-50"
              >
                {importing ? "Importing..." : \`Import \${validCount} Valid Row(s)\`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
`;
  writeChecked(impModalPath, impModalCode, false, "frontend/src/components/admin/ImportStaffModal.jsx (batch atomic API + dry-run)");
}

// 13. Check sqlite3 dependency status & inspect remaining Phase 2B files (NO .env / secrets)
(async () => {
  console.log("\n=== sqlite3 Dependency Check ===");
  try {
    require.resolve("sqlite3");
    console.log("  sqlite3 is installed in node_modules (should also be in backend/package.json dependencies).");
  } catch {
    console.log("  sqlite3 NOT found in node_modules; checking sql.js.");
  }

  const pkg = JSON.parse(readUtf8(path.join(backend, "package.json")));
  console.log("  package.json has sqlite3:", Boolean(pkg.dependencies?.sqlite3), "| has sql.js:", Boolean(pkg.dependencies?.["sql.js"]));

  // Run SQLite migrations right now to verify tables & columns cleanly!
  console.log("\n=== Running SQLite Migrations Verification ===");
  const models = require(path.join(backend, "src", "models"));
  await models.sequelize.authenticate();
  await models.sequelize.sync({});
  const { runSqliteMigrations } = require(path.join(backend, "src", "utils", "sqliteMigrations"));
  await runSqliteMigrations(models.sequelize);

  // Print Phase 2B inspect output (for FeeRecord fix, CSRF enforcement, SSE auth, DB CRUD wiring)
  const outLines = [];
  const push = (t, body) => {
    const s = `\n=== ${t} ===\n${body}`;
    outLines.push(s);
    console.log(s);
  };

  try {
    const feeTbl = models.FeeRecord.getTableName();
    const [fks] = await models.sequelize.query(`PRAGMA foreign_key_list("${typeof feeTbl === "string" ? feeTbl : feeTbl.tableName}")`);
    const [cols] = await models.sequelize.query(`PRAGMA table_info("${typeof feeTbl === "string" ? feeTbl : feeTbl.tableName}")`);
    push("FeeRecord SQLite Schema", JSON.stringify({ table: feeTbl, columns: cols, foreignKeys: fks }, null, 2));
  } catch (e) {
    push("FeeRecord SQLite Schema", "Error: " + e.message);
  }

  const inspectList = [
    "backend/src/models/FeeRecord.js",
    "backend/src/middleware/auth.js",
    "backend/src/routes/csrfRoutes.js",
    "backend/src/controllers/adminController.js",
    "frontend/src/api/client.js",
  ];
  for (const rel of inspectList) {
    const fp = path.join(root, rel);
    if (fs.existsSync(fp)) {
      const lines = readUtf8(fp).split(/\r?\n/);
      push(`${rel} (${lines.length} lines)`, lines.slice(0, 140).map((l, i) => `${String(i + 1).padStart(3, " ")}: ${l}`).join("\n"));
    } else {
      push(rel, "[MISSING]");
    }
  }

  const outFile = path.join(process.env.USERPROFILE || root, "Desktop", "asm_phase2b_inspect.txt");
  fs.writeFileSync(outFile, outLines.join("\n"), "utf8");
  console.log(`\nSaved Phase 2B inspect file: ${outFile} (NO .env or secrets)`);
  console.log(`Backups saved to: ${backupDir}`);

  await models.sequelize.close().catch(() => {});
})();