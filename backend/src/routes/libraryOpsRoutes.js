const express = require("express");
const crypto = require("crypto");
const { Op } = require("sequelize");
const router = express.Router();

const models = require("../models");
const {
  LibraryBook,
  LibraryIssue,
  LibraryPolicy,
  LibraryCategory,
  LibraryRenewalLog,
  LibraryFineRecord,
  LibraryLostBook,
  ApprovalRequest,
  FeeRecord,
  Student,
  User,
} = models;
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { getTodayStr, isValidDateStr, getParentChildren, enrollmentVariants } = require("../utils/erpHelpers");

const DEFAULT_CATEGORIES = [
  { name: "FICTION", code: "FIC", description: "Fiction & stories" },
  { name: "REFERENCE", code: "REF", description: "Reference encyclopedias & manuals" },
  { name: "SAMPLE PAPER", code: "SMP", description: "Sample question papers" },
  { name: "TEXT BOOK", code: "TXT", description: "Prescribed curriculum textbooks" },
  { name: "NOVEL", code: "NVL", description: "Novels & literature" },
  { name: "QUESTION BANK", code: "QBK", description: "Previous year question banks" },
  { name: "ENGLISH LANGUAGE", code: "ENG", description: "Grammar & communication" },
  { name: "COMPETITIVE EXAM", code: "CMP", description: "SSC, JEECUP, GATE & aptitude" },
  { name: "LAB MANUAL", code: "LAB", description: "Practical lab manuals" },
  { name: "PROJECT REPORT", code: "PRJ", description: "Student diploma projects" },
  { name: "JOURNAL / MAGAZINE", code: "JRN", description: "Periodicals & technical journals" },
  { name: "OTHER", code: "OTH", description: "Miscellaneous holdings" },
];

function diffDaysUtc(startDateStr, endDateStr) {
  if (!isValidDateStr(startDateStr) || !isValidDateStr(endDateStr)) return 0;
  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const [ey, em, ed] = endDateStr.split("-").map(Number);
  return Math.floor((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / (24 * 60 * 60 * 1000));
}

function addDaysToDateStr(dateStr, days) {
  const base = isValidDateStr(dateStr) ? dateStr : getTodayStr();
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  return dt.toISOString().slice(0, 10);
}

function toNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function getPolicyForRole(policy, borrowerRole) {
  const r = String(borrowerRole || "student").toLowerCase();
  if (r === "faculty" || r === "teacher") {
    return {
      maxBooks: toNum(policy.facultyMaxBooks, 5),
      loanDays: toNum(policy.facultyLoanDays, 30),
      maxRenewals: toNum(policy.facultyMaxRenewals, 3),
    };
  }
  if (r === "student") {
    return {
      maxBooks: toNum(policy.studentMaxBooks, 3),
      loanDays: toNum(policy.studentLoanDays, 14),
      maxRenewals: toNum(policy.studentMaxRenewals, 2),
    };
  }
  return {
    maxBooks: toNum(policy.staffMaxBooks, 2),
    loanDays: toNum(policy.staffLoanDays, 14),
    maxRenewals: toNum(policy.staffMaxRenewals, 1),
  };
}

function computeOverdueAndFine(dueDate, status, policy) {
  const today = getTodayStr();
  if (String(status || "").toLowerCase() !== "issued" || !isValidDateStr(dueDate)) {
    return { isOverdue: false, rawOverdueDays: 0, chargeableDays: 0, estimatedFine: 0 };
  }
  const raw = Math.max(0, diffDaysUtc(dueDate, today));
  const grace = Math.max(0, toNum(policy.graceDays, 0));
  const chargeable = Math.max(0, raw - grace);
  const rate = Math.max(0, toNum(policy.finePerDay, 5));
  const cap = Math.max(0, toNum(policy.maxFinePerBook, 500));
  const est = cap > 0 ? Math.min(cap, chargeable * rate) : chargeable * rate;
  return {
    isOverdue: raw > 0,
    rawOverdueDays: raw,
    chargeableDays: chargeable,
    estimatedFine: Number(est.toFixed(2)),
  };
}

function normalizeIssue(row, bookMap) {
  const p = typeof row?.toJSON === "function" ? row.toJSON() : { ...row };
  const book = p.bookId && bookMap ? bookMap.get(String(p.bookId)) : null;
  const borrowerUserId = p.borrowerUserId || p.userId || null;
  const studentId = p.studentId || null;
  const borrowerId = p.borrowerId || null;
  const borrowerCode = p.borrowerLoginId || p.borrowerCode || p.enrollmentNo || p.studentEnrollmentNo || p.studentCode || "";
  const borrowerName = p.borrowerName || p.studentName || p.fullName || borrowerCode || "Borrower";
  const borrowerRole = String(p.borrowerRole || "student").toLowerCase();
  const bookTitle = p.bookTitle || book?.title || book?.bookTitle || book?.name || "Library Book";
  const accessionNo = p.accessionNo || book?.accessionNo || book?.bookCode || "";
  const bookPrice = toNum(book?.price ?? book?.cost ?? p.bookPrice, 0);

  return {
    id: String(p.id),
    bookId: p.bookId ? String(p.bookId) : null,
    bookTitle,
    accessionNo,
    bookPrice,
    borrowerRole,
    borrowerUserId: borrowerUserId ? String(borrowerUserId) : null,
    studentId: studentId ? String(studentId) : null,
    borrowerId: borrowerId ? String(borrowerId) : null,
    borrowerCode: String(borrowerCode || ""),
    borrowerName: String(borrowerName || ""),
    issueDate: p.issueDate || p.issuedDate || null,
    dueDate: p.dueDate || null,
    returnDate: p.returnDate || p.returnedDate || null,
    status: String(p.status || "issued").toLowerCase(),
  };
}

function doesIssueBelongToBorrower(normIssue, { userId, loginId, studentIds = [], enrollmentSet = new Set() }) {
  if (userId) {
    if (normIssue.borrowerUserId && normIssue.borrowerUserId === String(userId)) return true;
    if (normIssue.borrowerId && normIssue.borrowerId === String(userId)) return true;
  }
  if (studentIds.length > 0) {
    if (normIssue.studentId && studentIds.includes(normIssue.studentId)) return true;
    if (normIssue.borrowerId && studentIds.includes(normIssue.borrowerId)) return true;
  }
  if (loginId && normIssue.borrowerCode && normIssue.borrowerCode.toLowerCase() === String(loginId).toLowerCase()) {
    return true;
  }
  if (normIssue.borrowerCode && enrollmentSet.has(normIssue.borrowerCode.toLowerCase())) {
    return true;
  }
  return false;
}

async function getOrCreatePolicy() {
  const [policy] = await LibraryPolicy.findOrCreate({
    where: { policyKey: "default" },
    defaults: { policyKey: "default" },
  });
  return policy;
}

async function ensureDefaultCategories() {
  const count = await LibraryCategory.count();
  if (count === 0) {
    for (const cat of DEFAULT_CATEGORIES) {
      await LibraryCategory.findOrCreate({
        where: { name: cat.name },
        defaults: { ...cat, isActive: true, createdByLoginId: "system" },
      });
    }
  }
}

async function loadViewerScope(req) {
  const role = String(req.user?.role || "").toLowerCase();
  const userId = String(req.user?.sub || "");
  const loginId = String(req.user?.loginId || "");

  if (role === "admin" || role === "library") {
    return { role, userId, loginId, isAll: true, studentIds: [], childUserIds: [], enrollmentSet: new Set() };
  }

  if (role === "student") {
    const st = Student ? await Student.findOne({ where: { userId } }) : null;
    const studentIds = st ? [String(st.id)] : [];
    const enrollmentSet = new Set();
    if (st?.enrollmentNo) enrollmentVariants(st.enrollmentNo).forEach((v) => enrollmentSet.add(v.toLowerCase()));
    if (st?.studentCode) enrollmentVariants(st.studentCode).forEach((v) => enrollmentSet.add(v.toLowerCase()));
    if (loginId) enrollmentSet.add(loginId.toLowerCase());
    return { role, userId, loginId, isAll: false, studentIds, childUserIds: [], enrollmentSet };
  }

  if (role === "parent") {
    const children = await getParentChildren(models, userId);
    const studentIds = children.map((c) => String(c.id));
    const childUserIds = children.map((c) => c.userId).filter(Boolean).map(String);
    const enrollmentSet = new Set();
    for (const c of children) {
      if (c.enrollmentNo) enrollmentVariants(c.enrollmentNo).forEach((v) => enrollmentSet.add(v.toLowerCase()));
      if (c.studentCode) enrollmentVariants(c.studentCode).forEach((v) => enrollmentSet.add(v.toLowerCase()));
    }
    return { role, userId, loginId, isAll: false, studentIds, childUserIds, enrollmentSet };
  }

  // Faculty
  return { role, userId, loginId, isAll: false, studentIds: [], childUserIds: [], enrollmentSet: new Set([loginId.toLowerCase()]) };
}

function checkScopedIssueAccess(normIssue, scope) {
  if (scope.isAll) return true;
  if (scope.role === "parent") {
    if (scope.childUserIds.some((cid) => normIssue.borrowerUserId === cid || normIssue.borrowerId === cid)) return true;
    return doesIssueBelongToBorrower(normIssue, { studentIds: scope.studentIds, enrollmentSet: scope.enrollmentSet });
  }
  return doesIssueBelongToBorrower(normIssue, scope);
}

function checkScopedFineOrLostAccess(rec, scope) {
  if (scope.isAll) return true;
  if (scope.role === "parent") {
    if (rec.borrowerUserId && scope.childUserIds.includes(String(rec.borrowerUserId))) return true;
    if (rec.studentId && scope.studentIds.includes(String(rec.studentId))) return true;
    if (rec.borrowerLoginId && scope.enrollmentSet.has(String(rec.borrowerLoginId).toLowerCase())) return true;
    return false;
  }
  if (rec.borrowerUserId && String(rec.borrowerUserId) === scope.userId) return true;
  if (rec.studentId && scope.studentIds.includes(String(rec.studentId))) return true;
  if (rec.borrowerLoginId && scope.enrollmentSet.has(String(rec.borrowerLoginId).toLowerCase())) return true;
  return false;
}

async function buildBookMap() {
  if (!LibraryBook) return new Map();
  const books = await LibraryBook.findAll();
  const map = new Map();
  for (const b of books) {
    const p = typeof b.toJSON === "function" ? b.toJSON() : b;
    map.set(String(p.id), p);
  }
  return map;
}

async function applyRenewalDueDate(issueRow, newDueDate) {
  issueRow.dueDate = newDueDate;
  await issueRow.save();
}

function generateReceiptNo() {
  return "LIB-RCPT-" + new Date().getFullYear() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
}

router.use(requireAuth);

// -----------------------------------------------------------------------------
// POLICY
// -----------------------------------------------------------------------------
router.get("/policy", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const policy = await getOrCreatePolicy();
  return res.status(200).json({ policy });
});

router.patch("/policy", requireRole("admin"), async (req, res) => {
  const policy = await getOrCreatePolicy();
  const intFields = [
    ["graceDays", 0, 60],
    ["studentMaxBooks", 1, 20],
    ["studentLoanDays", 1, 180],
    ["studentMaxRenewals", 0, 10],
    ["facultyMaxBooks", 1, 30],
    ["facultyLoanDays", 1, 365],
    ["facultyMaxRenewals", 0, 15],
    ["staffMaxBooks", 1, 20],
    ["staffLoanDays", 1, 180],
    ["staffMaxRenewals", 0, 10],
    ["renewalExtensionDays", 1, 90],
  ];
  const numFields = [
    ["finePerDay", 0, 500],
    ["maxFinePerBook", 0, 50000],
    ["defaultLostBookFine", 0, 50000],
  ];

  for (const [k, min, max] of intFields) {
    if (req.body?.[k] !== undefined) {
      const v = Number(req.body[k]);
      if (!Number.isInteger(v) || v < min || v > max) {
        return res.status(400).json({ error: `${k} must be an integer between ${min} and ${max}.` });
      }
      policy[k] = v;
    }
  }
  for (const [k, min, max] of numFields) {
    if (req.body?.[k] !== undefined) {
      const v = Number(req.body[k]);
      if (!Number.isFinite(v) || v < min || v > max) {
        return res.status(400).json({ error: `${k} must be a number between ${min} and ${max}.` });
      }
      policy[k] = Number(v.toFixed(2));
    }
  }
  if (req.body?.blockIssueIfOverdue !== undefined) policy.blockIssueIfOverdue = Boolean(req.body.blockIssueIfOverdue);
  if (req.body?.blockIssueIfUnpaidFine !== undefined) policy.blockIssueIfUnpaidFine = Boolean(req.body.blockIssueIfUnpaidFine);
  policy.updatedByLoginId = req.user.loginId || "admin";
  await policy.save();

  await logAudit(req, {
    action: "library.policy.update",
    resource: "LibraryPolicy",
    resourceId: policy.id,
    details: { finePerDay: policy.finePerDay, graceDays: policy.graceDays, renewalExtensionDays: policy.renewalExtensionDays },
  });
  broadcastUpdate("LibraryPolicy", { action: "updated", id: policy.id });
  return res.status(200).json({ message: "Library policy updated.", policy });
});

// -----------------------------------------------------------------------------
// ENRICHED ISSUES & RENEWALS
// -----------------------------------------------------------------------------
router.get("/issues", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const scope = await loadViewerScope(req);
  const policy = await getOrCreatePolicy();
  const bookMap = await buildBookMap();
  const rawIssues = LibraryIssue ? await LibraryIssue.findAll({ order: [["createdAt", "DESC"]] }) : [];

  const [renewals, fines, lostRows] = await Promise.all([
    LibraryRenewalLog.findAll({ order: [["createdAt", "DESC"]] }),
    LibraryFineRecord.findAll({ order: [["createdAt", "DESC"]] }),
    LibraryLostBook.findAll({ order: [["createdAt", "DESC"]] }),
  ]);

  const renewalsByIssue = new Map();
  for (const r of renewals) {
    const key = String(r.issueId);
    if (!renewalsByIssue.has(key)) renewalsByIssue.set(key, []);
    renewalsByIssue.get(key).push(r);
  }
  const finesByIssue = new Map();
  for (const f of fines) {
    const key = String(f.issueId);
    if (!finesByIssue.has(key)) finesByIssue.set(key, []);
    finesByIssue.get(key).push(f);
  }
  const lostByIssue = new Map();
  for (const l of lostRows) {
    const key = String(l.issueId);
    if (!lostByIssue.has(key)) lostByIssue.set(key, l);
  }

  let items = rawIssues
    .map((r) => normalizeIssue(r, bookMap))
    .filter((n) => checkScopedIssueAccess(n, scope))
    .map((n) => {
      const rolePol = getPolicyForRole(policy, n.borrowerRole);
      const calc = computeOverdueAndFine(n.dueDate, n.status, policy);
      const issueRenewals = renewalsByIssue.get(n.id) || [];
      const approvedRenewals = issueRenewals.filter((x) => x.status === "approved").length;
      const pendingRenewal = issueRenewals.find((x) => x.status === "pending") || null;
      const issueFines = finesByIssue.get(n.id) || [];
      const unpaidFine = issueFines
        .filter((f) => ["unpaid", "waiver_pending", "lost_pending_approval"].includes(f.status))
        .reduce((acc, f) => acc + toNum(f.netAmount, 0), 0);
      const lostRecord = lostByIssue.get(n.id) || null;
      const canRenew =
        n.status === "issued" &&
        approvedRenewals < rolePol.maxRenewals &&
        !pendingRenewal &&
        (!lostRecord || ["recovered", "replaced"].includes(lostRecord.status));

      return {
        ...n,
        ...calc,
        approvedRenewals,
        maxRenewals: rolePol.maxRenewals,
        pendingRenewal,
        unpaidFine: Number(unpaidFine.toFixed(2)),
        fineCount: issueFines.length,
        lostRecord,
        canRenew,
      };
    });

  const statusFilter = String(req.query?.status || "").trim().toLowerCase();
  if (statusFilter === "overdue") items = items.filter((i) => i.isOverdue);
  else if (statusFilter === "issued") items = items.filter((i) => i.status === "issued");
  else if (statusFilter === "returned") items = items.filter((i) => i.status === "returned");

  const search = String(req.query?.search || "").trim().toLowerCase();
  if (search) {
    items = items.filter((i) =>
      `${i.bookTitle} ${i.accessionNo} ${i.borrowerName} ${i.borrowerCode} ${i.borrowerRole}`
        .toLowerCase()
        .includes(search)
    );
  }

  const pendingRenewals = scope.isAll
    ? renewals.filter((r) => r.status === "pending")
    : renewals.filter((r) => r.status === "pending" && checkScopedFineOrLostAccess(r, scope));

  return res.status(200).json({
    issues: items,
    pendingRenewals,
    policy,
  });
});

// Borrower requests a renewal
router.post("/issues/:issueId/renew-request", requireRole("student", "faculty", "parent"), async (req, res) => {
  const issueRow = LibraryIssue ? await LibraryIssue.findByPk(req.params.issueId) : null;
  if (!issueRow) return res.status(404).json({ error: "Issued book record not found." });

  const scope = await loadViewerScope(req);
  const bookMap = await buildBookMap();
  const norm = normalizeIssue(issueRow, bookMap);
  if (!checkScopedIssueAccess(norm, scope)) {
    return res.status(403).json({ error: "You can only request renewal for your own issued books." });
  }
  if (norm.status !== "issued") {
    return res.status(400).json({ error: "Only currently issued books can be renewed." });
  }

  const activeLost = await LibraryLostBook.findOne({
    where: { issueId: norm.id, status: { [Op.notIn]: ["recovered", "replaced"] } },
  });
  if (activeLost) {
    return res.status(409).json({ error: "Renewal blocked: this book is marked as lost." });
  }

  const existingPending = await LibraryRenewalLog.findOne({ where: { issueId: norm.id, status: "pending" } });
  if (existingPending) {
    return res.status(409).json({ error: "A renewal request is already pending for this book." });
  }

  const policy = await getOrCreatePolicy();
  const rolePol = getPolicyForRole(policy, norm.borrowerRole);
  const approvedCount = await LibraryRenewalLog.count({ where: { issueId: norm.id, status: "approved" } });
  if (approvedCount >= rolePol.maxRenewals) {
    return res.status(400).json({ error: `Renewal limit reached (${rolePol.maxRenewals} max renewals allowed).` });
  }

  const oldDueDate = isValidDateStr(norm.dueDate) ? norm.dueDate : getTodayStr();
  const baseDate = oldDueDate < getTodayStr() ? getTodayStr() : oldDueDate;
  const newDueDate = addDaysToDateStr(baseDate, policy.renewalExtensionDays);

  const renewal = await LibraryRenewalLog.create({
    issueId: norm.id,
    bookId: norm.bookId,
    bookTitle: norm.bookTitle,
    borrowerRole: norm.borrowerRole,
    borrowerUserId: norm.borrowerUserId,
    studentId: norm.studentId,
    borrowerName: norm.borrowerName,
    borrowerLoginId: norm.borrowerCode,
    oldDueDate,
    newDueDate,
    renewalNumber: approvedCount + 1,
    status: "pending",
    requestReason: String(req.body?.reason || "").trim().slice(0, 280) || "Requested extension",
    requestedById: req.user.sub,
    requestedByLoginId: req.user.loginId || null,
    requestedByRole: scope.role,
  });

  await logAudit(req, {
    action: "library.renewal.requested",
    resource: "LibraryRenewalLog",
    resourceId: renewal.id,
    details: { issueId: norm.id, oldDueDate, newDueDate, renewalNumber: renewal.renewalNumber },
  });
  broadcastUpdate("LibraryRenewalLog", { action: "created", id: renewal.id });
  return res.status(201).json({ message: "Renewal request submitted to library desk.", renewal });
});

// Library role directly renews an eligible book
router.post("/issues/:issueId/renew", requireRole("library"), async (req, res) => {
  const issueRow = LibraryIssue ? await LibraryIssue.findByPk(req.params.issueId) : null;
  if (!issueRow) return res.status(404).json({ error: "Issued book record not found." });

  const bookMap = await buildBookMap();
  const norm = normalizeIssue(issueRow, bookMap);
  if (norm.status !== "issued") {
    return res.status(400).json({ error: "Only currently issued books can be renewed." });
  }

  const activeLost = await LibraryLostBook.findOne({
    where: { issueId: norm.id, status: { [Op.notIn]: ["recovered", "replaced"] } },
  });
  if (activeLost) {
    return res.status(409).json({ error: "Cannot renew a book reported as lost." });
  }

  const policy = await getOrCreatePolicy();
  const rolePol = getPolicyForRole(policy, norm.borrowerRole);
  const approvedCount = await LibraryRenewalLog.count({ where: { issueId: norm.id, status: "approved" } });
  if (approvedCount >= rolePol.maxRenewals) {
    return res.status(400).json({ error: `Policy limit reached (${rolePol.maxRenewals} max renewals).` });
  }

  const extDays = Math.min(Math.max(Number(req.body?.extensionDays) || toNum(policy.renewalExtensionDays, 7), 1), 60);
  const oldDueDate = isValidDateStr(norm.dueDate) ? norm.dueDate : getTodayStr();
  const baseDate = oldDueDate < getTodayStr() ? getTodayStr() : oldDueDate;
  const newDueDate = addDaysToDateStr(baseDate, extDays);

  await applyRenewalDueDate(issueRow, newDueDate);

  // Close any pending request for same issue
  await LibraryRenewalLog.update(
    {
      status: "approved",
      newDueDate,
      decidedById: req.user.sub,
      decidedByLoginId: req.user.loginId || "library",
      decisionRemark: "Renewed directly at library desk",
      decidedAt: new Date(),
    },
    { where: { issueId: norm.id, status: "pending" } }
  );

  const renewal = await LibraryRenewalLog.create({
    issueId: norm.id,
    bookId: norm.bookId,
    bookTitle: norm.bookTitle,
    borrowerRole: norm.borrowerRole,
    borrowerUserId: norm.borrowerUserId,
    studentId: norm.studentId,
    borrowerName: norm.borrowerName,
    borrowerLoginId: norm.borrowerCode,
    oldDueDate,
    newDueDate,
    renewalNumber: approvedCount + 1,
    status: "approved",
    requestReason: String(req.body?.remark || "Direct library desk renewal").slice(0, 280),
    requestedById: req.user.sub,
    requestedByLoginId: req.user.loginId || "library",
    requestedByRole: "library",
    decidedById: req.user.sub,
    decidedByLoginId: req.user.loginId || "library",
    decisionRemark: String(req.body?.remark || "Approved by library policy").slice(0, 280),
    decidedAt: new Date(),
  });

  await logAudit(req, {
    action: "library.renewal.approved",
    resource: "LibraryIssue",
    resourceId: norm.id,
    details: { oldDueDate, newDueDate, extDays, renewalNumber: renewal.renewalNumber },
  });
  broadcastUpdate("LibraryIssue", { action: "updated", id: norm.id });
  broadcastUpdate("LibraryRenewalLog", { action: "updated", id: renewal.id });
  return res.status(200).json({ message: `Book renewed until ${newDueDate}.`, renewal, newDueDate });
});

// Library approves/rejects a pending renewal request
router.patch("/renewals/:id/decision", requireRole("library"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  const remark = String(req.body?.remark || "").trim().slice(0, 280) || null;
  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be approved or rejected." });
  }

  const renewal = await LibraryRenewalLog.findByPk(req.params.id);
  if (!renewal) return res.status(404).json({ error: "Renewal request not found." });
  if (renewal.status !== "pending") {
    return res.status(409).json({ error: `Renewal request is already ${renewal.status}.` });
  }

  if (status === "approved") {
    const issueRow = LibraryIssue ? await LibraryIssue.findByPk(renewal.issueId) : null;
    if (!issueRow || String(issueRow.status || "").toLowerCase() !== "issued") {
      return res.status(400).json({ error: "Underlying book is no longer issued." });
    }
    const policy = await getOrCreatePolicy();
    const rolePol = getPolicyForRole(policy, renewal.borrowerRole);
    const approvedCount = await LibraryRenewalLog.count({ where: { issueId: renewal.issueId, status: "approved" } });
    if (approvedCount >= rolePol.maxRenewals) {
      return res.status(400).json({ error: `Renewal limit reached (${rolePol.maxRenewals} max).` });
    }
    await applyRenewalDueDate(issueRow, renewal.newDueDate);
  }

  await renewal.update({
    status,
    decidedById: req.user.sub,
    decidedByLoginId: req.user.loginId || "library",
    decisionRemark: remark,
    decidedAt: new Date(),
  });

  await logAudit(req, {
    action: "library.renewal." + status,
    resource: "LibraryRenewalLog",
    resourceId: renewal.id,
    details: { issueId: renewal.issueId, newDueDate: renewal.newDueDate, remark },
  });
  broadcastUpdate("LibraryRenewalLog", { action: "updated", id: renewal.id });
  broadcastUpdate("LibraryIssue", { action: "updated", id: renewal.issueId });
  return res.status(200).json({ message: `Renewal request ${status}.`, renewal });
});

// -----------------------------------------------------------------------------
// FINES (Auto-Calculate, Collect, Waiver Request — No Hard Delete)
// -----------------------------------------------------------------------------
router.get("/fines", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const scope = await loadViewerScope(req);
  let rows = await LibraryFineRecord.findAll({ order: [["createdAt", "DESC"]], limit: 500 });
  if (!scope.isAll) {
    rows = rows.filter((f) => checkScopedFineOrLostAccess(f, scope));
  }
  const statusFilter = String(req.query?.status || "").trim().toLowerCase();
  if (statusFilter) rows = rows.filter((f) => f.status === statusFilter);

  const summary = {
    totalRecords: rows.length,
    unpaidAmount: Number(rows.filter((r) => ["unpaid", "waiver_pending"].includes(r.status)).reduce((s, r) => s + toNum(r.netAmount, 0), 0).toFixed(2)),
    collectedAmount: Number(rows.reduce((s, r) => s + toNum(r.paidAmount, 0), 0).toFixed(2)),
    waivedAmount: Number(rows.reduce((s, r) => s + toNum(r.waivedAmount, 0), 0).toFixed(2)),
    pendingApprovalAmount: Number(rows.filter((r) => r.status === "lost_pending_approval" || r.status === "waiver_pending").reduce((s, r) => s + toNum(r.netAmount, 0), 0).toFixed(2)),
  };

  return res.status(200).json({ fines: rows, summary });
});

router.post("/fines/sync-overdue", requireRole("library"), async (req, res) => {
  const policy = await getOrCreatePolicy();
  const bookMap = await buildBookMap();
  const rawIssues = LibraryIssue ? await LibraryIssue.findAll() : [];

  let created = 0;
  let updated = 0;

  for (const row of rawIssues) {
    const n = normalizeIssue(row, bookMap);
    const calc = computeOverdueAndFine(n.dueDate, n.status, policy);
    if (!calc.isOverdue || calc.estimatedFine <= 0) continue;

    const existing = await LibraryFineRecord.findOne({ where: { issueId: n.id, fineType: "overdue" } });
    if (!existing) {
      await LibraryFineRecord.create({
        issueId: n.id,
        bookId: n.bookId,
        bookTitle: n.bookTitle,
        borrowerRole: n.borrowerRole,
        borrowerUserId: n.borrowerUserId,
        studentId: n.studentId,
        borrowerName: n.borrowerName,
        borrowerLoginId: n.borrowerCode,
        fineType: "overdue",
        overdueDays: calc.rawOverdueDays,
        ratePerDay: toNum(policy.finePerDay, 5),
        calculatedAmount: calc.estimatedFine,
        waivedAmount: 0,
        paidAmount: 0,
        netAmount: calc.estimatedFine,
        status: "unpaid",
        recordedByLoginId: req.user.loginId || "library",
        notes: `Auto-calculated overdue fine (${calc.chargeableDays} chargeable day(s))`,
      });
      created += 1;
    } else if (existing.status === "unpaid") {
      const nextNet = Math.max(0, calc.estimatedFine - toNum(existing.waivedAmount, 0) - toNum(existing.paidAmount, 0));
      await existing.update({
        overdueDays: calc.rawOverdueDays,
        ratePerDay: toNum(policy.finePerDay, 5),
        calculatedAmount: calc.estimatedFine,
        netAmount: Number(nextNet.toFixed(2)),
      });
      updated += 1;
    }
  }

  await logAudit(req, {
    action: "library.fines.sync_overdue",
    resource: "LibraryFineRecord",
    details: { created, updated, ratePerDay: policy.finePerDay },
  });
  broadcastUpdate("LibraryFineRecord", { action: "updated" });
  return res.status(200).json({
    message: `Overdue fines synced: ${created} created, ${updated} updated.`,
    created,
    updated,
  });
});

router.patch("/fines/:id/pay", requireRole("library"), async (req, res) => {
  const fine = await LibraryFineRecord.findByPk(req.params.id);
  if (!fine) return res.status(404).json({ error: "Fine record not found." });
  if (fine.status !== "unpaid") {
    return res.status(409).json({ error: `Cannot collect payment when fine status is '${fine.status}'.` });
  }
  const method = String(req.body?.paymentMethod || "Cash").trim().slice(0, 35) || "Cash";
  const amountDue = toNum(fine.netAmount, 0);
  const receiptNo = generateReceiptNo();

  await fine.update({
    paidAmount: Number((toNum(fine.paidAmount, 0) + amountDue).toFixed(2)),
    netAmount: 0,
    status: "paid",
    paymentMethod: method,
    receiptNo,
    paidAt: new Date(),
  });

  await logAudit(req, {
    action: "library.fine.paid",
    resource: "LibraryFineRecord",
    resourceId: fine.id,
    details: { amount: amountDue, paymentMethod: method, receiptNo, issueId: fine.issueId },
  });
  broadcastUpdate("LibraryFineRecord", { action: "updated", id: fine.id });
  return res.status(200).json({ message: `Fine marked paid (${receiptNo}).`, fine });
});

router.post("/fines/:id/request-waiver", requireRole("library"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5) {
    return res.status(400).json({ error: "Provide a clear reason (at least 5 characters) for fine waiver." });
  }
  const fine = await LibraryFineRecord.findByPk(req.params.id);
  if (!fine) return res.status(404).json({ error: "Fine record not found." });
  if (fine.status !== "unpaid") {
    return res.status(409).json({ error: `Waiver cannot be requested for fine with status '${fine.status}'.` });
  }

  const approval = await ApprovalRequest.create({
    type: "fine_waiver",
    resource: "LibraryFineRecord",
    resourceId: fine.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || "library",
    requesterRole: "library",
    payloadJson: JSON.stringify({
      fineId: fine.id,
      issueId: fine.issueId,
      bookTitle: fine.bookTitle,
      borrowerName: fine.borrowerName,
      amount: toNum(fine.netAmount, 0),
    }),
    reason,
    status: "pending",
  });

  await fine.update({ status: "waiver_pending", waiverApprovalId: approval.id });
  await logAudit(req, {
    action: "library.fine.waiver_requested",
    resource: "LibraryFineRecord",
    resourceId: fine.id,
    details: { approvalId: approval.id, amount: fine.netAmount, reason },
  });
  broadcastUpdate("LibraryFineRecord", { action: "updated", id: fine.id });
  return res.status(201).json({ message: "Fine waiver submitted for Admin approval.", fine, approval });
});

router.delete("/fines/:id", requireRole("admin", "library", "director"), async (req, res) => {
  await logAudit(req, { action: "library.fine.delete_blocked", resource: "LibraryFineRecord", resourceId: req.params.id });
  return res.status(403).json({ error: "Fine records cannot be deleted. Request an Admin waiver instead." });
});

// -----------------------------------------------------------------------------
// LOST BOOKS (Approval Required for Fine Assessment)
// -----------------------------------------------------------------------------
router.get("/lost-books", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const scope = await loadViewerScope(req);
  let rows = await LibraryLostBook.findAll({ order: [["createdAt", "DESC"]], limit: 500 });
  if (!scope.isAll) rows = rows.filter((r) => checkScopedFineOrLostAccess(r, scope));
  return res.status(200).json({ lostBooks: rows });
});

router.post("/lost-books", requireRole("library"), async (req, res) => {
  const issueId = String(req.body?.issueId || "").trim();
  const remarks = String(req.body?.remarks || "").trim();
  if (!issueId) return res.status(400).json({ error: "issueId is required." });
  if (remarks.length < 5) return res.status(400).json({ error: "Please provide details/remarks (min 5 chars)." });

  const issueRow = LibraryIssue ? await LibraryIssue.findByPk(issueId) : null;
  if (!issueRow) return res.status(404).json({ error: "Issued book record not found." });

  const existingActive = await LibraryLostBook.findOne({
    where: { issueId, status: { [Op.notIn]: ["recovered", "replaced"] } },
  });
  if (existingActive) {
    return res.status(409).json({ error: "This issued book already has an active lost-book record." });
  }

  const policy = await getOrCreatePolicy();
  const bookMap = await buildBookMap();
  const norm = normalizeIssue(issueRow, bookMap);
  const replacementCost = req.body?.replacementCost !== undefined && Number(req.body.replacementCost) > 0
    ? Number(Number(req.body.replacementCost).toFixed(2))
    : (norm.bookPrice > 0 ? norm.bookPrice : toNum(policy.defaultLostBookFine, 500));

  const fine = await LibraryFineRecord.create({
    issueId: norm.id,
    bookId: norm.bookId,
    bookTitle: norm.bookTitle,
    borrowerRole: norm.borrowerRole,
    borrowerUserId: norm.borrowerUserId,
    studentId: norm.studentId,
    borrowerName: norm.borrowerName,
    borrowerLoginId: norm.borrowerCode,
    fineType: "lost_book",
    overdueDays: 0,
    ratePerDay: 0,
    calculatedAmount: replacementCost,
    waivedAmount: 0,
    paidAmount: 0,
    netAmount: replacementCost,
    status: "lost_pending_approval",
    recordedByLoginId: req.user.loginId || "library",
    notes: "Lost book replacement fine — pending Admin approval",
  });

  const lost = await LibraryLostBook.create({
    issueId: norm.id,
    bookId: norm.bookId,
    bookTitle: norm.bookTitle,
    borrowerRole: norm.borrowerRole,
    borrowerUserId: norm.borrowerUserId,
    studentId: norm.studentId,
    borrowerName: norm.borrowerName,
    borrowerLoginId: norm.borrowerCode,
    reportedDate: getTodayStr(),
    replacementCost,
    fineAmount: replacementCost,
    status: "pending_fine_approval",
    fineRecordId: fine.id,
    reportedById: req.user.sub,
    reportedByLoginId: req.user.loginId || "library",
    remarks,
  });

  const approval = await ApprovalRequest.create({
    type: "lost_book_fine",
    resource: "LibraryLostBook",
    resourceId: lost.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || "library",
    requesterRole: "library",
    payloadJson: JSON.stringify({
      lostBookId: lost.id,
      fineRecordId: fine.id,
      issueId: norm.id,
      bookTitle: norm.bookTitle,
      borrowerName: norm.borrowerName,
      replacementCost,
      fineAmount: replacementCost,
    }),
    reason: remarks,
    status: "pending",
  });

  await lost.update({ approvalRequestId: approval.id });
  await fine.update({ lostApprovalId: approval.id });

  await logAudit(req, {
    action: "library.lost_book.reported",
    resource: "LibraryLostBook",
    resourceId: lost.id,
    details: { issueId: norm.id, replacementCost, approvalId: approval.id },
  });
  broadcastUpdate("LibraryLostBook", { action: "created", id: lost.id });
  broadcastUpdate("LibraryFineRecord", { action: "created", id: fine.id });
  return res.status(201).json({ message: "Lost book logged and sent to Admin for fine approval.", lostBook: lost, approval });
});

router.patch("/lost-books/:id/resolve", requireRole("library"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  const remarks = String(req.body?.remarks || "").trim();
  if (!["recovered", "replaced"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'recovered' or 'replaced'." });
  }
  const lost = await LibraryLostBook.findByPk(req.params.id);
  if (!lost) return res.status(404).json({ error: "Lost book record not found." });

  await lost.update({
    status,
    remarks: remarks ? `${lost.remarks || ""} | ${status}: ${remarks}` : lost.remarks,
    resolvedAt: new Date(),
  });

  await logAudit(req, {
    action: "library.lost_book." + status,
    resource: "LibraryLostBook",
    resourceId: lost.id,
    details: { issueId: lost.issueId, remarks },
  });
  broadcastUpdate("LibraryLostBook", { action: "updated", id: lost.id });
  return res.status(200).json({ message: `Lost book marked as ${status}.`, lostBook: lost });
});

// -----------------------------------------------------------------------------
// CATEGORIES (Full Create/Edit for Library; Delete requires Admin Approval)
// -----------------------------------------------------------------------------
router.get("/categories", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  await ensureDefaultCategories();
  const includeInactive = req.query?.includeInactive === "true" && ["admin", "library"].includes(String(req.user.role).toLowerCase());
  const where = includeInactive ? {} : { isActive: true };
  const categories = await LibraryCategory.findAll({ where, order: [["name", "ASC"]] });
  return res.status(200).json({ categories });
});

router.post("/categories", requireRole("library"), async (req, res) => {
  const name = String(req.body?.name || "").trim().toUpperCase();
  const code = String(req.body?.code || "").trim().toUpperCase().slice(0, 24) || name.replace(/[^A-Z]/g, "").slice(0, 4);
  const description = String(req.body?.description || "").trim().slice(0, 280) || null;
  if (name.length < 2) return res.status(400).json({ error: "Category name is required." });

  const all = await LibraryCategory.findAll();
  const dup = all.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (dup) return res.status(409).json({ error: `Category '${name}' already exists.` });

  const category = await LibraryCategory.create({
    name,
    code,
    description,
    isActive: true,
    createdByLoginId: req.user.loginId || "library",
  });
  await logAudit(req, { action: "library.category.create", resource: "LibraryCategory", resourceId: category.id, details: { name, code } });
  broadcastUpdate("LibraryCategory", { action: "created", id: category.id });
  return res.status(201).json({ message: "Category created.", category });
});

router.patch("/categories/:id", requireRole("library"), async (req, res) => {
  const cat = await LibraryCategory.findByPk(req.params.id);
  if (!cat) return res.status(404).json({ error: "Category not found." });
  if (req.body?.name !== undefined) {
    const n = String(req.body.name).trim().toUpperCase();
    if (n.length < 2) return res.status(400).json({ error: "Category name must be at least 2 characters." });
    cat.name = n;
  }
  if (req.body?.code !== undefined) cat.code = String(req.body.code).trim().toUpperCase().slice(0, 24) || null;
  if (req.body?.description !== undefined) cat.description = String(req.body.description).trim().slice(0, 280) || null;
  if (req.body?.isActive === true) {
    cat.isActive = true;
    cat.deletedAt = null;
  }
  await cat.save();
  await logAudit(req, { action: "library.category.update", resource: "LibraryCategory", resourceId: cat.id, details: { name: cat.name } });
  broadcastUpdate("LibraryCategory", { action: "updated", id: cat.id });
  return res.status(200).json({ message: "Category updated.", category: cat });
});

router.post("/categories/:id/request-delete", requireRole("library"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5) return res.status(400).json({ error: "Provide a reason (min 5 chars) to request category deletion." });
  const cat = await LibraryCategory.findByPk(req.params.id);
  if (!cat) return res.status(404).json({ error: "Category not found." });

  const approval = await ApprovalRequest.create({
    type: "book_category_delete",
    resource: "LibraryCategory",
    resourceId: cat.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || "library",
    requesterRole: "library",
    payloadJson: JSON.stringify({ categoryId: cat.id, name: cat.name, code: cat.code }),
    reason,
    status: "pending",
  });
  await cat.update({ deleteApprovalId: approval.id });
  await logAudit(req, { action: "library.category.delete_requested", resource: "LibraryCategory", resourceId: cat.id, details: { approvalId: approval.id, name: cat.name } });
  return res.status(201).json({ message: "Category deletion sent for Admin approval.", approval });
});

router.delete("/categories/:id", requireRole("admin", "library", "director"), async (req, res) => {
  await logAudit(req, { action: "library.category.delete_blocked", resource: "LibraryCategory", resourceId: req.params.id });
  return res.status(403).json({ error: "Direct category deletion is prohibited. Submit an Admin approval request instead." });
});

// -----------------------------------------------------------------------------
// BORROWER ELIGIBILITY CHECK (NO fee rupee amounts exposed to library!)
// -----------------------------------------------------------------------------
router.get("/eligibility", requireRole("admin", "library", "director"), async (req, res) => {
  const q = String(req.query?.query || req.query?.loginId || "").trim();
  const borrowerRoleParam = String(req.query?.borrowerRole || "").trim().toLowerCase();
  if (!q) return res.status(400).json({ error: "Enter a Login ID or Enrollment Number." });

  const policy = await getOrCreatePolicy();
  const student = Student
    ? await Student.findOne({
        where: { [Op.or]: [{ enrollmentNo: q }, { studentCode: q }] },
      })
    : null;
  const user = User
    ? await User.findOne({
        where: { loginId: q },
        attributes: ["id", "fullName", "loginId", "role", "status"],
      })
    : null;

  const resolvedUserId = user?.id || (student?.userId ? String(student.userId) : null);
  const resolvedRole = borrowerRoleParam || String(user?.role || (student ? "student" : "student")).toLowerCase();
  const resolvedName = user?.fullName || student?.enrollmentNo || q;
  const rolePol = getPolicyForRole(policy, resolvedRole);

  const enrollmentSet = new Set(enrollmentVariants(q).map((v) => v.toLowerCase()));
  if (student?.enrollmentNo) enrollmentVariants(student.enrollmentNo).forEach((v) => enrollmentSet.add(v.toLowerCase()));
  if (student?.studentCode) enrollmentVariants(student.studentCode).forEach((v) => enrollmentSet.add(v.toLowerCase()));

  const bookMap = await buildBookMap();
  const rawIssues = LibraryIssue ? await LibraryIssue.findAll() : [];
  const borrowerIssues = rawIssues
    .map((r) => normalizeIssue(r, bookMap))
    .filter((n) =>
      doesIssueBelongToBorrower(n, {
        userId: resolvedUserId,
        loginId: user?.loginId || q,
        studentIds: student ? [String(student.id)] : [],
        enrollmentSet,
      })
    );

  const activeIssues = borrowerIssues.filter((i) => i.status === "issued");
  const overdueIssues = activeIssues.filter((i) => computeOverdueAndFine(i.dueDate, i.status, policy).isOverdue);

  const allFines = await LibraryFineRecord.findAll();
  const myUnpaidFines = allFines.filter(
    (f) =>
      ["unpaid", "waiver_pending", "lost_pending_approval"].includes(f.status) &&
      ((resolvedUserId && String(f.borrowerUserId) === String(resolvedUserId)) ||
        (student && String(f.studentId) === String(student.id)) ||
        (f.borrowerLoginId && enrollmentSet.has(String(f.borrowerLoginId).toLowerCase())))
  );
  const unpaidFineTotal = Number(myUnpaidFines.reduce((s, f) => s + toNum(f.netAmount, 0), 0).toFixed(2));

  // Fee clearance boolean/count ONLY — NO rupee fee amounts exposed
  let feeClearanceStatus = "Not Applicable";
  let pendingFeeCount = 0;
  if (student && FeeRecord) {
    pendingFeeCount = await FeeRecord.count({
      where: { studentId: student.id, status: { [Op.in]: ["pending", "partial"] } },
    });
    feeClearanceStatus = pendingFeeCount === 0 ? "Cleared" : "Pending";
  }

  const reasons = [];
  if (user && user.status !== "active") reasons.push(`Account status is '${user.status}'.`);
  if (activeIssues.length >= rolePol.maxBooks) reasons.push(`Max active books limit reached (${activeIssues.length}/${rolePol.maxBooks}).`);
  if (policy.blockIssueIfOverdue && overdueIssues.length > 0) reasons.push(`${overdueIssues.length} overdue book(s) must be returned first.`);
  if (policy.blockIssueIfUnpaidFine && unpaidFineTotal > 0) reasons.push(`Unpaid library fine of Rs. ${unpaidFineTotal} pending.`);

  return res.status(200).json({
    query: q,
    found: Boolean(user || student),
    borrowerName: resolvedName,
    borrowerRole: resolvedRole,
    activeIssuedCount: activeIssues.length,
    maxBooks: rolePol.maxBooks,
    overdueCount: overdueIssues.length,
    unpaidFineCount: myUnpaidFines.length,
    unpaidFineTotal,
    feeClearanceStatus,
    pendingFeeCount,
    policyLoanDays: rolePol.loanDays,
    policyMaxRenewals: rolePol.maxRenewals,
    eligible: reasons.length === 0,
    reasons,
  });
});

// -----------------------------------------------------------------------------
// LIBRARY REPORTS SUMMARY
// -----------------------------------------------------------------------------
router.get("/reports/summary", requireRole("admin", "library", "director"), async (req, res) => {
  await ensureDefaultCategories();
  const policy = await getOrCreatePolicy();
  const bookMap = await buildBookMap();
  const [rawIssues, fines, lostBooks, renewals, categories] = await Promise.all([
    LibraryIssue ? LibraryIssue.findAll() : Promise.resolve([]),
    LibraryFineRecord.findAll(),
    LibraryLostBook.findAll(),
    LibraryRenewalLog.findAll(),
    LibraryCategory.findAll({ where: { isActive: true } }),
  ]);

  const normIssues = rawIssues.map((r) => normalizeIssue(r, bookMap));
  const activeIssued = normIssues.filter((i) => i.status === "issued");
  const overdue = activeIssued.filter((i) => computeOverdueAndFine(i.dueDate, i.status, policy).isOverdue);

  return res.status(200).json({
    catalogTitles: bookMap.size,
    totalCategories: categories.length,
    totalIssueHistory: normIssues.length,
    activeIssuedCount: activeIssued.length,
    returnedCount: normIssues.filter((i) => i.status === "returned").length,
    overdueCount: overdue.length,
    pendingRenewalsCount: renewals.filter((r) => r.status === "pending").length,
    approvedRenewalsCount: renewals.filter((r) => r.status === "approved").length,
    lostBooksActiveCount: lostBooks.filter((l) => !["recovered", "replaced"].includes(l.status)).length,
    lostBooksTotalCount: lostBooks.length,
    unpaidFineTotal: Number(fines.filter((f) => ["unpaid", "waiver_pending"].includes(f.status)).reduce((s, f) => s + toNum(f.netAmount, 0), 0).toFixed(2)),
    collectedFineTotal: Number(fines.reduce((s, f) => s + toNum(f.paidAmount, 0), 0).toFixed(2)),
    waivedFineTotal: Number(fines.reduce((s, f) => s + toNum(f.waivedAmount, 0), 0).toFixed(2)),
    policy,
  });
});

module.exports = router;