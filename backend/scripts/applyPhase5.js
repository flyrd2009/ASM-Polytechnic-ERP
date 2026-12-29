const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "_backups", "phase5-" + stamp);
const legacyDir = path.join(root, "_backups", "legacy");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

function backupFile(fp) {
  if (!fs.existsSync(fp)) return;
  ensureDir(backupDir);
  const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
  fs.copyFileSync(fp, path.join(backupDir, rel));
}

function writeChecked(fp, content, isCjs, label) {
  if (isCjs) {
    new vm.Script(content, { filename: fp });
  }
  ensureDir(path.dirname(fp));
  if (fs.existsSync(fp)) backupFile(fp);
  fs.writeFileSync(fp, content, "utf8");
  console.log("[OK] " + label);
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(fp, exts, out);
    else if (exts.has(path.extname(ent.name).toLowerCase())) out.push(fp);
  }
  return out;
}

// 1. Make new components/admin/ImportStudentsModal.jsx compatible with open/isOpen & onImported/onSuccess/onDone
const newImpPath = path.join(frontend, "src", "components", "admin", "ImportStudentsModal.jsx");
if (fs.existsSync(newImpPath)) {
  const orig = readLf(newImpPath);
  let next = orig
    .replace(
      "export default function ImportStudentsModal({ isOpen = true, onClose, onImported }) {",
      "export default function ImportStudentsModal({ open, isOpen, onClose, onImported, onSuccess, onDone }) {\n  const visible = open !== undefined ? Boolean(open) : (isOpen !== undefined ? Boolean(isOpen) : false);"
    )
    .replace("  if (!isOpen) return null;", "  if (!visible) return null;")
    .replace(
      'onImported?.(data?.message || "Student batch import complete.");',
      'const notify = onImported || onSuccess || onDone;\n      notify?.(data?.message || "Student batch import complete.");'
    );
  if (next !== orig) {
    writeChecked(newImpPath, next, false, "frontend/src/components/admin/ImportStudentsModal.jsx (open/isOpen + callback compatibility)");
  } else {
    console.log("[SKIP] admin/ImportStudentsModal.jsx already compatible.");
  }
} else {
  console.log("[WARN] Missing frontend/src/components/admin/ImportStudentsModal.jsx");
}

// 2. Switch AdminUsers.jsx to new admin/ImportStudentsModal & archive old duplicate if unused
const auPath = path.join(frontend, "src", "pages", "admin", "AdminUsers.jsx");
if (fs.existsSync(auPath)) {
  const orig = readLf(auPath);
  const next = orig.replace(
    'import ImportStudentsModal from "../../components/ImportStudentsModal";',
    'import ImportStudentsModal from "../../components/admin/ImportStudentsModal";'
  );
  if (next !== orig) {
    writeChecked(auPath, next, false, "frontend/src/pages/admin/AdminUsers.jsx (switched to batch atomic admin/ImportStudentsModal)");
  } else {
    console.log("[SKIP] AdminUsers.jsx already imports admin/ImportStudentsModal or path differed.");
  }

  // Print lines 738-758 so props are visually verified
  const auLines = readLf(auPath).split("\n");
  console.log("\n=== AdminUsers.jsx ImportStudentsModal usage (lines 738-758) ===");
  for (let i = 738; i <= Math.min(758, auLines.length); i++) {
    console.log(String(i).padStart(4, " ") + ": " + auLines[i - 1]);
  }
}

const oldImpPath = path.join(frontend, "src", "components", "ImportStudentsModal.jsx");
if (fs.existsSync(oldImpPath)) {
  const srcFiles = walkFiles(path.join(frontend, "src"), new Set([".js", ".jsx", ".ts", ".tsx"]));
  const refs = [];
  for (const fp of srcFiles) {
    if (path.resolve(fp) === path.resolve(oldImpPath)) continue;
    const text = readLf(fp);
    const matchesOld =
      /components\/ImportStudentsModal(?:\.jsx)?["']/.test(text) ||
      (path.dirname(fp) === path.join(frontend, "src", "components") &&
        /\.\/ImportStudentsModal(?:\.jsx)?["']/.test(text));
    if (matchesOld) refs.push(path.relative(root, fp));
  }
  if (refs.length === 0) {
    ensureDir(legacyDir);
    const dest = path.join(legacyDir, "frontend__src__components__ImportStudentsModal.jsx");
    fs.renameSync(oldImpPath, dest);
    console.log("[ARCHIVE] Old duplicate ImportStudentsModal.jsx -> _backups/legacy/" + path.basename(dest));
  } else {
    console.log("[KEEP] Old ImportStudentsModal.jsx still referenced by: " + refs.join(", "));
  }
}

// 3. Switch EnrollStudentForm.jsx to DB-first merge (matchedMeta)
const enrollPath = path.join(frontend, "src", "components", "EnrollStudentForm.jsx");
if (fs.existsSync(enrollPath)) {
  const orig = readLf(enrollPath);
  if (!orig.includes("function dbFirstMerge")) {
    const dbFirstHelper = [
      "function dbFirstMerge(legacy, record) {",
      "  if (!legacy) return record;",
      "  const merged = { ...legacy };",
      "  for (const [k, v] of Object.entries(record || {})) {",
      '    if (v !== null && v !== undefined && v !== "") {',
      "      merged[k] = v;",
      "    } else if (!(k in merged)) {",
      "      merged[k] = v;",
      "    }",
      "  }",
      "  return merged;",
      "}",
    ].join("\n");

    let next = orig
      .replace(
        "export function mergeStudentRegistrationMeta(student) {",
        dbFirstHelper + "\n\nexport function mergeStudentRegistrationMeta(student) {"
      )
      .replace(
        "    student.enrollmentNo,\n    student.studentId,",
        "    student.enrollmentNo,\n    student.studentCode,\n    student.studentId,"
      )
      .replace(
        "return matchedMeta ? { ...matchedMeta, ...student } : student;",
        "return matchedMeta ? dbFirstMerge(matchedMeta, student) : student;"
      );

    if (next !== orig && next.includes("dbFirstMerge(matchedMeta, student)")) {
      writeChecked(enrollPath, next, false, "frontend/src/components/EnrollStudentForm.jsx (DB-first merge + studentCode lookup)");
    } else {
      console.log("[SKIP] EnrollStudentForm.jsx anchor mismatch; verify line 50 manually.");
    }
  } else {
    console.log("[SKIP] EnrollStudentForm.jsx already uses dbFirstMerge.");
  }
}

// 4. Upgrade backend/src/controllers/studentController.js (15 DB cols, dialect-safe Op.like search, pagination, branch normalization)
const stCtrlPath = path.join(backend, "src", "controllers", "studentController.js");
if (fs.existsSync(stCtrlPath)) {
  const orig = readLf(stCtrlPath);
  let next = orig;
  const changedParts = [];

  if (!next.includes("STUDENT_EXTRA_FIELDS")) {
    const headerOld = 'const { Student, StudentDocument, CertificateRequest, User } = require("../models");';
    const headerNew = [
      'const { Student, StudentDocument, CertificateRequest, User, sequelize } = require("../models");',
      'const { normalizeBranchName } = require("../constants/branches");',
      '',
      'const STUDENT_EXTRA_FIELDS = [',
      '  "studentCode", "fatherName", "yearLabel", "yearSem", "category",',
      '  "permanentAddress", "permanentPin", "communicationAddress", "communicationPin",',
      '  "residenceType", "course", "batch", "promotionSem", "registrationDate", "parentLoginId",',
      '];',
      '',
      'function pickExtraStudentFields(body) {',
      '  const out = {};',
      '  for (const key of STUDENT_EXTRA_FIELDS) {',
      '    if (body && body[key] !== undefined) {',
      '      const val = body[key];',
      '      out[key] = val === null ? null : (String(val).trim() || null);',
      '    }',
      '  }',
      '  return out;',
      '}',
    ].join("\n");
    if (next.includes(headerOld)) {
      next = next.replace(headerOld, headerNew);
      changedParts.push("imports/helpers");
    }
  }

  // Upgrade createProfile to normalize branch & save all 15 extra DB columns
  const createOld = [
    '  const student = await Student.create({',
    '    userId,',
    '    enrollmentNo,',
    '    branch,',
    '    batchYear,',
    '    currentSemester: currentSemester || 1,',
    '    dateOfBirth: dateOfBirth || null,',
    '    address: address || null,',
    '    guardianName: guardianName || null,',
    '    guardianPhone: guardianPhone || null,',
    '  });',
  ].join("\n");
  const createNew = [
    '  const extraFields = pickExtraStudentFields(req.body);',
    '  if (!extraFields.studentCode) {',
    '    extraFields.studentCode = String(req.body.studentId || enrollmentNo).trim();',
    '  }',
    '  const student = await Student.create({',
    '    userId,',
    '    enrollmentNo,',
    '    branch: normalizeBranchName(branch) || branch,',
    '    batchYear,',
    '    currentSemester: currentSemester || 1,',
    '    dateOfBirth: dateOfBirth || null,',
    '    address: address || extraFields.permanentAddress || null,',
    '    guardianName: guardianName || extraFields.fatherName || null,',
    '    guardianPhone: guardianPhone || null,',
    '    ...extraFields,',
    '  });',
  ].join("\n");
  if (next.includes(createOld)) {
    next = next.replace(createOld, createNew);
    changedParts.push("createProfile");
  }

  // Upgrade listStudents (fix PostgreSQL-only Op.iLike -> dialect-safe Op.like + enrollmentNo search + pagination)
  const listOld = [
    'async function listStudents(req, res) {',
    '  const { branch, batchYear, semester, search } = req.query;',
    '  const where = {};',
    '  if (branch) where.branch = branch;',
    '  if (batchYear) where.batchYear = batchYear;',
    '  if (semester) where.currentSemester = semester;',
    '',
    '  const { Op } = require("sequelize");',
    '  const userWhere = {};',
    '  if (search) {',
    '    userWhere[Op.or] = [{ fullName: { [Op.iLike]: `%${search}%` } }, { loginId: { [Op.iLike]: `%${search}%` } }];',
    '  }',
    '',
    '  const students = await Student.findAll({',
    '    where,',
    '    include: [{ model: User, attributes: ["fullName", "loginId", "email", "phone", "status"], where: userWhere }],',
    '    order: [["enrollmentNo", "ASC"]],',
    '    limit: 200,',
    '  });',
    '',
    '  return res.status(200).json({ students });',
    '}',
  ].join("\n");
  const listNew = [
    'async function listStudents(req, res) {',
    '  const { branch, batchYear, semester, search } = req.query;',
    '  const { Op } = require("sequelize");',
    '  const where = {};',
    '  if (branch) where.branch = branch;',
    '  if (batchYear) where.batchYear = batchYear;',
    '  if (semester) where.currentSemester = semester;',
    '',
    '  const likeOp = sequelize.getDialect() === "postgres" ? Op.iLike : Op.like;',
    '  const rawSearch = String(search || "").trim();',
    '  if (rawSearch) {',
    '    const matchingUsers = await User.findAll({',
    '      where: {',
    '        [Op.or]: [',
    '          { fullName: { [likeOp]: `%${rawSearch}%` } },',
    '          { loginId: { [likeOp]: `%${rawSearch}%` } },',
    '        ],',
    '      },',
    '      attributes: ["id"],',
    '    });',
    '    const matchedUserIds = matchingUsers.map((u) => u.id);',
    '    where[Op.or] = [',
    '      { enrollmentNo: { [likeOp]: `%${rawSearch}%` } },',
    '      ...(matchedUserIds.length > 0 ? [{ userId: { [Op.in]: matchedUserIds } }] : []),',
    '    ];',
    '  }',
    '',
    '  const pageNum = Math.max(1, Number(req.query.page) || 1);',
    '  const limitNum = req.query.limit !== undefined',
    '    ? Math.min(200, Math.max(1, Number(req.query.limit) || 50))',
    '    : 200;',
    '  const offset = (pageNum - 1) * limitNum;',
    '',
    '  const { rows: students, count: total } = await Student.findAndCountAll({',
    '    where,',
    '    include: [{ model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "status", "photoUrl"] }],',
    '    order: [["enrollmentNo", "ASC"]],',
    '    limit: limitNum,',
    '    offset,',
    '  });',
    '',
    '  const totalPages = Math.max(1, Math.ceil(total / limitNum));',
    '  res.setHeader("X-Total-Count", String(total));',
    '  res.setHeader("X-Page-Count", String(totalPages));',
    '',
    '  return res.status(200).json({ students, total, page: pageNum, totalPages });',
    '}',
  ].join("\n");
  if (next.includes(listOld)) {
    next = next.replace(listOld, listNew);
    changedParts.push("listStudents");
  }

  // Upgrade updateStudent allowed fields + branch normalization
  const updOld = '  const allowed = ["enrollmentNo", "branch", "batchYear", "currentSemester", "dateOfBirth", "address", "guardianName", "guardianPhone", "admissionStatus"];\n  const updates = {};\n  for (const key of allowed) {\n    if (req.body[key] !== undefined) updates[key] = req.body[key];\n  }';
  const updNew = [
    '  const allowed = [',
    '    "enrollmentNo", "branch", "batchYear", "currentSemester", "dateOfBirth",',
    '    "address", "guardianName", "guardianPhone", "admissionStatus",',
    '    ...STUDENT_EXTRA_FIELDS,',
    '  ];',
    '  const updates = {};',
    '  for (const key of allowed) {',
    '    if (req.body[key] !== undefined) updates[key] = req.body[key];',
    '  }',
    '  if (updates.branch !== undefined) {',
    '    updates.branch = normalizeBranchName(updates.branch) || updates.branch;',
    '  }',
    '  for (const key of STUDENT_EXTRA_FIELDS) {',
    '    if (updates[key] !== undefined && updates[key] !== null) {',
    '      updates[key] = String(updates[key]).trim() || null;',
    '    }',
    '  }',
  ].join("\n");
  if (next.includes(updOld)) {
    next = next.replace(updOld, updNew);
    changedParts.push("updateStudent");
  }

  if (next !== orig) {
    writeChecked(stCtrlPath, next, true, "backend/src/controllers/studentController.js (" + changedParts.join(", ") + ")");
  } else {
    console.log("[SKIP] studentController.js already updated or anchors differed.");
  }
}

// 5. Add optional SERVE_FRONTEND=true single-port campus LAN serving in backend/src/server.js
const srvPath = path.join(backend, "src", "server.js");
if (fs.existsSync(srvPath)) {
  const orig = readLf(srvPath);
  let next = orig;
  if (!next.includes("SERVE_FRONTEND")) {
    const oldCsp = [
      '    contentSecurityPolicy: {',
      '      directives: {',
      '        defaultSrc: ["\'none\'"],',
      '        frameAncestors: ["\'none\'"],',
      '      },',
      '    },',
    ].join("\n");
    const newCsp = [
      '    contentSecurityPolicy: process.env.SERVE_FRONTEND === "true"',
      '      ? false',
      '      : {',
      '          directives: {',
      '            defaultSrc: ["\'none\'"],',
      '            frameAncestors: ["\'none\'"],',
      '          },',
      '        },',
    ].join("\n");

    if (next.includes(oldCsp)) {
      next = next.replace(oldCsp, newCsp);
    }

    const apiNotFound = 'app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));';
    const lanBlock = [
      'if (process.env.SERVE_FRONTEND === "true") {',
      '  app.use("/api", helmet.contentSecurityPolicy({ directives: { defaultSrc: ["\'none\'"], frameAncestors: ["\'none\'"] } }));',
      '}',
      '',
      apiNotFound,
      '',
      '// Optional single-port campus LAN / production serving (enable via SERVE_FRONTEND=true in backend/.env)',
      'if (process.env.SERVE_FRONTEND === "true") {',
      '  const distDir = path.resolve(__dirname, "..", "..", "frontend", "dist");',
      '  const indexHtml = path.join(distDir, "index.html");',
      '  if (require("fs").existsSync(indexHtml)) {',
      '    app.use(',
      '      helmet.contentSecurityPolicy({',
      '        directives: {',
      '          defaultSrc: ["\'self\'"],',
      '          scriptSrc: ["\'self\'"],',
      '          styleSrc: ["\'self\'", "\'unsafe-inline\'"],',
      '          imgSrc: ["\'self\'", "data:", "blob:"],',
      '          fontSrc: ["\'self\'", "data:"],',
      '          connectSrc: ["\'self\'"],',
      '          workerSrc: ["\'self\'"],',
      '          objectSrc: ["\'none\'"],',
      '          frameAncestors: ["\'none\'"],',
      '          baseUri: ["\'self\'"],',
      '        },',
      '      })',
      '    );',
      '    app.use(express.static(distDir, { index: false, etag: true, maxAge: "1h" }));',
      '    app.get("*", (req, res, next) => {',
      '      if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();',
      '      return res.sendFile(indexHtml);',
      '    });',
      '  } else {',
      '    console.warn("SERVE_FRONTEND=true but frontend/dist/index.html is missing. Run npm run build inside frontend/ first.");',
      '  }',
      '}',
    ].join("\n");

    if (next.includes(apiNotFound)) {
      next = next.replace(apiNotFound, lanBlock);
      // Place strict /api CSP before routes if SERVE_FRONTEND=true
      next = next.replace(
        'if (process.env.SERVE_FRONTEND === "true") {\n  app.use("/api", helmet.contentSecurityPolicy({ directives: { defaultSrc: ["\'none\'"], frameAncestors: ["\'none\'"] } }));\n}\n\n',
        ""
      );
      next = next.replace(
        'app.use("/api/", apiLimiter);',
        'if (process.env.SERVE_FRONTEND === "true") {\n  app.use("/api", helmet.contentSecurityPolicy({ directives: { defaultSrc: ["\'none\'"], frameAncestors: ["\'none\'"] } }));\n}\napp.use("/api/", apiLimiter);'
      );
      writeChecked(srvPath, next, true, "backend/src/server.js (added optional SERVE_FRONTEND=true single-port LAN mode)");
    } else {
      console.log("[SKIP] server.js /api 404 anchor not matched.");
    }
  } else {
    console.log("[SKIP] server.js already has SERVE_FRONTEND support.");
  }
}

// 6. Create Windows Task Scheduler helper: backend/scripts/runBackup.cmd
const cmdPath = path.join(backend, "scripts", "runBackup.cmd");
const cmdCode = [
  "@echo off",
  'cd /d "%~dp0.."',
  "if not exist logs mkdir logs",
  "node scripts\\backupErp.js >> logs\\backup.log 2>&1",
  "",
].join("\r\n");
writeChecked(cmdPath, cmdCode, false, "backend/scripts/runBackup.cmd (for Windows Task Scheduler)");

// 7. Verify dialect-safe Student search query (read-only) & frontend build
(async () => {
  console.log("\n=== Read-Only Student Search Test (Op.like) ===");
  const { Op } = require("sequelize");
  const { sequelize, Student, User } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    const likeOp = sequelize.getDialect() === "postgres" ? Op.iLike : Op.like;
    const matchedUsers = await User.findAll({
      where: { [Op.or]: [{ fullName: { [likeOp]: "%a%" } }, { loginId: { [likeOp]: "%a%" } }] },
      attributes: ["id"],
    });
    const result = await Student.findAndCountAll({
      where: {
        [Op.or]: [
          { enrollmentNo: { [likeOp]: "%a%" } },
          ...(matchedUsers.length > 0 ? [{ userId: { [Op.in]: matchedUsers.map((u) => u.id) } }] : []),
        ],
      },
      include: [{ model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "status", "photoUrl"] }],
      limit: 5,
    });
    console.log("[PASS] Dialect-safe search query executed cleanly (dialect=" + sequelize.getDialect() + ", matched=" + result.count + ")");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== Running Frontend Production Build Check (vite build) ===");
  try {
    execSync("npm run build", { cwd: frontend, stdio: "inherit" });
    console.log("[PASS] Frontend production build succeeded cleanly!");
  } catch {
    console.log("[WARN] Frontend build failed — backups in " + backupDir + " (or revert via git checkout).");
    process.exitCode = 1;
  }

  console.log("\nBackups saved to: " + backupDir);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});