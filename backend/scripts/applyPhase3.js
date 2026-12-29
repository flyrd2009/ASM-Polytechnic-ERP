const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "_backups", "phase3-" + stamp);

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

function resolvePkgVersion(pkgName) {
  try {
    const resolved = require.resolve(pkgName, { paths: [backend] });
    let dir = path.dirname(resolved);
    for (let i = 0; i < 6; i += 1) {
      const candidate = path.join(dir, "package.json");
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(readUtf8(candidate));
        if (parsed.name === pkgName && parsed.version) return parsed.version;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  } catch {
    // not installed
  }
  return null;
}

// 1. Register sqlite3 & sharp in backend/package.json
const pkgPath = path.join(backend, "package.json");
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(readUtf8(pkgPath));
  pkg.dependencies = pkg.dependencies || {};
  pkg.scripts = pkg.scripts || {};
  let changed = false;

  for (const dep of ["sqlite3", "sharp"]) {
    const ver = resolvePkgVersion(dep);
    if (ver && !pkg.dependencies[dep]) {
      pkg.dependencies[dep] = "^" + ver;
      console.log("[PKG] Added " + dep + ": ^" + ver);
      changed = true;
    } else if (!ver && !pkg.dependencies[dep]) {
      console.log("[INFO] " + dep + " not resolved inside backend/node_modules (skipped).");
    }
  }
  if (!pkg.scripts.backup) { pkg.scripts.backup = "node scripts/backupErp.js"; changed = true; }
  if (!pkg.scripts.smoke) { pkg.scripts.smoke = "node scripts/smokeTest.js"; changed = true; }

  if (changed) {
    writeChecked(pkgPath, JSON.stringify(pkg, null, 2) + "\n", false, "backend/package.json updated");
  } else {
    console.log("[SKIP] backend/package.json already up to date.");
  }
}

// 2. Fix validators.fee to accept both legacy { feeType, amount, dueDate } and Fees.jsx { amountPaid, paymentMode, receiptNo }
const valPath = path.join(backend, "src", "middleware", "validators.js");
if (fs.existsSync(valPath)) {
  const orig = readUtf8(valPath);
  const newFeeValidator = [
    "  fee: [",
    '    body("studentId").isUUID().withMessage("Valid Student ID is required"),',
    '    body("feeType").optional().trim().isLength({ max: 120 }).withMessage("Fee type is too long"),',
    '    body("paymentMode").optional().trim().isLength({ max: 120 }).withMessage("Payment mode is too long"),',
    '    body("amount").optional().isFloat({ min: 0.01 }).withMessage("Amount must be greater than 0"),',
    '    body("amountPaid").optional().isFloat({ min: 0.01 }).withMessage("Amount paid must be greater than 0"),',
    '    body().custom((val) => {',
    '      const raw = val && val.amount !== undefined ? val.amount : val && val.amountPaid;',
    '      const num = Number(raw);',
    '      if (!Number.isFinite(num) || num <= 0) throw new Error("Amount must be greater than 0");',
    '      return true;',
    '    }),',
    '    body("dueDate").optional({ checkFalsy: true }).isDate().withMessage("Valid due date is required"),',
    '    body("status").optional().isIn(["pending", "paid", "partial"]).withMessage("Invalid fee status"),',
    '    body("receiptNo").optional().trim().isLength({ max: 80 }),',
    '    body("remarks").optional().trim().isLength({ max: 300 }),',
    "  ],",
  ].join("\n");

  const next = orig.replace(/  fee:\s*\[[\s\S]*?\n  \],/, newFeeValidator);
  if (next !== orig) {
    writeChecked(valPath, next, true, "backend/src/middleware/validators.js (dual fee payload validation, no entity escaping)");
  } else {
    console.log("[SKIP] validators.js fee block already updated or pattern differed.");
  }
}

// 3. Allow accounts role read-only access on GET /api/students & GET /api/students/:studentId
const stRoutePath = path.join(backend, "src", "routes", "studentRoutes.js");
if (fs.existsSync(stRoutePath)) {
  const orig = readUtf8(stRoutePath);
  const next = orig
    .replace(
      'router.get("/", requireRole("admin", "faculty"), studentController.listStudents);',
      'router.get("/", requireRole("admin", "faculty", "accounts"), studentController.listStudents);'
    )
    .replace(
      'router.get("/:studentId", requireRole("admin", "faculty"), studentController.getStudent);',
      'router.get("/:studentId", requireRole("admin", "faculty", "accounts"), studentController.getStudent);'
    );
  if (next !== orig) {
    writeChecked(stRoutePath, next, true, "backend/src/routes/studentRoutes.js (accounts read-only access added)");
  } else {
    console.log("[SKIP] studentRoutes.js already allows accounts.");
  }
}

// 4. Persist & return staff HR columns in adminController.js updateUser (and listUsers if attributes array exists)
const adminCtrlPath = path.join(backend, "src", "controllers", "adminController.js");
if (fs.existsSync(adminCtrlPath)) {
  const orig = readUtf8(adminCtrlPath);
  let next = orig;
  if (!next.includes("if (designation !== undefined)")) {
    next = next.replace(
      "const { loginId, email, fullName, phone } = req.body;",
      "const { loginId, email, fullName, phone, designation, department, qualification, employmentType, category, joiningDate, address } = req.body;"
    );
    next = next.replace(
      "if (phone !== undefined) user.phone = phone || null;\n  await user.save();",
      [
        "if (phone !== undefined) user.phone = phone || null;",
        "  if (designation !== undefined) user.designation = String(designation || '').trim() || null;",
        "  if (department !== undefined) user.department = String(department || '').trim() || null;",
        "  if (qualification !== undefined) user.qualification = String(qualification || '').trim() || null;",
        "  if (employmentType !== undefined) user.employmentType = String(employmentType || '').trim() || null;",
        "  if (category !== undefined) user.category = String(category || '').trim() || null;",
        "  if (joiningDate !== undefined) user.joiningDate = String(joiningDate || '').trim() || null;",
        "  if (address !== undefined) user.address = String(address || '').trim() || null;",
        "  await user.save();",
      ].join("\n")
    );
    next = next.replace(
      "if (phone !== undefined) user.phone = phone || null;\r\n  await user.save();",
      [
        "if (phone !== undefined) user.phone = phone || null;",
        "  if (designation !== undefined) user.designation = String(designation || '').trim() || null;",
        "  if (department !== undefined) user.department = String(department || '').trim() || null;",
        "  if (qualification !== undefined) user.qualification = String(qualification || '').trim() || null;",
        "  if (employmentType !== undefined) user.employmentType = String(employmentType || '').trim() || null;",
        "  if (category !== undefined) user.category = String(category || '').trim() || null;",
        "  if (joiningDate !== undefined) user.joiningDate = String(joiningDate || '').trim() || null;",
        "  if (address !== undefined) user.address = String(address || '').trim() || null;",
        "  await user.save();",
      ].join("\n")
    );
    next = next.replace(
      "user: { id: user.id, loginId: user.loginId, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role },",
      "user: { id: user.id, loginId: user.loginId, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role, designation: user.designation, department: user.department, qualification: user.qualification, employmentType: user.employmentType, category: user.category, joiningDate: user.joiningDate, address: user.address },"
    );
  }
  if (next !== orig) {
    writeChecked(adminCtrlPath, next, true, "backend/src/controllers/adminController.js (updateUser saves & returns staff HR fields)");
  } else {
    console.log("[SKIP] adminController.js updateUser already updated.");
  }
}

// 5. Upgrade frontend/src/pages/Fees.jsx (fix student casing, status badges, feeType display, Mark Paid button, FeedbackProvider)
const feesUiPath = path.join(frontend, "src", "pages", "Fees.jsx");
if (fs.existsSync(feesUiPath)) {
  const feesOrig = readUtf8(feesUiPath);
  const newFeesCode = [
    'import { useState, useEffect, useCallback } from "react";',
    'import api from "../api/client";',
    'import { useAuth } from "../context/AuthContext";',
    'import { getErrorMessage } from "../utils/apiError";',
    'import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";',
    'import { useFeedback } from "../components/FeedbackProvider";',
    '',
    'const STATUS_BADGE = {',
    '  paid: "erp-badge-success",',
    '  partial: "erp-badge-info",',
    '  pending: "erp-badge-warning",',
    '};',
    '',
    'export default function Fees() {',
    '  const { user } = useAuth();',
    '  const { toast, confirmDialog } = useFeedback();',
    '  const canWrite = ["admin", "accounts"].includes(String(user?.role || "").toLowerCase());',
    '',
    '  const [fees, setFees] = useState([]);',
    '  const [students, setStudents] = useState([]);',
    '  const [loading, setLoading] = useState(true);',
    '  const [search, setSearch] = useState("");',
    '  const [statusFilter, setStatusFilter] = useState("ALL");',
    '',
    '  const [studentId, setStudentId] = useState("");',
    '  const [amountPaid, setAmountPaid] = useState("");',
    '  const [paymentMode, setPaymentMode] = useState("UPI / Online");',
    '  const [receiptNo, setReceiptNo] = useState("");',
    '  const [remarks, setRemarks] = useState("");',
    '  const [status, setStatus] = useState("paid");',
    '  const [submitting, setSubmitting] = useState(false);',
    '  const [error, setError] = useState("");',
    '',
    '  const loadFees = useCallback(async () => {',
    '    setLoading(true);',
    '    try {',
    '      const params = {};',
    '      if (canWrite && search.trim()) params.search = search.trim();',
    '      if (canWrite && statusFilter !== "ALL") params.status = statusFilter;',
    '      const [feeRes, stRes] = await Promise.all([',
    '        api.get(canWrite ? "/fees" : "/fees/my", canWrite ? { params } : undefined),',
    '        canWrite ? api.get("/students").catch(() => ({ data: { students: [] } })) : Promise.resolve({ data: { students: [] } }),',
    '      ]);',
    '      setFees(feeRes.data?.fees || feeRes.data?.records || []);',
    '      setStudents(stRes.data?.students || []);',
    '      setError("");',
    '    } catch (err) {',
    '      setError(getErrorMessage(err, "Could not load fee records."));',
    '    } finally {',
    '      setLoading(false);',
    '    }',
    '  }, [canWrite, search, statusFilter]);',
    '',
    '  useEffect(() => {',
    '    const timer = setTimeout(loadFees, search ? 250 : 0);',
    '    return () => clearTimeout(timer);',
    '  }, [loadFees, search]);',
    '',
    '  useRealtimeSync(["FeeRecord", "Student"], loadFees);',
    '',
    '  async function handleRecord(e) {',
    '    e.preventDefault();',
    '    if (!studentId || !amountPaid) {',
    '      setError("Student and amount are required.");',
    '      return;',
    '    }',
    '    setSubmitting(true);',
    '    setError("");',
    '    try {',
    '      const feeLabel = remarks.trim() ? `${remarks.trim()} (${paymentMode})` : paymentMode;',
    '      await api.post("/fees", {',
    '        studentId,',
    '        feeType: feeLabel,',
    '        amount: Number(amountPaid),',
    '        amountPaid: Number(amountPaid),',
    '        paymentMode,',
    '        receiptNo: receiptNo.trim() || undefined,',
    '        remarks: remarks.trim() || undefined,',
    '        status,',
    '      });',
    '      setAmountPaid("");',
    '      setReceiptNo("");',
    '      setRemarks("");',
    '      toast(status === "paid" ? "Fee receipt recorded." : "Pending fee entry created.", "success");',
    '      notifyLocalTabs("FeeRecord");',
    '      loadFees();',
    '    } catch (err) {',
    '      const msg = getErrorMessage(err, "Could not save fee receipt.");',
    '      setError(msg);',
    '      toast(msg, "error");',
    '    } finally {',
    '      setSubmitting(false);',
    '    }',
    '  }',
    '',
    '  async function handleMarkPaid(feeRow) {',
    '    const name = feeRow.student?.User?.fullName || feeRow.student?.enrollmentNo || "this student";',
    '    const ok = await confirmDialog({',
    '      title: "Confirm Payment",',
    '      message: `Mark \u20B9${Number(feeRow.amount || 0).toLocaleString("en-IN")} fee for ${name} as PAID?`,',
    '      confirmText: "Mark Paid",',
    '    });',
    '    if (!ok) return;',
    '    try {',
    '      await api.patch(`/fees/${feeRow.id}/pay`, {});',
    '      toast("Fee marked as paid.", "success");',
    '      notifyLocalTabs("FeeRecord");',
    '      loadFees();',
    '    } catch (err) {',
    '      toast(getErrorMessage(err, "Could not update payment status."), "error");',
    '    }',
    '  }',
    '',
    '  return (',
    '    <div className="max-w-6xl mx-auto p-6 space-y-6">',
    '      <div>',
    '        <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>',
    '          {canWrite ? "Accounts & Fee Collection Ledger" : "Student Fee Receipts & Status"}',
    '        </h1>',
    '        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>',
    '          {canWrite',
    '            ? "Record fee receipts, track pending dues, and verify payment status in real time"',
    '            : "Live fee payment history (Read-Only)"}',
    '        </p>',
    '      </div>',
    '',
    '      {error && (',
    '        <div className="erp-alert erp-alert-danger" role="alert">',
    '          <span>!</span>',
    '          <div>{error}</div>',
    '        </div>',
    '      )}',
    '',
    '      {canWrite && (',
    '        <form onSubmit={handleRecord} className="erp-card p-5 space-y-4">',
    '          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>',
    '            + Record Fee Entry / Payment',
    '          </h2>',
    '          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">',
    '            <div className="md:col-span-2">',
    '              <label className="erp-label">Student *</label>',
    '              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="glass-input" required>',
    '                <option value="">-- Select Student --</option>',
    '                {students.map((s) => (',
    '                  <option key={s.id} value={s.id}>',
    '                    {s.User?.fullName || s.fullName} ({s.enrollmentNo || s.studentCode || s.studentId} - Sem {s.currentSemester})',
    '                  </option>',
    '                ))}',
    '              </select>',
    '            </div>',
    '            <div>',
    '              <label className="erp-label">Amount (\u20B9) *</label>',
    '              <input',
    '                type="number"',
    '                min={1}',
    '                step="0.01"',
    '                value={amountPaid}',
    '                onChange={(e) => setAmountPaid(e.target.value)}',
    '                className="glass-input"',
    '                required',
    '              />',
    '            </div>',
    '            <div>',
    '              <label className="erp-label">Payment Mode</label>',
    '              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="glass-input">',
    '                <option value="UPI / Online">UPI / Online</option>',
    '                <option value="Cash">Cash</option>',
    '                <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>',
    '                <option value="DD / Cheque">DD / Cheque</option>',
    '              </select>',
    '            </div>',
    '          </div>',
    '          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">',
    '            <div>',
    '              <label className="erp-label">Receipt / Txn No.</label>',
    '              <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} placeholder="Auto if empty" className="glass-input font-mono" />',
    '            </div>',
    '            <div>',
    '              <label className="erp-label">Fee Head / Remarks</label>',
    '              <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Tuition / Exam Fee" className="glass-input" />',
    '            </div>',
    '            <div>',
    '              <label className="erp-label">Status</label>',
    '              <select value={status} onChange={(e) => setStatus(e.target.value)} className="glass-input">',
    '                <option value="paid">Paid</option>',
    '                <option value="pending">Pending Due</option>',
    '                <option value="partial">Partial</option>',
    '              </select>',
    '            </div>',
    '            <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary w-full">',
    '              {submitting ? "Saving..." : "Save Fee Entry"}',
    '            </button>',
    '          </div>',
    '        </form>',
    '      )}',
    '',
    '      {canWrite && (',
    '        <div className="flex flex-wrap gap-2">',
    '          <input',
    '            type="search"',
    '            value={search}',
    '            onChange={(e) => setSearch(e.target.value)}',
    '            placeholder="Search student, enrollment, receipt, fee head..."',
    '            className="glass-input flex-1 min-w-[220px]"',
    '          />',
    '          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="glass-input w-auto">',
    '            <option value="ALL">All Statuses</option>',
    '            <option value="paid">Paid</option>',
    '            <option value="pending">Pending</option>',
    '            <option value="partial">Partial</option>',
    '          </select>',
    '        </div>',
    '      )}',
    '',
    '      <div className="erp-card">',
    '        <div className="erp-table-container">',
    '          <table className="erp-table">',
    '            <thead>',
    '              <tr>',
    '                <th>Receipt / Txn</th>',
    '                <th>Student</th>',
    '                <th>Amount (\u20B9)</th>',
    '                <th>Fee Head / Mode</th>',
    '                <th>Due / Paid Date</th>',
    '                <th>Status</th>',
    '                {canWrite && <th>Action</th>}',
    '              </tr>',
    '            </thead>',
    '            <tbody>',
    '              {loading ? (',
    '                <tr>',
    '                  <td colSpan={canWrite ? 7 : 6} className="erp-table-empty">Loading fee ledger...</td>',
    '                </tr>',
    '              ) : fees.length === 0 ? (',
    '                <tr>',
    '                  <td colSpan={canWrite ? 7 : 6} className="erp-table-empty">No fee records found.</td>',
    '                </tr>',
    '              ) : (',
    '                fees.map((f) => {',
    '                  const st = String(f.status || "pending").toLowerCase();',
    '                  const displayName = f.student?.User?.fullName || f.Student?.User?.fullName || f.studentName || f.student?.enrollmentNo || f.studentId;',
    '                  return (',
    '                    <tr key={f.id}>',
    '                      <td className="font-mono text-xs">{f.transactionId || f.receiptNo || f.id?.slice(0, 8)}</td>',
    '                      <td>',
    '                        <div className="font-medium text-sm" style={{ color: "var(--text-primary)" }}>{displayName}</div>',
    '                        {f.student?.enrollmentNo && (',
    '                          <div className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>{f.student.enrollmentNo}</div>',
    '                        )}',
    '                      </td>',
    '                      <td className="font-semibold">\u20B9{Number(f.amount || f.amountPaid || 0).toLocaleString("en-IN")}</td>',
    '                      <td className="text-xs">{f.feeType || f.paymentMode || "\u2014"}</td>',
    '                      <td className="font-mono text-xs whitespace-nowrap">{f.paymentDate || f.dueDate || "\u2014"}</td>',
    '                      <td>',
    '                        <span className={`erp-badge capitalize ${STATUS_BADGE[st] || "erp-badge-neutral"}`}>',
    '                          {st}',
    '                        </span>',
    '                      </td>',
    '                      {canWrite && (',
    '                        <td>',
    '                          {st !== "paid" ? (',
    '                            <button',
    '                              type="button"',
    '                              onClick={() => handleMarkPaid(f)}',
    '                              className="erp-btn erp-btn-primary erp-btn-sm"',
    '                            >',
    '                              Mark Paid',
    '                            </button>',
    '                          ) : (',
    '                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>Settled</span>',
    '                          )}',
    '                        </td>',
    '                      )}',
    '                    </tr>',
    '                  );',
    '                })',
    '              )}',
    '            </tbody>',
    '          </table>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  );',
    '}',
    '',
  ].join("\n");
  if (feesOrig !== newFeesCode) {
    writeChecked(feesUiPath, newFeesCode, false, "frontend/src/pages/Fees.jsx (student join fix, status filter, Mark Paid, Toasts/Confirm)");
  }
}

// 6. Check whether access tokens carry `sid` (session id) before enabling CSRF inside requireAuth
const tokenUtilPath = path.join(backend, "src", "utils", "token.js");
const authCtrlPath = path.join(backend, "src", "controllers", "authController.js");
const tokenSrc = fs.existsSync(tokenUtilPath) ? readUtf8(tokenUtilPath) : "";
const authCtrlSrc = fs.existsSync(authCtrlPath) ? readUtf8(authCtrlPath) : "";
const hasSidInToken = /\bsid\b/.test(tokenSrc) || /signAccessToken\([^)]*sid/.test(authCtrlSrc);
console.log("[CHECK] Access token includes sid:", hasSidInToken);

// 7. Upgrade backend/src/middleware/auth.js with requireSessionCookieOrAuth (+ optional live CSRF enforcement)
const authMwPath = path.join(backend, "src", "middleware", "auth.js");
const authMwCode = [
  'const { verifyAccessToken, verifyRefreshToken, hashToken } = require("../utils/token");',
  'const { csrfProtection } = require("./csrf");',
  '',
  'const ENFORCE_CSRF = ' + (hasSidInToken ? "true" : "false") + ';',
  '',
  'function requireAuth(req, res, next) {',
  '  const header = req.headers.authorization || "";',
  '  const token = header.startsWith("Bearer ") ? header.slice(7) : null;',
  '',
  '  if (!token) {',
  '    return res.status(401).json({ error: "Authentication required." });',
  '  }',
  '',
  '  try {',
  '    const payload = verifyAccessToken(token);',
  '    req.user = payload; // { sub, role, loginId, sid }',
  '    if (ENFORCE_CSRF && req.user && req.user.sid) {',
  '      return csrfProtection(req, res, next);',
  '    }',
  '    return next();',
  '  } catch (err) {',
  '    return res.status(401).json({ error: "Invalid or expired access token." });',
  '  }',
  '}',
  '',
  '// Used by EventSource (SSE) and direct browser file links (<a target="_blank"> / <img>)',
  '// where Authorization headers cannot be attached.',
  'async function requireSessionCookieOrAuth(req, res, next) {',
  '  const header = req.headers.authorization || "";',
  '  const bearer = header.startsWith("Bearer ") ? header.slice(7) : null;',
  '  if (bearer) {',
  '    try {',
  '      req.user = verifyAccessToken(bearer);',
  '      return next();',
  '    } catch {',
  '      // fall through to httpOnly refresh cookie if access token expired',
  '    }',
  '  }',
  '',
  '  const cookieToken = req.cookies && req.cookies.refreshToken;',
  '  if (!cookieToken) {',
  '    return res.status(401).json({ error: "Authentication required." });',
  '  }',
  '',
  '  try {',
  '    const payload = verifyRefreshToken(cookieToken);',
  '    const { Session, User } = require("../models");',
  '    const session = await Session.findOne({',
  '      where: { userId: payload.sub, refreshTokenHash: hashToken(cookieToken), isActive: true },',
  '      attributes: ["id", "userId"],',
  '    });',
  '    if (!session) {',
  '      return res.status(401).json({ error: "Session expired." });',
  '    }',
  '    const user = await User.findByPk(payload.sub, { attributes: ["id", "role", "status", "loginId"] });',
  '    if (!user || user.status !== "active") {',
  '      return res.status(401).json({ error: "Account inactive." });',
  '    }',
  '    req.user = { sub: user.id, role: user.role, loginId: user.loginId, sid: session.id };',
  '    return next();',
  '  } catch {',
  '    return res.status(401).json({ error: "Invalid or expired session." });',
  '  }',
  '}',
  '',
  'module.exports = { requireAuth, requireSessionCookieOrAuth };',
  '',
].join("\n");
writeChecked(authMwPath, authMwCode, true, "backend/src/middleware/auth.js (requireSessionCookieOrAuth + CSRF=" + hasSidInToken + ")");

// 8. Add one-time self-healing CSRF retry in frontend/src/api/client.js
const clientPath = path.join(frontend, "src", "api", "client.js");
if (fs.existsSync(clientPath)) {
  const orig = readUtf8(clientPath);
  if (!orig.includes("_csrfRetried")) {
    const csrfRetryBlock = [
      '    // Self-heal once if CSRF token cookie is stale or missing',
      '    if (',
      '      err.response?.status === 403 &&',
      '      String(err.response?.data?.error || "").toLowerCase().includes("csrf") &&',
      '      !original?._csrfRetried &&',
      '      !isPublicAuthCall',
      '    ) {',
      '      original._csrfRetried = true;',
      '      try {',
      '        await api.post("/csrf/refresh-csrf");',
      '        const fresh = readCsrfToken();',
      '        if (fresh) original.headers["X-CSRF-Token"] = fresh;',
      '        return api(original);',
      '      } catch {',
      '        return Promise.reject(err);',
      '      }',
      '    }',
      '',
      '    // Handle 401 with token refresh',
    ].join("\n");
    const next = orig.replace("    // Handle 401 with token refresh", csrfRetryBlock);
    if (next !== orig) {
      writeChecked(clientPath, next, false, "frontend/src/api/client.js (1-time CSRF auto-refresh retry)");
    }
  }
}

// 9. Upgrade backend/src/utils/realtime.js (role-scoped SSE + minimal payload)
const rtPath = path.join(backend, "src", "utils", "realtime.js");
const rtCode = [
  'const EventEmitter = require("events");',
  '',
  'const emitter = new EventEmitter();',
  'emitter.setMaxListeners(200);',
  '',
  '// Stores { res, role, userId }',
  'const clients = new Set();',
  '',
  'const TRACKED_MODELS = new Set([',
  '  "User",',
  '  "Student",',
  '  "Parent",',
  '  "StudentDocument",',
  '  "Homework",',
  '  "LeaveApplication",',
  '  "SecuritySetting",',
  '  "FeeRecord",',
  '  "AttendanceRecord",',
  '  "Announcement",',
  '  "CalendarEvent",',
  '  "GalleryPhoto",',
  '  "PerformanceRecord",',
  '  "ResultRecord",',
  '  "SyllabusItem",',
  '  "LibraryBook",',
  '  "LibraryIssue",',
  ']);',
  '',
  'const TOPIC_ROLES = {',
  '  securitysetting: new Set(["admin"]),',
  '  feerecord: new Set(["admin", "accounts", "student", "parent"]),',
  '  attendancerecord: new Set(["admin", "faculty", "student", "parent"]),',
  '  homework: new Set(["admin", "faculty", "student", "parent"]),',
  '  syllabusitem: new Set(["admin", "faculty", "student", "parent"]),',
  '  performancerecord: new Set(["admin", "faculty", "student", "parent"]),',
  '  resultrecord: new Set(["admin", "faculty", "student", "parent"]),',
  '  librarybook: new Set(["admin", "faculty", "student", "parent"]),',
  '  libraryissue: new Set(["admin", "faculty", "student", "parent"]),',
  '};',
  '',
  'function broadcastUpdate(topic, payload = {}) {',
  '  const topicKey = String(topic || "").toLowerCase();',
  '  const allowed = TOPIC_ROLES[topicKey] || null;',
  '  const safePayload = { action: payload?.action || "updated", id: payload?.id || null };',
  '  const message = JSON.stringify({',
  '    topic,',
  '    payload: safePayload,',
  '    timestamp: new Date().toISOString(),',
  '  });',
  '',
  '  for (const client of clients) {',
  '    if (allowed && client.role !== "admin" && !allowed.has(client.role)) continue;',
  '    try {',
  '      client.res.write("data: " + message + "\\n\\n");',
  '    } catch {',
  '      clients.delete(client);',
  '    }',
  '  }',
  '}',
  '',
  'function attachRealtimeHooks(sequelize) {',
  '  if (!sequelize || sequelize.__realtimeHooksAttached) return;',
  '  sequelize.__realtimeHooksAttached = true;',
  '',
  '  const emitForInstance = (action) => (instance) => {',
  '    const modelName = instance?.constructor?.name;',
  '    if (!modelName || !TRACKED_MODELS.has(modelName)) return;',
  '    broadcastUpdate(modelName, {',
  '      action,',
  '      id: instance.id || instance.role || null,',
  '    });',
  '  };',
  '',
  '  sequelize.addHook("afterCreate", emitForInstance("created"));',
  '  sequelize.addHook("afterUpdate", emitForInstance("updated"));',
  '  sequelize.addHook("afterDestroy", emitForInstance("deleted"));',
  '}',
  '',
  'function realtimeStreamHandler(req, res) {',
  '  res.setHeader("Content-Type", "text/event-stream");',
  '  res.setHeader("Cache-Control", "no-cache, no-transform");',
  '  res.setHeader("Connection", "keep-alive");',
  '  res.setHeader("X-Accel-Buffering", "no");',
  '  res.flushHeaders?.();',
  '',
  '  const client = {',
  '    res,',
  '    role: String(req.user?.role || "").toLowerCase(),',
  '    userId: req.user?.sub || null,',
  '  };',
  '  res.write("data: " + JSON.stringify({ topic: "connected", timestamp: new Date().toISOString() }) + "\\n\\n");',
  '  clients.add(client);',
  '',
  '  const heartbeat = setInterval(() => {',
  '    try {',
  '      res.write(": ping\\n\\n");',
  '    } catch {',
  '      clearInterval(heartbeat);',
  '      clients.delete(client);',
  '    }',
  '  }, 25000);',
  '',
  '  req.on("close", () => {',
  '    clearInterval(heartbeat);',
  '    clients.delete(client);',
  '  });',
  '}',
  '',
  'module.exports = { broadcastUpdate, attachRealtimeHooks, realtimeStreamHandler };',
  '',
].join("\n");
writeChecked(rtPath, rtCode, true, "backend/src/utils/realtime.js (role-scoped SSE + minimal payload)");

// 10. Create private upload guard middleware: backend/src/middleware/uploadAccess.js
const uploadAccessPath = path.join(backend, "src", "middleware", "uploadAccess.js");
const uploadAccessCode = [
  'const path = require("path");',
  'const { Op } = require("sequelize");',
  'const models = require("../models");',
  'const { requireSessionCookieOrAuth } = require("./auth");',
  'const { getParentChildren, enrollmentVariants } = require("../utils/erpHelpers");',
  '',
  'const PUBLIC_FOLDERS = new Set(["gallery", "photos"]);',
  'const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results"]);',
  'const DOWNLOAD_EXTS = new Set([".doc", ".docx", ".xls", ".xlsx"]);',
  '',
  'async function checkRecordOwnership(folder, fileUrl, user) {',
  '  const role = String(user?.role || "").toLowerCase();',
  '  if (role === "admin" || role === "faculty") return true;',
  '',
  '  const isResult = folder === "results";',
  '  const Model = isResult ? models.ResultRecord : models.PerformanceRecord;',
  '  if (!Model) return true;',
  '',
  '  const where = isResult ? { marksheetUrl: fileUrl } : { attachmentUrl: fileUrl };',
  '  const rec = await Model.findOne({ where });',
  '  if (!rec) return false;',
  '  if (isResult && rec.publishStatus !== "published") return false;',
  '',
  '  if (role === "student") {',
  '    const student = models.Student ? await models.Student.findOne({ where: { userId: user.sub } }) : null;',
  '    if (rec.studentUserId && String(rec.studentUserId) === String(user.sub)) return true;',
  '    if (student?.id && rec.studentId && String(rec.studentId) === String(student.id)) return true;',
  '    if (student?.enrollmentNo && rec.enrollmentNo) {',
  '      return enrollmentVariants(student.enrollmentNo).includes(String(rec.enrollmentNo).trim());',
  '    }',
  '    return false;',
  '  }',
  '',
  '  if (role === "parent") {',
  '    const children = await getParentChildren(models, user.sub);',
  '    for (const child of children) {',
  '      if (child.id && rec.studentId && String(rec.studentId) === String(child.id)) return true;',
  '      if (child.userId && rec.studentUserId && String(rec.studentUserId) === String(child.userId)) return true;',
  '      if (child.enrollmentNo && rec.enrollmentNo && enrollmentVariants(child.enrollmentNo).includes(String(rec.enrollmentNo).trim())) {',
  '        return true;',
  '      }',
  '    }',
  '    return false;',
  '  }',
  '',
  '  return false;',
  '}',
  '',
  'function uploadAccessGuard(req, res, next) {',
  '  let decodedPath = "";',
  '  try {',
  '    decodedPath = decodeURIComponent(req.path || "");',
  '  } catch {',
  '    return res.status(400).json({ error: "Invalid file path." });',
  '  }',
  '  if (decodedPath.includes("\\0") || decodedPath.includes("..")) {',
  '    return res.status(400).json({ error: "Invalid file path." });',
  '  }',
  '',
  '  const normalized = path.posix.normalize(decodedPath);',
  '  const parts = normalized.split("/").filter(Boolean);',
  '  const folder = String(parts[0] || "").toLowerCase();',
  '  const ext = path.extname(normalized).toLowerCase();',
  '',
  '  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");',
  '  res.setHeader("X-Content-Type-Options", "nosniff");',
  '  if (DOWNLOAD_EXTS.has(ext)) {',
  '    res.setHeader("Content-Disposition", "attachment");',
  '  }',
  '',
  '  if (PUBLIC_FOLDERS.has(folder)) {',
  '    res.setHeader("Cache-Control", "public, max-age=86400");',
  '    return next();',
  '  }',
  '',
  '  res.setHeader("Cache-Control", "private, no-store");',
  '  return requireSessionCookieOrAuth(req, res, async () => {',
  '    try {',
  '      const role = String(req.user?.role || "").toLowerCase();',
  '      if (role === "accounts" && ACCOUNTS_BLOCKED_FOLDERS.has(folder)) {',
  '        return res.status(403).json({ error: "Forbidden." });',
  '      }',
  '      if (folder === "results" || folder === "performance") {',
  '        const fileUrl = "/uploads" + normalized;',
  '        const allowed = await checkRecordOwnership(folder, fileUrl, req.user);',
  '        if (!allowed) {',
  '          return res.status(403).json({ error: "You do not have access to this file." });',
  '        }',
  '      }',
  '      return next();',
  '    } catch (err) {',
  '      return next(err);',
  '    }',
  '  });',
  '}',
  '',
  'module.exports = { uploadAccessGuard };',
  '',
].join("\n");
writeChecked(uploadAccessPath, uploadAccessCode, true, "backend/src/middleware/uploadAccess.js (auth + ownership guard for private uploads)");

// 11. Patch backend/src/server.js (/uploads guard, authenticated SSE stream, remove dead CSRF block)
const srvPath = path.join(backend, "src", "server.js");
if (fs.existsSync(srvPath)) {
  const orig = readUtf8(srvPath);
  let next = orig;
  if (!next.includes("uploadAccessGuard")) {
    next = next.replace(
      'const { initWhatsApp } = require("./utils/whatsapp");',
      'const { initWhatsApp } = require("./utils/whatsapp");\nconst { requireSessionCookieOrAuth } = require("./middleware/auth");\nconst { uploadAccessGuard } = require("./middleware/uploadAccess");'
    );
  }
  next = next.replace(
    /app\.use\(\s*"\/uploads",[\s\S]*?express\.static\(path\.join\(__dirname, "\.\.", "uploads"\), \{[^}]*\}\)\s*\);/,
    'app.use(\n  "/uploads",\n  uploadAccessGuard,\n  express.static(path.join(__dirname, "..", "uploads"), { index: false, dotfiles: "ignore", etag: true })\n);'
  );
  next = next.replace(
    'app.get("/api/realtime/stream", realtimeStreamHandler);',
    'app.get("/api/realtime/stream", requireSessionCookieOrAuth, realtimeStreamHandler);'
  );
  next = next.replace(
    /\/\/ CSRF protection for authenticated state-changing requests\s*app\.use\("\/api", \(req, res, next\) => \{\s*if \(req\.user\) \{\s*return require\("\.\/middleware\/csrf"\)\.csrfProtection\(req, res, next\);\s*\}\s*next\(\);\s*\}\);/,
    "// CSRF enforcement now runs directly inside requireAuth (after req.user is populated)."
  );
  if (next !== orig) {
    writeChecked(srvPath, next, true, "backend/src/server.js (protected /uploads, auth'd SSE, removed dead CSRF block)");
  } else {
    console.log("[SKIP] server.js already updated.");
  }
}

// 12. Upgrade backend/src/routes/galleryRoutes.js with sharp WebP thumbnails + ImageGallery.jsx
const galRoutePath = path.join(backend, "src", "routes", "galleryRoutes.js");
if (fs.existsSync(galRoutePath)) {
  const galCode = [
    'const express = require("express");',
    'const fs = require("fs");',
    'const path = require("path");',
    'const multer = require("multer");',
    'const router = express.Router();',
    '',
    'let sharp = null;',
    'try { sharp = require("sharp"); } catch { sharp = null; }',
    '',
    'const GalleryPhoto = require("../models/GalleryPhoto");',
    'const { User } = require("../models");',
    'const { requireAuth } = require("../middleware/auth");',
    'const { requireRole } = require("../middleware/rbac");',
    'const { broadcastUpdate } = require("../utils/realtime");',
    '',
    'const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "gallery");',
    'const thumbsDir = path.join(uploadDir, "thumbs");',
    'if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });',
    'if (!fs.existsSync(thumbsDir)) fs.mkdirSync(thumbsDir, { recursive: true });',
    '',
    'const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);',
    'const ALLOWED_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);',
    '',
    'const storage = multer.diskStorage({',
    '  destination: (req, file, cb) => cb(null, uploadDir),',
    '  filename: (req, file, cb) => {',
    '    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");',
    '    cb(null, Date.now() + "-" + Math.round(Math.random() * 1e6) + "-" + safeName);',
    '  },',
    '});',
    '',
    'const upload = multer({',
    '  storage,',
    '  limits: { fileSize: 10 * 1024 * 1024, files: 12 },',
    '  fileFilter: (req, file, cb) => {',
    '    const ext = path.extname(file.originalname || "").toLowerCase();',
    '    if (ALLOWED_EXT.has(ext) && ALLOWED_MIME.has(file.mimetype)) return cb(null, true);',
    '    const err = new Error("Only JPG, PNG, WebP, or GIF image files are allowed.");',
    '    err.status = 400;',
    '    return cb(err);',
    '  },',
    '});',
    '',
    'function getThumbName(filename) {',
    '  return path.parse(filename).name + ".webp";',
    '}',
    '',
    'async function generateThumbnail(filePath, filename) {',
    '  if (!sharp) return null;',
    '  const ext = path.extname(filename).toLowerCase();',
    '  if (ext === ".gif") return null;',
    '  const thumbName = getThumbName(filename);',
    '  const thumbPath = path.join(thumbsDir, thumbName);',
    '  try {',
    '    await sharp(filePath)',
    '      .rotate()',
    '      .resize({ width: 480, withoutEnlargement: true })',
    '      .webp({ quality: 78 })',
    '      .toFile(thumbPath);',
    '    return "/uploads/gallery/thumbs/" + thumbName;',
    '  } catch {',
    '    return null;',
    '  }',
    '}',
    '',
    'function enrichPhoto(record) {',
    '  const plain = typeof record.toJSON === "function" ? record.toJSON() : { ...record };',
    '  const base = plain.imageUrl ? path.basename(plain.imageUrl) : "";',
    '  const thumbName = base ? getThumbName(base) : "";',
    '  const thumbExists = thumbName && fs.existsSync(path.join(thumbsDir, thumbName));',
    '  return {',
    '    ...plain,',
    '    thumbUrl: thumbExists ? "/uploads/gallery/thumbs/" + thumbName : plain.imageUrl,',
    '  };',
    '}',
    '',
    'function cleanupFiles(files) {',
    '  for (const f of files || []) {',
    '    if (f?.path && fs.existsSync(f.path)) {',
    '      try { fs.unlinkSync(f.path); } catch {}',
    '    }',
    '    if (f?.filename) {',
    '      const tp = path.join(thumbsDir, getThumbName(f.filename));',
    '      if (fs.existsSync(tp)) { try { fs.unlinkSync(tp); } catch {} }',
    '    }',
    '  }',
    '}',
    '',
    'function handleGalleryUpload(req, res, next) {',
    '  upload.array("photos", 12)(req, res, (err) => {',
    '    if (!err) return next();',
    '    let message = err.message || "Invalid image upload.";',
    '    if (err.code === "LIMIT_FILE_SIZE") message = "Each photo must be 10 MB or smaller.";',
    '    else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") message = "You can upload up to 12 photos at a time.";',
    '    return res.status(400).json({ error: message });',
    '  });',
    '}',
    '',
    'function isValidDateStr(val) {',
    '  return /^\\d{4}-\\d{2}-\\d{2}$/.test(String(val || "").trim());',
    '}',
    '',
    'router.use(requireAuth);',
    '',
    'router.get("/", async (req, res) => {',
    '  const { category, album } = req.query;',
    '  const where = {};',
    '  if (category && category !== "ALL") where.category = String(category).trim();',
    '  if (album && album !== "ALL") where.albumName = String(album).trim();',
    '  const photos = await GalleryPhoto.findAll({ where, order: [["createdAt", "DESC"]] });',
    '  return res.status(200).json({ photos: photos.map(enrichPhoto) });',
    '});',
    '',
    'router.post("/", requireRole("admin"), handleGalleryUpload, async (req, res) => {',
    '  const uploadedFiles = Array.isArray(req.files) ? req.files : [];',
    '  const title = String(req.body?.title || "").trim();',
    '  const category = String(req.body?.category || "Campus").trim();',
    '  const albumName = String(req.body?.albumName || "").trim();',
    '  const eventDateRaw = String(req.body?.eventDate || "").trim();',
    '  const description = String(req.body?.description || "").trim();',
    '',
    '  if (uploadedFiles.length === 0) return res.status(400).json({ error: "Please select at least one image to upload." });',
    '  if (!title) { cleanupFiles(uploadedFiles); return res.status(400).json({ error: "Photo title or caption is required." }); }',
    '  let eventDate = null;',
    '  if (eventDateRaw) {',
    '    if (!isValidDateStr(eventDateRaw)) { cleanupFiles(uploadedFiles); return res.status(400).json({ error: "Event date must be in YYYY-MM-DD format." }); }',
    '    eventDate = eventDateRaw;',
    '  }',
    '',
    '  try {',
    '    const creator = await User.findByPk(req.user.sub).catch(() => null);',
    '    const createdByName = creator?.fullName || "Admin";',
    '    const created = [];',
    '    for (const file of uploadedFiles) {',
    '      await generateThumbnail(file.path, file.filename);',
    '      const record = await GalleryPhoto.create({',
    '        title,',
    '        category: category || "Campus",',
    '        albumName: albumName || null,',
    '        eventDate,',
    '        description: description || null,',
    '        imageUrl: "/uploads/gallery/" + file.filename,',
    '        fileName: file.originalname,',
    '        mimeType: file.mimetype,',
    '        fileSize: file.size,',
    '        uploadedBy: req.user.sub,',
    '        uploadedByName: createdByName,',
    '      });',
    '      created.push(enrichPhoto(record));',
    '    }',
    '    broadcastUpdate("GalleryPhoto", { action: "created", count: created.length });',
    '    return res.status(201).json({ message: created.length + " photo(s) uploaded to the gallery.", photos: created });',
    '  } catch (err) {',
    '    cleanupFiles(uploadedFiles);',
    '    throw err;',
    '  }',
    '});',
    '',
    'router.delete("/:id", requireRole("admin"), async (req, res) => {',
    '  const photo = await GalleryPhoto.findByPk(req.params.id);',
    '  if (!photo) return res.status(404).json({ error: "Photo not found." });',
    '  if (photo.imageUrl && photo.imageUrl.startsWith("/uploads/gallery/")) {',
    '    const fileName = path.basename(photo.imageUrl);',
    '    const fullPath = path.resolve(uploadDir, fileName);',
    '    if (fullPath.startsWith(uploadDir + path.sep) && fs.existsSync(fullPath)) {',
    '      try { fs.unlinkSync(fullPath); } catch {}',
    '    }',
    '    const thumbPath = path.resolve(thumbsDir, getThumbName(fileName));',
    '    if (thumbPath.startsWith(thumbsDir + path.sep) && fs.existsSync(thumbPath)) {',
    '      try { fs.unlinkSync(thumbPath); } catch {}',
    '    }',
    '  }',
    '  await photo.destroy();',
    '  broadcastUpdate("GalleryPhoto", { action: "deleted", id: req.params.id });',
    '  return res.status(200).json({ message: "Photo deleted from gallery." });',
    '});',
    '',
    'module.exports = router;',
    '',
  ].join("\n");
  writeChecked(galRoutePath, galCode, true, "backend/src/routes/galleryRoutes.js (sharp WebP thumbnails + cleanup)");
}

const galUiPath = path.join(frontend, "src", "pages", "ImageGallery.jsx");
if (fs.existsSync(galUiPath)) {
  const orig = readUtf8(galUiPath);
  const next = orig.replace(
    'src={resolveImageUrl(photo.imageUrl)}\n                  alt={photo.title}\n                  loading="lazy"',
    'src={resolveImageUrl(photo.thumbUrl || photo.imageUrl)}\n                  alt={photo.title}\n                  loading="lazy"'
  ).replace(
    'src={resolveImageUrl(photo.imageUrl)}\r\n                  alt={photo.title}\r\n                  loading="lazy"',
    'src={resolveImageUrl(photo.thumbUrl || photo.imageUrl)}\r\n                  alt={photo.title}\r\n                  loading="lazy"'
  );
  if (next !== orig) {
    writeChecked(galUiPath, next, false, "frontend/src/pages/ImageGallery.jsx (grid uses compressed WebP thumbnails)");
  }
}

// 13. Replace native browser confirm() calls with in-app Confirm Modal across the 6 module pages
const modalPages = [
  "frontend/src/pages/Calendar.jsx",
  "frontend/src/pages/ImageGallery.jsx",
  "frontend/src/pages/Performance.jsx",
  "frontend/src/pages/Results.jsx",
  "frontend/src/pages/Syllabus.jsx",
  "frontend/src/pages/Library.jsx",
];
for (const rel of modalPages) {
  const fp = path.join(root, rel);
  if (!fs.existsSync(fp)) continue;
  let orig = readUtf8(fp);
  if (!/if\s*\(\s*!confirm\(/.test(orig)) continue;
  let next = orig;
  if (!next.includes("useFeedback")) {
    next = next.replace(
      'import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";',
      'import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";\nimport { useFeedback } from "../components/FeedbackProvider";'
    );
    next = next.replace(
      "const { user } = useAuth();",
      "const { user } = useAuth();\n  const { confirmDialog, toast } = useFeedback();"
    );
  }
  next = next.replace(
    /if\s*\(\s*!confirm\((`[^`]*`)\)\s*\)\s*return;/g,
    'if (!(await confirmDialog({ title: "Confirm Delete", message: $1, confirmText: "Delete", danger: true }))) return;'
  );
  if (next !== orig && next.includes("useFeedback")) {
    writeChecked(fp, next, false, rel + " (replaced native confirm() with in-app Confirm Modal)");
  }
}

// 14. Build verification on frontend (catches any JSX/import errors right away)
console.log("\n=== Running Frontend Production Build Check (vite build) ===");
try {
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("[PASS] Frontend production build succeeded cleanly!");
} catch {
  console.log("[WARN] Frontend build reported an error — check output above (backups are in " + backupDir + ").");
}

console.log("\nBackups saved to: " + backupDir);
console.log("Phase 3 complete!");