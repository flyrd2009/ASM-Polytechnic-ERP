const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "_backups", "phase2b-" + stamp);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readUtf8(p) {
  return fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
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

// 1. Add installed sqlite3 version to backend/package.json
const pkgPath = path.join(backend, "package.json");
const sqlitePkgPath = path.join(backend, "node_modules", "sqlite3", "package.json");
if (fs.existsSync(pkgPath) && fs.existsSync(sqlitePkgPath)) {
  const pkg = JSON.parse(readUtf8(pkgPath));
  const sqPkg = JSON.parse(readUtf8(sqlitePkgPath));
  if (!pkg.dependencies) pkg.dependencies = {};
  if (!pkg.dependencies.sqlite3) {
    pkg.dependencies.sqlite3 = "^" + sqPkg.version;
    // Also add backup script shortcut
    if (!pkg.scripts) pkg.scripts = {};
    if (!pkg.scripts.backup) pkg.scripts.backup = "node scripts/backupErp.js";
    if (!pkg.scripts.smoke) pkg.scripts.smoke = "node scripts/smokeTest.js";
    writeChecked(pkgPath, JSON.stringify(pkg, null, 2) + "\n", false, "backend/package.json (added sqlite3 ^" + sqPkg.version + ", backup & smoke scripts)");
  } else {
    console.log("[SKIP] backend/package.json already lists sqlite3.");
  }
} else {
  console.log("[WARN] Could not resolve node_modules/sqlite3/package.json; skipped package.json update.");
}

// 2. Fix FeeRecord association in backend/src/models/index.js (Student, not User)
const idxPath = path.join(backend, "src", "models", "index.js");
if (fs.existsSync(idxPath)) {
  const orig = readUtf8(idxPath);
  const next = orig
    .replace(
      'User.hasMany(FeeRecord, { foreignKey: "studentId", as: "feeRecords" });',
      'Student.hasMany(FeeRecord, { foreignKey: "studentId", as: "feeRecords" });'
    )
    .replace(
      'FeeRecord.belongsTo(User, { foreignKey: "studentId", as: "student" });',
      'FeeRecord.belongsTo(Student, { foreignKey: "studentId", as: "student" });'
    );
  if (next !== orig) {
    writeChecked(idxPath, next, true, "backend/src/models/index.js (FeeRecord -> Student association fixed)");
  } else {
    console.log("[SKIP] models/index.js FeeRecord association already fixed or pattern differed.");
  }
}

// 3. Upgrade backend/src/controllers/feeController.js (dual payload, Student+User join, pagination, broadcastUpdate)
const feeCtrlPath = path.join(backend, "src", "controllers", "feeController.js");
const feeCtrlCode = [
  'const models = require("../models");',
  'const { FeeRecord, Student, User } = models;',
  'const { Op } = require("sequelize");',
  'const { getParentChildren, getTodayStr } = require("../utils/erpHelpers");',
  'const { broadcastUpdate } = require("../utils/realtime");',
  '',
  'function formatFeeRow(row) {',
  '  const plain = typeof row.toJSON === "function" ? row.toJSON() : { ...row };',
  '  return {',
  '    ...plain,',
  '    amountPaid: plain.status === "paid" ? Number(plain.amount || 0) : 0,',
  '    receiptNo: plain.transactionId || null,',
  '    paymentMode: plain.feeType || null,',
  '  };',
  '}',
  '',
  'async function getMyFees(req, res) {',
  '  try {',
  '    const role = String(req.user?.role || "").toLowerCase();',
  '    if (role === "parent") {',
  '      const children = await getParentChildren(models, req.user.sub);',
  '      if (children.length === 0) return res.status(200).json({ fees: [] });',
  '      const childIds = children.map((c) => c.id).filter(Boolean);',
  '      const fees = await FeeRecord.findAll({',
  '        where: { studentId: { [Op.in]: childIds } },',
  '        include: [{',
  '          model: Student,',
  '          as: "student",',
  '          attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],',
  '          include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],',
  '        }],',
  '        order: [["dueDate", "ASC"]],',
  '      });',
  '      return res.status(200).json({ fees: fees.map(formatFeeRow) });',
  '    }',
  '',
  '    const student = await Student.findOne({ where: { userId: req.user.sub } });',
  '    if (!student) {',
  '      return res.status(200).json({ fees: [] });',
  '    }',
  '',
  '    const fees = await FeeRecord.findAll({',
  '      where: { studentId: student.id },',
  '      include: [{',
  '        model: Student,',
  '        as: "student",',
  '        attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],',
  '        include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],',
  '      }],',
  '      order: [["dueDate", "ASC"]],',
  '    });',
  '',
  '    return res.status(200).json({ fees: fees.map(formatFeeRow) });',
  '  } catch (err) {',
  '    console.error("Error fetching my fees:", err);',
  '    return res.status(500).json({ error: "Internal server error while fetching fees." });',
  '  }',
  '}',
  '',
  'async function createFee(req, res) {',
  '  try {',
  '    const body = req.body || {};',
  '    const studentId = String(body.studentId || "").trim();',
  '    const feeType = String(body.feeType || body.paymentMode || "Tuition / General").trim();',
  '    const rawAmount = body.amount !== undefined ? body.amount : body.amountPaid;',
  '    const amount = Number(rawAmount);',
  '    const dueDate = String(body.dueDate || getTodayStr()).trim();',
  '    const status = ["pending", "paid", "partial"].includes(String(body.status || "").toLowerCase())',
  '      ? String(body.status).toLowerCase()',
  '      : (body.amountPaid !== undefined ? "paid" : "pending");',
  '    const transactionId = String(body.transactionId || body.receiptNo || "").trim() ||',
  '      (status === "paid" ? "ASM-" + Date.now().toString().slice(-6) : null);',
  '    const paymentDate = status === "paid" ? (body.paymentDate || getTodayStr()) : (body.paymentDate || null);',
  '',
  '    if (!studentId || !Number.isFinite(amount) || amount <= 0) {',
  '      return res.status(400).json({ error: "Valid studentId and positive amount are required." });',
  '    }',
  '',
  '    const student = await Student.findByPk(studentId);',
  '    if (!student) {',
  '      return res.status(404).json({ error: "Selected student not found." });',
  '    }',
  '',
  '    const fee = await FeeRecord.create({',
  '      studentId: student.id,',
  '      feeType,',
  '      amount: Number(amount.toFixed(2)),',
  '      dueDate,',
  '      paymentDate,',
  '      status,',
  '      transactionId,',
  '    });',
  '',
  '    broadcastUpdate("FeeRecord", { action: "created", id: fee.id });',
  '    return res.status(201).json({',
  '      message: "Fee record created successfully.",',
  '      fee: formatFeeRow(fee),',
  '    });',
  '  } catch (err) {',
  '    console.error("Error creating fee record:", err);',
  '    return res.status(500).json({ error: "Internal server error while creating fee record." });',
  '  }',
  '}',
  '',
  'async function markFeeAsPaid(req, res) {',
  '  try {',
  '    const { id } = req.params;',
  '    const { transactionId, paymentDate } = req.body || {};',
  '',
  '    const fee = await FeeRecord.findByPk(id);',
  '    if (!fee) {',
  '      return res.status(404).json({ error: "Fee record not found." });',
  '    }',
  '',
  '    await fee.update({',
  '      status: "paid",',
  '      transactionId: transactionId || fee.transactionId || "TID-" + Math.random().toString(36).slice(2, 11).toUpperCase(),',
  '      paymentDate: paymentDate || getTodayStr(),',
  '    });',
  '',
  '    broadcastUpdate("FeeRecord", { action: "updated", id: fee.id });',
  '    return res.status(200).json({',
  '      message: "Fee marked as paid successfully.",',
  '      fee: formatFeeRow(fee),',
  '    });',
  '  } catch (err) {',
  '    console.error("Error marking fee as paid:", err);',
  '    return res.status(500).json({ error: "Internal server error while updating payment status." });',
  '  }',
  '}',
  '',
  'async function getAllFees(req, res) {',
  '  try {',
  '    const search = String(req.query.search || "").trim().toLowerCase();',
  '    const status = String(req.query.status || "").trim().toLowerCase();',
  '    const pageNum = Math.max(1, Number(req.query.page) || 1);',
  '    const hasLimit = req.query.limit !== undefined;',
  '    const limitNum = hasLimit ? Math.min(200, Math.max(1, Number(req.query.limit) || 50)) : null;',
  '',
  '    const where = {};',
  '    if (status && ["pending", "paid", "partial"].includes(status)) {',
  '      where.status = status;',
  '    }',
  '',
  '    const rows = await FeeRecord.findAll({',
  '      where,',
  '      include: [{',
  '        model: Student,',
  '        as: "student",',
  '        attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],',
  '        include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],',
  '      }],',
  '      order: [["dueDate", "DESC"], ["createdAt", "DESC"]],',
  '    });',
  '',
  '    let fees = rows.map(formatFeeRow);',
  '    if (search) {',
  '      fees = fees.filter((f) => {',
  '        const hay = [',
  '          f.studentId,',
  '          f.feeType,',
  '          f.transactionId,',
  '          f.student?.enrollmentNo,',
  '          f.student?.branch,',
  '          f.student?.User?.fullName,',
  '          f.student?.User?.loginId,',
  '        ].filter(Boolean).join(" ").toLowerCase();',
  '        return hay.includes(search);',
  '      });',
  '    }',
  '',
  '    const total = fees.length;',
  '    if (limitNum) {',
  '      const start = (pageNum - 1) * limitNum;',
  '      fees = fees.slice(start, start + limitNum);',
  '      res.setHeader("X-Total-Count", String(total));',
  '      res.setHeader("X-Page-Count", String(Math.max(1, Math.ceil(total / limitNum))));',
  '    }',
  '',
  '    return res.status(200).json({',
  '      fees,',
  '      total,',
  '      page: pageNum,',
  '      totalPages: limitNum ? Math.max(1, Math.ceil(total / limitNum)) : 1,',
  '    });',
  '  } catch (err) {',
  '    console.error("Error fetching all fees:", err);',
  '    return res.status(500).json({ error: "Internal server error while fetching all fee records." });',
  '  }',
  '}',
  '',
  'module.exports = { getMyFees, createFee, markFeeAsPaid, getAllFees };',
  '',
].join("\n");
writeChecked(feeCtrlPath, feeCtrlCode, true, "backend/src/controllers/feeController.js (dual payload, Student+User join, pagination)");

// 4. Fix CSRF token rotation bug in backend/src/routes/csrfRoutes.js
const csrfRoutePath = path.join(backend, "src", "routes", "csrfRoutes.js");
if (fs.existsSync(csrfRoutePath)) {
  const orig = readUtf8(csrfRoutePath);
  const next = orig
    .replace(
      'await issueCsrfToken(session.id);\n    res.cookie("csrfToken", session.csrfToken,',
      'const newCsrfToken = await issueCsrfToken(session.id);\n    res.cookie("csrfToken", newCsrfToken,'
    )
    .replace(
      'await issueCsrfToken(session.id);\r\n    res.cookie("csrfToken", session.csrfToken,',
      'const newCsrfToken = await issueCsrfToken(session.id);\r\n    res.cookie("csrfToken", newCsrfToken,'
    );
  if (next !== orig) {
    writeChecked(csrfRoutePath, next, true, "backend/src/routes/csrfRoutes.js (returns newly rotated CSRF cookie)");
  } else {
    console.log("[SKIP] csrfRoutes.js already fixed.");
  }
}

// 5. Fix exempt-path check in backend/src/middleware/csrf.js so it works inside sub-routers
const csrfMwPath = path.join(backend, "src", "middleware", "csrf.js");
if (fs.existsSync(csrfMwPath)) {
  const orig = readUtf8(csrfMwPath);
  const next = orig.replace(
    'const path = req.path || "";\n  if (EXEMPT_PATHS.some((p) => path === p || path.startsWith(p + "/"))) return next();',
    'const reqPath = (req.originalUrl || req.path || "").split("?")[0].replace(/^\\/api(?=\\/|$)/, "") || "/";\n  if (EXEMPT_PATHS.some((p) => reqPath === p || reqPath.startsWith(p + "/"))) return next();'
  ).replace(
    'const path = req.path || "";\r\n  if (EXEMPT_PATHS.some((p) => path === p || path.startsWith(p + "/"))) return next();',
    'const reqPath = (req.originalUrl || req.path || "").split("?")[0].replace(/^\\/api(?=\\/|$)/, "") || "/";\r\n  if (EXEMPT_PATHS.some((p) => reqPath === p || reqPath.startsWith(p + "/"))) return next();'
  );
  if (next !== orig) {
    writeChecked(csrfMwPath, next, true, "backend/src/middleware/csrf.js (sub-router safe EXEMPT_PATHS check)");
  } else {
    console.log("[SKIP] csrf.js already updated.");
  }
}

// 6. Persist staff HR + student registration fields in adminController.js createUser
const adminCtrlPath = path.join(backend, "src", "controllers", "adminController.js");
if (fs.existsSync(adminCtrlPath)) {
  let orig = readUtf8(adminCtrlPath);
  let next = orig;
  if (!next.includes("normalizeBranchName")) {
    next = next.replace(
      'const { phoneMatch } = require("../utils/phone");',
      'const { phoneMatch } = require("../utils/phone");\nconst { normalizeBranchName } = require("../constants/branches");'
    );
  }
  if (!next.includes("employmentType")) {
    next = next.replace(
      'const { loginId, email, fullName, role, phone, studentProfile } = req.body;',
      'const { loginId, email, fullName, role, phone, studentProfile, designation, department, qualification, employmentType, category, joiningDate, address } = req.body;'
    );
    next = next.replace(
      '        forcePasswordReset: true,\n      },',
      '        forcePasswordReset: true,\n        designation: designation || null,\n        department: department || null,\n        qualification: qualification || null,\n        employmentType: employmentType || null,\n        category: category || null,\n        joiningDate: joiningDate || null,\n        address: address || null,\n      },'
    ).replace(
      '        forcePasswordReset: true,\r\n      },',
      '        forcePasswordReset: true,\r\n        designation: designation || null,\r\n        department: department || null,\r\n        qualification: qualification || null,\r\n        employmentType: employmentType || null,\r\n        category: category || null,\r\n        joiningDate: joiningDate || null,\r\n        address: address || null,\r\n      },'
    );
    next = next.replace(
      '          branch: studentProfile.branch,\n          batchYear: Number(studentProfile.batchYear),\n          currentSemester: studentProfile.currentSemester ? Number(studentProfile.currentSemester) : 1,\n        },',
      '          branch: normalizeBranchName(studentProfile.branch) || studentProfile.branch,\n          batchYear: Number(studentProfile.batchYear),\n          currentSemester: studentProfile.currentSemester ? Number(studentProfile.currentSemester) : 1,\n          guardianName: studentProfile.guardianName || null,\n          guardianPhone: studentProfile.guardianPhone || null,\n          address: studentProfile.address || studentProfile.permanentAddress || null,\n          studentCode: studentProfile.studentCode || studentProfile.studentId || loginId,\n          fatherName: studentProfile.fatherName || null,\n          yearLabel: studentProfile.yearLabel || studentProfile.year || null,\n          yearSem: studentProfile.yearSem || null,\n          category: studentProfile.category || null,\n          permanentAddress: studentProfile.permanentAddress || studentProfile.address || null,\n          permanentPin: studentProfile.permanentPin || null,\n          communicationAddress: studentProfile.communicationAddress || null,\n          communicationPin: studentProfile.communicationPin || null,\n          residenceType: studentProfile.residenceType || null,\n          course: studentProfile.course || null,\n          batch: studentProfile.batch || null,\n          promotionSem: studentProfile.promotionSem || null,\n          registrationDate: studentProfile.registrationDate || null,\n          parentLoginId: studentProfile.parentLoginId || null,\n        },'
    ).replace(
      '          branch: studentProfile.branch,\r\n          batchYear: Number(studentProfile.batchYear),\r\n          currentSemester: studentProfile.currentSemester ? Number(studentProfile.currentSemester) : 1,\r\n        },',
      '          branch: normalizeBranchName(studentProfile.branch) || studentProfile.branch,\r\n          batchYear: Number(studentProfile.batchYear),\r\n          currentSemester: studentProfile.currentSemester ? Number(studentProfile.currentSemester) : 1,\r\n          guardianName: studentProfile.guardianName || null,\r\n          guardianPhone: studentProfile.guardianPhone || null,\r\n          address: studentProfile.address || studentProfile.permanentAddress || null,\r\n          studentCode: studentProfile.studentCode || studentProfile.studentId || loginId,\r\n          fatherName: studentProfile.fatherName || null,\r\n          yearLabel: studentProfile.yearLabel || studentProfile.year || null,\r\n          yearSem: studentProfile.yearSem || null,\r\n          category: studentProfile.category || null,\r\n          permanentAddress: studentProfile.permanentAddress || studentProfile.address || null,\r\n          permanentPin: studentProfile.permanentPin || null,\r\n          communicationAddress: studentProfile.communicationAddress || null,\r\n          communicationPin: studentProfile.communicationPin || null,\r\n          residenceType: studentProfile.residenceType || null,\r\n          course: studentProfile.course || null,\r\n          batch: studentProfile.batch || null,\r\n          promotionSem: studentProfile.promotionSem || null,\r\n          registrationDate: studentProfile.registrationDate || null,\r\n          parentLoginId: studentProfile.parentLoginId || null,\r\n        },'
    );
    next = next.replace(
      'user: { id: user.id, loginId: user.loginId, email: user.email, fullName: user.fullName, role: user.role },',
      'user: { id: user.id, loginId: user.loginId, email: user.email, fullName: user.fullName, role: user.role, designation: user.designation, department: user.department, qualification: user.qualification, employmentType: user.employmentType, category: user.category, joiningDate: user.joiningDate, address: user.address },'
    );
  }
  if (next !== orig) {
    writeChecked(adminCtrlPath, next, true, "backend/src/controllers/adminController.js (persists staff HR & student registration columns)");
  } else {
    console.log("[SKIP] adminController.js createUser already updated or anchor differed.");
  }
}

// 7. Upgrade frontend/src/api/client.js (FormData boundary safe, port 5001 default, lowercase method check, mutation cache clear)
const clientPath = path.join(frontend, "src", "api", "client.js");
if (fs.existsSync(clientPath)) {
  let orig = readUtf8(clientPath);
  let next = orig
    .replace('"http://localhost:5000/api"', '"http://localhost:5001/api"')
    .replace(
      '  // Attach access token\n  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;',
      '  // Attach access token\n  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;\n  // Let browser set multipart boundary for FormData uploads\n  if (typeof FormData !== "undefined" && config.data instanceof FormData) {\n    delete config.headers["Content-Type"];\n  }'
    )
    .replace(
      '  // Attach access token\r\n  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;',
      '  // Attach access token\r\n  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;\r\n  // Let browser set multipart boundary for FormData uploads\r\n  if (typeof FormData !== "undefined" && config.data instanceof FormData) {\r\n    delete config.headers["Content-Type"];\r\n  }'
    )
    .replace(/config\.method === "GET"/g, '(config.method || "get").toLowerCase() === "get"')
    .replace(/res\.config\.method === "GET"/g, '(res.config.method || "get").toLowerCase() === "get"')
    .replace(/original\?\.method === "GET"/g, '(original?.method || "get").toLowerCase() === "get"');

  // Clear GET responseCache on any successful mutation
  if (!next.includes("clearCache()")) {
    next = next.replace(
      '      // Clean up pending request\n      pendingRequests.delete(key);\n    }\n    return res;',
      '      // Clean up pending request\n      pendingRequests.delete(key);\n    } else if (!SAFE_METHODS.has((res.config.method || "get").toUpperCase())) {\n      clearCache();\n    }\n    return res;'
    ).replace(
      '      // Clean up pending request\r\n      pendingRequests.delete(key);\r\n    }\r\n    return res;',
      '      // Clean up pending request\r\n      pendingRequests.delete(key);\r\n    } else if (!SAFE_METHODS.has((res.config.method || "get").toUpperCase())) {\r\n      clearCache();\r\n    }\r\n    return res;'
    );
  }

  // Note: Remove broken Promise return from request interceptor (returning a Response Promise breaks Axios)
  next = next.replace(
    /\/\/ Request deduplication for GET requests[\s\S]*?return config;/,
    "return config;"
  );

  if (next !== orig) {
    writeChecked(clientPath, next, false, "frontend/src/api/client.js (FormData boundary fix, port 5001, clean GET handling)");
  } else {
    console.log("[SKIP] client.js already clean.");
  }
}

// 8. Upgrade frontend/src/hooks/useRealtimeSync.js (Singleton SSE + BroadcastChannel + 250ms debounce)
const rtHookPath = path.join(frontend, "src", "hooks", "useRealtimeSync.js");
const rtHookCode = [
  'import { useEffect, useRef } from "react";',
  '',
  'const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001/api";',
  'const CHANNEL_NAME = "asm_erp_realtime";',
  'const DEBOUNCE_MS = 250;',
  '',
  'const subscribers = new Set();',
  'let sharedEventSource = null;',
  'let sharedChannel = null;',
  '',
  'function dispatchTopic(rawTopic) {',
  '  const incoming = String(rawTopic || "").toLowerCase();',
  '  if (!incoming || incoming === "connected") return;',
  '  for (const sub of subscribers) {',
  '    if (sub.topics.size === 0 || sub.topics.has(incoming) || incoming === "*") {',
  '      sub.schedule();',
  '    }',
  '  }',
  '}',
  '',
  'function ensureConnections() {',
  '  if (!sharedChannel && typeof BroadcastChannel !== "undefined") {',
  '    try {',
  '      sharedChannel = new BroadcastChannel(CHANNEL_NAME);',
  '      sharedChannel.onmessage = (event) => {',
  '        dispatchTopic(event.data?.topic);',
  '      };',
  '    } catch {',
  '      sharedChannel = null;',
  '    }',
  '  }',
  '',
  '  if (!sharedEventSource && typeof EventSource !== "undefined") {',
  '    const streamUrl = API_BASE.replace(/\\/$/, "") + "/realtime/stream";',
  '    sharedEventSource = new EventSource(streamUrl, { withCredentials: true });',
  '    sharedEventSource.onmessage = (event) => {',
  '      try {',
  '        const data = JSON.parse(event.data);',
  '        dispatchTopic(data?.topic);',
  '      } catch {',
  '        // ignore malformed heartbeat/ping',
  '      }',
  '    };',
  '  }',
  '}',
  '',
  'function teardownIfIdle() {',
  '  if (subscribers.size > 0) return;',
  '  if (sharedEventSource) {',
  '    sharedEventSource.close();',
  '    sharedEventSource = null;',
  '  }',
  '  if (sharedChannel) {',
  '    sharedChannel.close();',
  '    sharedChannel = null;',
  '  }',
  '}',
  '',
  'export function useRealtimeSync(topics = [], onSync) {',
  '  const callbackRef = useRef(onSync);',
  '  callbackRef.current = onSync;',
  '  const topicKey = Array.isArray(topics) ? topics.map((t) => String(t).toLowerCase()).sort().join(",") : "";',
  '',
  '  useEffect(() => {',
  '    if (!callbackRef.current) return;',
  '    const topicSet = new Set(topicKey ? topicKey.split(",").filter(Boolean) : []);',
  '    let timer = null;',
  '',
  '    const subscriber = {',
  '      topics: topicSet,',
  '      schedule() {',
  '        if (timer) clearTimeout(timer);',
  '        timer = setTimeout(() => {',
  '          callbackRef.current?.();',
  '        }, DEBOUNCE_MS);',
  '      },',
  '    };',
  '',
  '    subscribers.add(subscriber);',
  '    ensureConnections();',
  '',
  '    return () => {',
  '      if (timer) clearTimeout(timer);',
  '      subscribers.delete(subscriber);',
  '      teardownIfIdle();',
  '    };',
  '  }, [topicKey]);',
  '}',
  '',
  'export function notifyLocalTabs(topic = "*") {',
  '  // Notify subscribers in the same tab too (debounced)',
  '  dispatchTopic(topic);',
  '  if (typeof BroadcastChannel !== "undefined") {',
  '    try {',
  '      const channel = sharedChannel || new BroadcastChannel(CHANNEL_NAME);',
  '      channel.postMessage({ topic, ts: Date.now() });',
  '      if (channel !== sharedChannel) channel.close();',
  '    } catch {',
  '      // ignore channel errors',
  '    }',
  '  }',
  '}',
  '',
].join("\n");
writeChecked(rtHookPath, rtHookCode, false, "frontend/src/hooks/useRealtimeSync.js (singleton SSE + debounced BroadcastChannel)");

// 9. Update AddStaffModal.jsx to send HR metadata directly to DB
const addStaffPath = path.join(frontend, "src", "components", "admin", "AddStaffModal.jsx");
if (fs.existsSync(addStaffPath)) {
  const orig = readUtf8(addStaffPath);
  const next = orig.replace(
    '      const payload = {\n        loginId: cleanId,\n        fullName: cleanName,\n        role,\n        email: cleanEmail,\n        phone: cleanPhone,\n      };',
    '      const payload = {\n        loginId: cleanId,\n        fullName: cleanName,\n        role,\n        email: cleanEmail,\n        phone: cleanPhone,\n        designation: designation.trim(),\n        department: department.trim(),\n        qualification: qualification.trim(),\n        employmentType,\n        category,\n        joiningDate,\n        address: address.trim(),\n      };'
  ).replace(
    '      const payload = {\r\n        loginId: cleanId,\r\n        fullName: cleanName,\r\n        role,\r\n        email: cleanEmail,\r\n        phone: cleanPhone,\r\n      };',
    '      const payload = {\r\n        loginId: cleanId,\r\n        fullName: cleanName,\r\n        role,\r\n        email: cleanEmail,\r\n        phone: cleanPhone,\r\n        designation: designation.trim(),\r\n        department: department.trim(),\r\n        qualification: qualification.trim(),\r\n        employmentType,\r\n        category,\r\n        joiningDate,\r\n        address: address.trim(),\r\n      };'
  );
  if (next !== orig) {
    writeChecked(addStaffPath, next, false, "frontend/src/components/admin/AddStaffModal.jsx (sends staff HR fields to DB)");
  } else {
    console.log("[SKIP] AddStaffModal.jsx already sends staff HR fields.");
  }
}

// 10. Update EnrollStudentForm.jsx to send all registration fields directly to DB
const enrollPath = path.join(frontend, "src", "components", "EnrollStudentForm.jsx");
if (fs.existsSync(enrollPath)) {
  const orig = readUtf8(enrollPath);
  const replacement = [
    "        studentProfile: {",
    "          enrollmentNo: effectiveEnrollmentNo,",
    "          studentCode: form.studentId,",
    "          branch: form.branch,",
    "          batchYear: batchYearNum,",
    "          currentSemester: Number(form.currentSemester),",
    "          guardianName: effectiveParentName || form.fatherName.trim(),",
    "          guardianPhone: effectiveParentPhone || form.guardianPhone.trim(),",
    "          address: form.permanentAddress.trim(),",
    "          fatherName: form.fatherName.trim(),",
    "          yearLabel: form.year,",
    "          yearSem: form.year + \" / Sem \" + form.currentSemester,",
    "          category: form.category,",
    "          permanentAddress: form.permanentAddress.trim(),",
    "          permanentPin: form.permanentPin.trim(),",
    "          communicationAddress: finalCommAddress,",
    "          communicationPin: commPin,",
    "          residenceType: form.residenceType,",
    "          course: form.course,",
    "          batch: form.batch,",
    "          promotionSem: form.promotionSem,",
    "          registrationDate: form.registrationDate,",
    "          parentLoginId: form.enrollParent ? form.parentLoginId.trim() : \"\",",
    "        },",
  ].join("\n");
  const next = orig.replace(
    /[ \t]*studentProfile:\s*\{[\s\S]*?address:\s*form\.permanentAddress\.trim\(\),\s*\},/,
    replacement
  );
  if (next !== orig) {
    writeChecked(enrollPath, next, false, "frontend/src/components/EnrollStudentForm.jsx (sends full registration meta to DB)");
  } else {
    console.log("[SKIP] EnrollStudentForm.jsx already updated or pattern differed.");
  }
}

// 11. Create FeedbackProvider.jsx (Toast + In-App Confirm Modal) & wire in App.jsx
const fbPath = path.join(frontend, "src", "components", "FeedbackProvider.jsx");
const fbCode = [
  'import { createContext, useContext, useState, useCallback, useRef } from "react";',
  '',
  'const FeedbackContext = createContext(null);',
  '',
  'const TOAST_STYLES = {',
  '  success: { bg: "rgba(22, 163, 74, 0.95)", fg: "#ffffff" },',
  '  error: { bg: "rgba(220, 38, 38, 0.95)", fg: "#ffffff" },',
  '  warning: { bg: "rgba(217, 119, 6, 0.95)", fg: "#ffffff" },',
  '  info: { bg: "rgba(37, 99, 235, 0.95)", fg: "#ffffff" },',
  '};',
  '',
  'export function FeedbackProvider({ children }) {',
  '  const [toasts, setToasts] = useState([]);',
  '  const [confirmState, setConfirmState] = useState(null);',
  '  const resolverRef = useRef(null);',
  '',
  '  const dismissToast = useCallback((id) => {',
  '    setToasts((prev) => prev.filter((t) => t.id !== id));',
  '  }, []);',
  '',
  '  const toast = useCallback((message, type = "info", durationMs = 3500) => {',
  '    const id = Date.now() + Math.random();',
  '    setToasts((prev) => [...prev.slice(-4), { id, message: String(message || ""), type }]);',
  '    if (durationMs > 0) {',
  '      setTimeout(() => dismissToast(id), durationMs);',
  '    }',
  '  }, [dismissToast]);',
  '',
  '  const confirmDialog = useCallback((options) => {',
  '    const normalized = typeof options === "string"',
  '      ? { title: "Please Confirm", message: options, confirmText: "Confirm", cancelText: "Cancel", danger: false }',
  '      : {',
  '          title: options?.title || "Please Confirm",',
  '          message: options?.message || "Are you sure?",',
  '          confirmText: options?.confirmText || "Confirm",',
  '          cancelText: options?.cancelText || "Cancel",',
  '          danger: Boolean(options?.danger),',
  '        };',
  '    return new Promise((resolve) => {',
  '      resolverRef.current = resolve;',
  '      setConfirmState(normalized);',
  '    });',
  '  }, []);',
  '',
  '  function handleConfirmResolve(answer) {',
  '    const fn = resolverRef.current;',
  '    resolverRef.current = null;',
  '    setConfirmState(null);',
  '    fn?.(answer);',
  '  }',
  '',
  '  return (',
  '    <FeedbackContext.Provider value={{ toast, confirmDialog }}>',
  '      {children}',
  '',
  '      {/* Non-blocking Toast Stack */}',
  '      <div',
  '        aria-live="polite"',
  '        style={{',
  '          position: "fixed",',
  '          right: "16px",',
  '          bottom: "16px",',
  '          zIndex: 9999,',
  '          display: "flex",',
  '          flexDirection: "column",',
  '          gap: "8px",',
  '          maxWidth: "360px",',
  '        }}',
  '      >',
  '        {toasts.map((t) => {',
  '          const st = TOAST_STYLES[t.type] || TOAST_STYLES.info;',
  '          return (',
  '            <div',
  '              key={t.id}',
  '              role="status"',
  '              style={{',
  '                background: st.bg,',
  '                color: st.fg,',
  '                padding: "10px 14px",',
  '                borderRadius: "10px",',
  '                fontSize: "13px",',
  '                fontWeight: 500,',
  '                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.2)",',
  '                display: "flex",',
  '                alignItems: "center",',
  '                justifyContent: "space-between",',
  '                gap: "12px",',
  '              }}',
  '            >',
  '              <span>{t.message}</span>',
  '              <button',
  '                type="button"',
  '                onClick={() => dismissToast(t.id)}',
  '                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", fontWeight: 700 }}',
  '                aria-label="Dismiss notification"',
  '              >',
  '                x',
  '              </button>',
  '            </div>',
  '          );',
  '        })}',
  '      </div>',
  '',
  '      {/* In-App Confirmation Modal */}',
  '      {confirmState && (',
  '        <div className="erp-modal-backdrop" onClick={() => handleConfirmResolve(false)} role="dialog" aria-modal="true">',
  '          <div className="erp-modal" style={{ maxWidth: "420px", width: "100%" }} onClick={(e) => e.stopPropagation()}>',
  '            <div className="erp-modal-header">',
  '              <h3 className="erp-modal-title">{confirmState.title}</h3>',
  '              <button type="button" onClick={() => handleConfirmResolve(false)} className="erp-modal-close">x</button>',
  '            </div>',
  '            <div className="erp-modal-body">',
  '              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{confirmState.message}</p>',
  '            </div>',
  '            <div className="erp-modal-footer">',
  '              <button type="button" onClick={() => handleConfirmResolve(false)} className="erp-btn erp-btn-secondary erp-btn-sm">',
  '                {confirmState.cancelText}',
  '              </button>',
  '              <button',
  '                type="button"',
  '                onClick={() => handleConfirmResolve(true)}',
  '                className="erp-btn erp-btn-sm"',
  '                style={{',
  '                  background: confirmState.danger ? "#dc2626" : "var(--brand-primary, #2563eb)",',
  '                  color: "#ffffff",',
  '                }}',
  '              >',
  '                {confirmState.confirmText}',
  '              </button>',
  '            </div>',
  '          </div>',
  '        </div>',
  '      )}',
  '    </FeedbackContext.Provider>',
  '  );',
  '}',
  '',
  'export function useFeedback() {',
  '  const ctx = useContext(FeedbackContext);',
  '  if (!ctx) {',
  '    return {',
  '      toast: (msg) => console.log("[toast]", msg),',
  '      confirmDialog: (opts) => Promise.resolve(window.confirm(typeof opts === "string" ? opts : opts?.message || "Confirm?")),',
  '    };',
  '  }',
  '  return ctx;',
  '}',
  '',
].join("\n");
writeChecked(fbPath, fbCode, false, "frontend/src/components/FeedbackProvider.jsx (Toasts + Confirm Modal)");

const appPath = path.join(frontend, "src", "App.jsx");
if (fs.existsSync(appPath)) {
  let orig = readUtf8(appPath);
  if (!orig.includes("FeedbackProvider")) {
    let next = orig
      .replace(
        'import ErrorBoundary from "./components/ErrorBoundary";',
        'import ErrorBoundary from "./components/ErrorBoundary";\nimport { FeedbackProvider } from "./components/FeedbackProvider";'
      )
      .replace(
        "<ThemeProvider>\n      <ErrorBoundary scope=\"app\">\n        <AuthProvider>",
        "<ThemeProvider>\n      <ErrorBoundary scope=\"app\">\n        <FeedbackProvider>\n          <AuthProvider>"
      )
      .replace(
        "<ThemeProvider>\r\n      <ErrorBoundary scope=\"app\">\r\n        <AuthProvider>",
        "<ThemeProvider>\r\n      <ErrorBoundary scope=\"app\">\r\n        <FeedbackProvider>\r\n          <AuthProvider>"
      )
      .replace(
        "        </AuthProvider>\n      </ErrorBoundary>\n    </ThemeProvider>",
        "          </AuthProvider>\n        </FeedbackProvider>\n      </ErrorBoundary>\n    </ThemeProvider>"
      )
      .replace(
        "        </AuthProvider>\r\n      </ErrorBoundary>\r\n    </ThemeProvider>",
        "          </AuthProvider>\r\n        </FeedbackProvider>\r\n      </ErrorBoundary>\r\n    </ThemeProvider>"
      );
    if (next !== orig && next.includes("<FeedbackProvider>")) {
      writeChecked(appPath, next, false, "frontend/src/App.jsx (wrapped app in FeedbackProvider)");
    } else {
      console.log("[SKIP] App.jsx FeedbackProvider wrapper pattern differed.");
    }
  }
}

// 12. Align Library.jsx hardcoded light colors with CSS theme variables
const libPath = path.join(frontend, "src", "pages", "Library.jsx");
if (fs.existsSync(libPath)) {
  const orig = readUtf8(libPath);
  const next = orig
    .replace(/var\(--card-bg, #ffffff\)/g, "var(--card-bg, var(--glass-surface-bg, #1e293b))")
    .replace(/backgroundColor: "#2563eb"/g, 'backgroundColor: "var(--brand-primary, #2563eb)"')
    .replace(/borderColor: open \? "#2563eb"/g, 'borderColor: open ? "var(--brand-primary, #2563eb)"')
    .replace(/hover:bg-blue-50\/70/g, "hover:bg-slate-500/10")
    .replace(/hover:bg-slate-50\/70/g, "hover:bg-slate-500/10")
    .replace(/borderBottom: isActive \? "2px solid #2563eb"/g, 'borderBottom: isActive ? "2px solid var(--brand-primary, #2563eb)"')
    .replace(/color: isActive \? "#2563eb"/g, 'color: isActive ? "var(--brand-primary, #2563eb)"');
  if (next !== orig) {
    writeChecked(libPath, next, false, "frontend/src/pages/Library.jsx (theme-variable alignment for dark mode)");
  }
}

// 13. Add safe zero-dependency daily backup script: backend/scripts/backupErp.js
const backupScriptPath = path.join(backend, "scripts", "backupErp.js");
const backupScriptCode = [
  'const fs = require("fs");',
  'const path = require("path");',
  'const { sequelize } = require("../src/models");',
  '',
  'const backendDir = path.resolve(__dirname, "..");',
  'const rootDir = path.resolve(backendDir, "..");',
  'const backupRoot = path.join(rootDir, "backups");',
  'const uploadsDir = path.join(backendDir, "uploads");',
  'const RETENTION_DAYS = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS || 14));',
  '',
  'function copyDirRecursive(src, dest) {',
  '  if (!fs.existsSync(src)) return 0;',
  '  fs.mkdirSync(dest, { recursive: true });',
  '  let count = 0;',
  '  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {',
  '    const from = path.join(src, ent.name);',
  '    const to = path.join(dest, ent.name);',
  '    if (ent.isDirectory()) count += copyDirRecursive(from, to);',
  '    else { fs.copyFileSync(from, to); count += 1; }',
  '  }',
  '  return count;',
  '}',
  '',
  'function pruneOldBackups() {',
  '  if (!fs.existsSync(backupRoot)) return;',
  '  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;',
  '  for (const ent of fs.readdirSync(backupRoot, { withFileTypes: true })) {',
  '    if (!ent.isDirectory() || !ent.name.startsWith("asm-erp-")) continue;',
  '    const full = path.join(backupRoot, ent.name);',
  '    const stat = fs.statSync(full);',
  '    if (stat.mtimeMs < cutoff) {',
  '      fs.rmSync(full, { recursive: true, force: true });',
  '      console.log("[BACKUP] Pruned expired backup:", ent.name);',
  '    }',
  '  }',
  '}',
  '',
  '(async () => {',
  '  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);',
  '  const targetDir = path.join(backupRoot, "asm-erp-" + stamp);',
  '  fs.mkdirSync(targetDir, { recursive: true });',
  '',
  '  await sequelize.authenticate();',
  '  if (sequelize.getDialect() === "sqlite") {',
  '    const dbDest = path.join(targetDir, "asm_erp.sqlite").replace(/\\\\/g, "/").replace(/\'/g, "\'\'");',
  '    await sequelize.query("VACUUM INTO \'" + dbDest + "\'");',
  '    console.log("[BACKUP] SQLite snapshot created cleanly via VACUUM INTO.");',
  '  } else {',
  '    console.log("[BACKUP] Non-SQLite dialect detected (" + sequelize.getDialect() + "). Use pg_dump for DB backups.");',
  '  }',
  '',
  '  const filesCopied = copyDirRecursive(uploadsDir, path.join(targetDir, "uploads"));',
  '  console.log("[BACKUP] Uploads copied:", filesCopied, "file(s).");',
  '  pruneOldBackups();',
  '  console.log("[BACKUP] Done ->", targetDir);',
  '  await sequelize.close();',
  '})().catch(async (err) => {',
  '  console.error("[BACKUP] Failed:", err);',
  '  try { await sequelize.close(); } catch {}',
  '  process.exit(1);',
  '});',
  '',
].join("\n");
writeChecked(backupScriptPath, backupScriptCode, true, "backend/scripts/backupErp.js (WAL-safe SQLite + uploads backup)");

// 14. Read-only inspect bundle for Phase 3 (NO .env or secrets)
const out = [];
function addSection(title, body) {
  const s = "\n=== " + title + " ===\n" + body;
  out.push(s);
  console.log(s);
}

// Check sharp availability
let sharpStatus = "NOT installed";
try {
  const sp = require(path.join(backend, "node_modules", "sharp", "package.json"));
  sharpStatus = "INSTALLED v" + sp.version;
} catch {}
addSection("sharp (thumbnail lib)", sharpStatus);

// Inspect uploads subfolders (counts & MB only, no personal filenames)
const upRoot = path.join(backend, "uploads");
if (fs.existsSync(upRoot)) {
  const summary = [];
  for (const ent of fs.readdirSync(upRoot, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const d = path.join(upRoot, ent.name);
    let count = 0;
    let bytes = 0;
    for (const f of fs.readdirSync(d)) {
      const st = fs.statSync(path.join(d, f));
      if (st.isFile()) { count += 1; bytes += st.size; }
    }
    summary.push("  " + ent.name + ": " + count + " file(s), " + (bytes / (1024 * 1024)).toFixed(2) + " MB");
  }
  addSection("backend/uploads summary", summary.join("\n") || "  (empty)");
}

// Check authController.js CSRF issuance on login & refresh
const authCtrlPath = path.join(backend, "src", "controllers", "authController.js");
if (fs.existsSync(authCtrlPath)) {
  const lines = readUtf8(authCtrlPath).split(/\r?\n/);
  const hits = [];
  lines.forEach((l, i) => {
    if (/csrf|issueCsrfToken|res\.cookie\(|async function (login|refresh|logout|verifyOtpLogin)/i.test(l)) {
      hits.push(String(i + 1).padStart(4, " ") + ": " + l);
    }
  });
  addSection("authController.js CSRF & cookie lines", hits.join("\n"));
}

// Inspect validators.js, Fees.jsx tail, adminController listUsers/updateUser, studentRoutes.js
const inspectTargets = [
  { rel: "backend/src/middleware/validators.js", start: 1, end: 180 },
  { rel: "backend/src/controllers/adminController.js", start: 125, end: 250 },
  { rel: "frontend/src/pages/Fees.jsx", start: 135, end: 210 },
  { rel: "backend/src/routes/studentRoutes.js", start: 1, end: 120 },
  { rel: "backend/src/routes/authRoutes.js", start: 1, end: 60 },
];
for (const t of inspectTargets) {
  const fp = path.join(root, t.rel);
  if (fs.existsSync(fp)) {
    const lines = readUtf8(fp).split(/\r?\n/);
    const slice = lines.slice(t.start - 1, t.end).map((l, idx) => String(t.start + idx).padStart(4, " ") + ": " + l);
    addSection(t.rel + " (lines " + t.start + "-" + Math.min(t.end, lines.length) + " of " + lines.length + ")", slice.join("\n"));
  } else {
    addSection(t.rel, "[MISSING]");
  }
}

const outFile = path.join(process.env.USERPROFILE || root, "Desktop", "asm_phase3_inspect.txt");
fs.writeFileSync(outFile, out.join("\n"), "utf8");
console.log("\nBackups saved to: " + backupDir);
console.log("Saved Phase 3 inspect file: " + outFile + " (NO .env or secrets)");