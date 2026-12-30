const express = require("express");
const crypto = require("crypto");
const { Op } = require("sequelize");
const router = express.Router();

const models = require("../models");
const {
  ExpenseRecord,
  SalaryRecord,
  FeeAdjustment,
  BankReconciliation,
  EXPENSE_CATEGORIES,
  ADJUSTMENT_TYPES,
  FeeRecord,
  LibraryFineRecord,
  ApprovalRequest,
  AuditLog,
  User,
  Student,
} = models;

const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { isValidDateStr, getTodayStr } = require("../utils/erpHelpers");

const EXPENSE_MANAGER_LIMIT = 5000;
const PAYMENT_MODES = ["Bank Transfer", "UPI", "Cheque", "Cash", "Card"];
const ADJUSTMENT_TO_APPROVAL_TYPE = {
  reversal: "transaction_reversal",
  refund: "fee_refund",
  concession: "fee_concession",
};
const FINANCE_AUDIT_RESOURCES = [
  "FeeRecord",
  "FeeAdjustment",
  "ExpenseRecord",
  "SalaryRecord",
  "BankReconciliation",
  "ApprovalRequest",
];

function toNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function round2(v) {
  return Number(toNum(v, 0).toFixed(2));
}

function makeRef(prefix) {
  return prefix + "-" + new Date().getFullYear() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
}

function isValidMonth(val) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(val || "").trim());
}

async function getActorContext(req) {
  const role = String(req.user?.role || "").toLowerCase();
  const dbUser = User
    ? await User.findByPk(req.user.sub, { attributes: ["id", "role", "subRole", "fullName", "loginId"] })
    : null;
  const subRole = String(dbUser?.subRole || "").toLowerCase();
  const isAdmin = role === "admin";
  const isAccountsManager = role === "accounts" && subRole === "accounts_manager";
  const canManageFinance = role === "admin" || role === "accounts";
  return { role, subRole, isAdmin, isAccountsManager, canManageFinance, dbUser };
}

router.use(requireAuth);

// -----------------------------------------------------------------------------
// META (Faculty gets minimal self-only view — zero confidential data leaked)
// -----------------------------------------------------------------------------
function rejectAdminDirectorWrite(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin" || role === "director") {
    return res.status(403).json({ error: "This resource is view-only for Admin/Director." });
  }
  return next();
}

router.get("/meta", requireRole("admin", "accounts", "faculty", "director"), async (req, res) => {
  const ctx = await getActorContext(req);
  if (!ctx.canManageFinance) {
    return res.status(200).json({
      role: ctx.role,
      subRole: ctx.subRole || null,
      isAdmin: false,
      isAccountsManager: false,
      canManageFinance: false,
      expenseManagerLimit: EXPENSE_MANAGER_LIMIT,
      expenseCategories: [],
      adjustmentTypes: [],
      paymentModes: [],
      staffOptions: [],
      feeOptions: [],
    });
  }

  const [staffOptions, feeRows] = await Promise.all([
    User
      ? User.findAll({
          where: { role: { [Op.in]: ["faculty", "accounts", "library", "admin"] }, status: "active" },
          attributes: ["id", "fullName", "loginId", "role", "department", "designation"],
          order: [["fullName", "ASC"]],
        })
      : Promise.resolve([]),
    FeeRecord
      ? FeeRecord.findAll({
          order: [["createdAt", "DESC"]],
          limit: 150,
          include: Student
            ? [{ model: Student, as: "student", attributes: ["id", "enrollmentNo", "branch"], required: false }]
            : [],
        })
      : Promise.resolve([]),
  ]);

  const feeOptions = feeRows.map((f) => {
    const p = typeof f.toJSON === "function" ? f.toJSON() : f;
    return {
      id: p.id,
      feeType: p.feeType,
      amount: round2(p.amount),
      status: p.status,
      transactionId: p.transactionId || null,
      studentId: p.studentId,
      enrollmentNo: p.student?.enrollmentNo || "",
    };
  });

  return res.status(200).json({
    role: ctx.role,
    subRole: ctx.subRole || null,
    isAdmin: ctx.isAdmin,
    isAccountsManager: ctx.isAccountsManager,
    canManageFinance: true,
    expenseManagerLimit: EXPENSE_MANAGER_LIMIT,
    expenseCategories: EXPENSE_CATEGORIES,
    adjustmentTypes: ADJUSTMENT_TYPES,
    paymentModes: PAYMENT_MODES,
    staffOptions,
    feeOptions,
  });
});

// -----------------------------------------------------------------------------
// EXPENSES (Limit-based Approval + Maker-Checker + No Hard Delete)
// -----------------------------------------------------------------------------
router.get("/expenses", requireRole("admin", "accounts", "director"), async (req, res) => {
  const rows = await ExpenseRecord.findAll({ order: [["expenseDate", "DESC"], ["createdAt", "DESC"]], limit: 500 });
  const statusFilter = String(req.query?.status || "").trim().toLowerCase();
  const catFilter = String(req.query?.category || "").trim();

  const summary = {
    count: rows.length,
    pendingTotal: round2(rows.filter((r) => r.status === "pending_approval").reduce((s, r) => s + toNum(r.amount), 0)),
    approvedTotal: round2(rows.filter((r) => r.status === "approved").reduce((s, r) => s + toNum(r.amount), 0)),
    paidTotal: round2(rows.filter((r) => r.status === "paid").reduce((s, r) => s + toNum(r.amount), 0)),
  };

  let filtered = rows;
  if (statusFilter) filtered = filtered.filter((r) => r.status === statusFilter);
  if (catFilter && catFilter !== "ALL") filtered = filtered.filter((r) => r.category.toLowerCase() === catFilter.toLowerCase());

  return res.status(200).json({ expenses: filtered, summary });
});

router.post("/expenses", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const category = String(req.body?.category || "").trim();
  const vendorName = String(req.body?.vendorName || "").trim().slice(0, 150) || null;
  const amount = round2(req.body?.amount);
  const expenseDate = String(req.body?.expenseDate || getTodayStr()).trim();
  const paymentMode = String(req.body?.paymentMode || "Bank Transfer").trim().slice(0, 38) || "Bank Transfer";
  const billRef = String(req.body?.billRef || "").trim().slice(0, 75) || null;
  const description = String(req.body?.description || "").trim();

  if (!EXPENSE_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: "Please select a valid expense category." });
  }
  if (!(amount > 0)) {
    return res.status(400).json({ error: "Amount must be greater than 0." });
  }
  if (!isValidDateStr(expenseDate)) {
    return res.status(400).json({ error: "Expense date must use YYYY-MM-DD format." });
  }
  if (description.length < 5) {
    return res.status(400).json({ error: "Description must be at least 5 characters." });
  }

  const requiresAdminApproval = amount > EXPENSE_MANAGER_LIMIT;
  const expenseRef = makeRef("EXP");

  const expense = await ExpenseRecord.create({
    expenseRef,
    category,
    vendorName,
    amount,
    expenseDate,
    paymentMode,
    billRef,
    description,
    status: "pending_approval",
    requiresAdminApproval,
    createdById: req.user.sub,
    createdByLoginId: req.user.loginId || req.user.role,
  });

  if (ApprovalRequest) {
    const approval = await ApprovalRequest.create({
      type: "expense_approval",
      resource: "ExpenseRecord",
      resourceId: expense.id,
      requesterId: req.user.sub,
      requesterLoginId: req.user.loginId || req.user.role,
      requesterRole: String(req.user.role || "").toLowerCase(),
      payloadJson: JSON.stringify({
        expenseRef,
        category,
        vendorName,
        amount,
        expenseDate,
        requiresAdminApproval,
      }),
      reason: description,
      status: "pending",
    });
    await expense.update({ approvalRequestId: approval.id });
  }

  await logAudit(req, {
    action: "finance.expense.create",
    resource: "ExpenseRecord",
    resourceId: expense.id,
    details: { expenseRef, category, amount, requiresAdminApproval },
  });
  broadcastUpdate("ExpenseRecord", { action: "created", id: expense.id });

  return res.status(201).json({
    message: requiresAdminApproval
      ? `Expense ${expenseRef} submitted (above Rs. ${EXPENSE_MANAGER_LIMIT} — Admin approval required).`
      : `Expense ${expenseRef} submitted for approval.`,
    expense,
  });
});

router.patch("/expenses/:id", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const expense = await ExpenseRecord.findByPk(req.params.id);
  if (!expense) return res.status(404).json({ error: "Expense record not found." });
  if (!["pending_approval", "rejected"].includes(expense.status)) {
    return res.status(409).json({ error: "Approved or paid expenses cannot be edited." });
  }

  if (req.body?.category !== undefined) {
    const cat = String(req.body.category).trim();
    if (!EXPENSE_CATEGORIES.includes(cat)) return res.status(400).json({ error: "Invalid category." });
    expense.category = cat;
  }
  if (req.body?.amount !== undefined) {
    const amt = round2(req.body.amount);
    if (!(amt > 0)) return res.status(400).json({ error: "Amount must be greater than 0." });
    expense.amount = amt;
    expense.requiresAdminApproval = amt > EXPENSE_MANAGER_LIMIT;
  }
  if (req.body?.vendorName !== undefined) expense.vendorName = String(req.body.vendorName || "").trim().slice(0, 150) || null;
  if (req.body?.billRef !== undefined) expense.billRef = String(req.body.billRef || "").trim().slice(0, 75) || null;
  if (req.body?.description !== undefined) {
    const d = String(req.body.description || "").trim();
    if (d.length < 5) return res.status(400).json({ error: "Description must be at least 5 characters." });
    expense.description = d;
  }
  expense.status = "pending_approval";
  await expense.save();

  await logAudit(req, { action: "finance.expense.update", resource: "ExpenseRecord", resourceId: expense.id, details: { expenseRef: expense.expenseRef, amount: expense.amount } });
  broadcastUpdate("ExpenseRecord", { action: "updated", id: expense.id });
  return res.status(200).json({ message: "Expense updated and resubmitted.", expense });
});

router.patch("/expenses/:id/decision", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const ctx = await getActorContext(req);
  const status = String(req.body?.status || "").trim().toLowerCase();
  const remark = String(req.body?.remark || "").trim().slice(0, 280) || null;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
  }
  const expense = await ExpenseRecord.findByPk(req.params.id);
  if (!expense) return res.status(404).json({ error: "Expense record not found." });
  if (expense.status !== "pending_approval") {
    return res.status(409).json({ error: `Expense is already ${expense.status}.` });
  }
  if (String(expense.createdById) === String(req.user.sub)) {
    return res.status(403).json({ error: "Maker-checker rule: you cannot approve or reject your own expense entry." });
  }
  if (expense.requiresAdminApproval && !ctx.isAdmin) {
    return res.status(403).json({ error: `Expenses above Rs. ${EXPENSE_MANAGER_LIMIT} require Admin approval.` });
  }
  if (!ctx.isAdmin && !ctx.isAccountsManager) {
    return res.status(403).json({ error: "Only Admin or Accounts Manager can approve expenses." });
  }
  if (status === "rejected" && (!remark || remark.length < 3)) {
    return res.status(400).json({ error: "Provide a brief rejection remark." });
  }

  await expense.update({
    status,
    approvedById: req.user.sub,
    approvedByLoginId: req.user.loginId || req.user.role,
    decisionRemark: remark,
    approvedAt: new Date(),
  });

  if (expense.approvalRequestId && ApprovalRequest) {
    await ApprovalRequest.update(
      { status, approverId: req.user.sub, approverLoginId: req.user.loginId || req.user.role, decisionRemark: remark, decidedAt: new Date() },
      { where: { id: expense.approvalRequestId, status: "pending" } }
    );
  }

  await logAudit(req, { action: "finance.expense." + status, resource: "ExpenseRecord", resourceId: expense.id, details: { expenseRef: expense.expenseRef, amount: expense.amount, remark } });
  broadcastUpdate("ExpenseRecord", { action: "updated", id: expense.id });
  return res.status(200).json({ message: `Expense ${expense.expenseRef} ${status}.`, expense });
});

router.patch("/expenses/:id/mark-paid", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const expense = await ExpenseRecord.findByPk(req.params.id);
  if (!expense) return res.status(404).json({ error: "Expense record not found." });
  if (expense.status !== "approved") {
    return res.status(409).json({ error: "Only approved expenses can be marked as paid." });
  }
  await expense.update({
    status: "paid",
    paymentMode: String(req.body?.paymentMode || expense.paymentMode || "Bank Transfer").trim().slice(0, 38),
    paidAt: new Date(),
  });
  await logAudit(req, { action: "finance.expense.paid", resource: "ExpenseRecord", resourceId: expense.id, details: { expenseRef: expense.expenseRef, amount: expense.amount } });
  broadcastUpdate("ExpenseRecord", { action: "updated", id: expense.id });
  return res.status(200).json({ message: `Expense ${expense.expenseRef} marked paid.`, expense });
});

router.delete("/expenses/:id", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  await logAudit(req, { action: "finance.expense.delete_blocked", resource: "ExpenseRecord", resourceId: req.params.id });
  return res.status(403).json({ error: "Direct deletion of expense records is prohibited." });
});

// -----------------------------------------------------------------------------
// SALARY / PAYROLL (Faculty strictly sees OWN approved/paid slips ONLY!)
// -----------------------------------------------------------------------------
router.get("/salaries", requireRole("admin", "accounts", "faculty", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const where = {};

  if (role === "faculty") {
    where.userId = req.user.sub;
    where.status = { [Op.in]: ["approved", "paid"] };
  } else {
    if (req.query?.payMonth && isValidMonth(req.query.payMonth)) {
      where.payMonth = String(req.query.payMonth).trim();
    }
    if (req.query?.status) {
      where.status = String(req.query.status).trim().toLowerCase();
    }
  }

  const salaries = await SalaryRecord.findAll({
    where,
    order: [["payMonth", "DESC"], ["createdAt", "DESC"]],
    limit: 500,
  });

  const summary = {
    count: salaries.length,
    draftTotal: role === "faculty" ? 0 : round2(salaries.filter((s) => s.status === "draft").reduce((a, b) => a + toNum(b.netPay), 0)),
    approvedTotal: round2(salaries.filter((s) => s.status === "approved").reduce((a, b) => a + toNum(b.netPay), 0)),
    paidTotal: round2(salaries.filter((s) => s.status === "paid").reduce((a, b) => a + toNum(b.netPay), 0)),
  };

  return res.status(200).json({ salaries, summary, scope: role === "faculty" ? "own_only" : "all" });
});

router.post("/salaries", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const userId = String(req.body?.userId || "").trim();
  const payMonth = String(req.body?.payMonth || "").trim();
  const basicPay = round2(req.body?.basicPay);
  const allowances = round2(req.body?.allowances || 0);
  const deductions = round2(req.body?.deductions || 0);
  const remarks = String(req.body?.remarks || "").trim().slice(0, 280) || null;

  if (!userId || !isValidMonth(payMonth)) {
    return res.status(400).json({ error: "Staff user and payMonth (YYYY-MM) are required." });
  }
  if (basicPay < 0 || allowances < 0 || deductions < 0) {
    return res.status(400).json({ error: "Salary components cannot be negative." });
  }
  const netPay = round2(basicPay + allowances - deductions);
  if (netPay <= 0) {
    return res.status(400).json({ error: "Net pay must be greater than 0." });
  }

  const emp = User
    ? await User.findByPk(userId, { attributes: ["id", "fullName", "loginId", "role", "department", "designation", "status"] })
    : null;
  if (!emp || ["student", "parent"].includes(String(emp.role).toLowerCase())) {
    return res.status(400).json({ error: "Selected user must be a staff/faculty/admin employee." });
  }

  const dup = await SalaryRecord.findOne({
    where: { userId: emp.id, payMonth, status: { [Op.ne]: "cancelled" } },
  });
  if (dup) {
    return res.status(409).json({ error: `A salary entry already exists for ${emp.fullName} in ${payMonth}.` });
  }

  const payslipNo = makeRef("PAY");
  const salary = await SalaryRecord.create({
    payslipNo,
    userId: emp.id,
    employeeLoginId: emp.loginId,
    employeeName: emp.fullName,
    employeeRole: emp.role,
    department: emp.department || null,
    designation: emp.designation || null,
    payMonth,
    basicPay,
    allowances,
    deductions,
    netPay,
    status: "draft",
    remarks,
    createdById: req.user.sub,
    createdByLoginId: req.user.loginId || req.user.role,
  });

  await logAudit(req, { action: "finance.salary.create", resource: "SalaryRecord", resourceId: salary.id, details: { payslipNo, employeeLoginId: emp.loginId, payMonth, netPay } });
  broadcastUpdate("SalaryRecord", { action: "created", id: salary.id });
  return res.status(201).json({ message: `Salary draft created (${payslipNo}).`, salary });
});

router.patch("/salaries/:id/process", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const ctx = await getActorContext(req);
  const action = String(req.body?.action || "").trim().toLowerCase();
  const salary = await SalaryRecord.findByPk(req.params.id);
  if (!salary) return res.status(404).json({ error: "Salary record not found." });

  if (action === "approve") {
    if (salary.status !== "draft") {
      return res.status(409).json({ error: "Only draft salary entries can be approved." });
    }
    if (String(salary.createdById) === String(req.user.sub)) {
      return res.status(403).json({ error: "Maker-checker rule: you cannot approve your own payroll draft." });
    }
    if (!ctx.isAdmin && !ctx.isAccountsManager) {
      return res.status(403).json({ error: "Only Admin or Accounts Manager can approve payroll entries." });
    }
    await salary.update({
      status: "approved",
      approvedById: req.user.sub,
      approvedByLoginId: req.user.loginId || req.user.role,
      approvedAt: new Date(),
    });
  } else if (action === "mark_paid") {
    if (salary.status !== "approved") {
      return res.status(409).json({ error: "Salary must be approved before marking as paid." });
    }
    await salary.update({
      status: "paid",
      paymentMode: String(req.body?.paymentMode || "Bank Transfer").trim().slice(0, 38),
      paymentRef: String(req.body?.paymentRef || makeRef("TXN")).trim().slice(0, 95),
      paidAt: new Date(),
    });
  } else if (action === "cancel") {
    if (salary.status === "paid") {
      return res.status(403).json({ error: "Paid salary slips cannot be cancelled." });
    }
    await salary.update({
      status: "cancelled",
      remarks: req.body?.remark ? String(req.body.remark).slice(0, 280) : salary.remarks,
    });
  } else {
    return res.status(400).json({ error: "Invalid action. Use approve, mark_paid, or cancel." });
  }

  await logAudit(req, { action: "finance.salary." + action, resource: "SalaryRecord", resourceId: salary.id, details: { payslipNo: salary.payslipNo, payMonth: salary.payMonth } });
  broadcastUpdate("SalaryRecord", { action: "updated", id: salary.id });
  return res.status(200).json({ message: `Salary ${salary.payslipNo} updated (${salary.status}).`, salary });
});

router.delete("/salaries/:id", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  await logAudit(req, { action: "finance.salary.delete_blocked", resource: "SalaryRecord", resourceId: req.params.id });
  return res.status(403).json({ error: "Salary records cannot be deleted." });
});

// -----------------------------------------------------------------------------
// FEE ADJUSTMENTS (Reversals, Refunds, Concessions — Approval Required)
// -----------------------------------------------------------------------------
router.get("/adjustments", requireRole("admin", "accounts", "director"), async (req, res) => {
  const adjustments = await FeeAdjustment.findAll({ order: [["createdAt", "DESC"]], limit: 500 });
  const summary = {
    count: adjustments.length,
    pendingCount: adjustments.filter((a) => a.status === "pending_approval").length,
    approvedReversals: round2(adjustments.filter((a) => a.status === "approved" && a.adjustmentType === "reversal").reduce((s, a) => s + toNum(a.amount), 0)),
    approvedRefunds: round2(adjustments.filter((a) => a.status === "approved" && a.adjustmentType === "refund").reduce((s, a) => s + toNum(a.amount), 0)),
    approvedConcessions: round2(adjustments.filter((a) => a.status === "approved" && a.adjustmentType === "concession").reduce((s, a) => s + toNum(a.amount), 0)),
  };
  return res.status(200).json({ adjustments, summary });
});

router.post("/adjustments", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const adjustmentType = String(req.body?.adjustmentType || "").trim().toLowerCase();
  const feeId = String(req.body?.feeId || "").trim() || null;
  const reason = String(req.body?.reason || "").trim();
  let amount = round2(req.body?.amount);

  if (!ADJUSTMENT_TYPES.includes(adjustmentType)) {
    return res.status(400).json({ error: "adjustmentType must be reversal, refund, or concession." });
  }
  if (reason.length < 5) {
    return res.status(400).json({ error: "Provide a clear reason (at least 5 characters)." });
  }

  let fee = null;
  let studentId = null;
  let studentEnrollmentNo = null;
  let originalTransactionId = null;

  if (feeId && FeeRecord) {
    fee = await FeeRecord.findByPk(feeId);
    if (!fee) return res.status(404).json({ error: "Selected FeeRecord not found." });
    studentId = fee.studentId;
    originalTransactionId = fee.transactionId || null;
    if (Student) {
      const st = await Student.findByPk(fee.studentId, { attributes: ["id", "enrollmentNo"] });
      studentEnrollmentNo = st?.enrollmentNo || null;
    }
    if (adjustmentType === "reversal") {
      const existingRev = await FeeAdjustment.findOne({
        where: { feeId: fee.id, adjustmentType: "reversal", status: { [Op.in]: ["pending_approval", "approved"] } },
      });
      if (existingRev) {
        return res.status(409).json({ error: "A reversal entry already exists (pending or approved) for this fee transaction." });
      }
      if (!(amount > 0)) amount = round2(fee.amount);
    }
  } else if (adjustmentType === "reversal") {
    return res.status(400).json({ error: "A linked Fee Record ID is required for a reversal entry." });
  }

  if (!(amount > 0)) {
    return res.status(400).json({ error: "Adjustment amount must be greater than 0." });
  }

  const adjustmentRef = makeRef("ADJ");
  const adjustment = await FeeAdjustment.create({
    adjustmentRef,
    adjustmentType,
    feeId: fee ? fee.id : null,
    studentId,
    studentEnrollmentNo,
    originalTransactionId,
    amount,
    entryDirection: "debit_adjustment",
    reason,
    status: "pending_approval",
    requestedById: req.user.sub,
    requestedByLoginId: req.user.loginId || req.user.role,
  });

  const approval = await ApprovalRequest.create({
    type: ADJUSTMENT_TO_APPROVAL_TYPE[adjustmentType],
    resource: "FeeAdjustment",
    resourceId: adjustment.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || req.user.role,
    requesterRole: String(req.user.role || "").toLowerCase(),
    payloadJson: JSON.stringify({
      adjustmentRef,
      adjustmentType,
      feeId: adjustment.feeId,
      originalTransactionId,
      amount,
      studentEnrollmentNo,
    }),
    reason,
    status: "pending",
  });

  await adjustment.update({ approvalRequestId: approval.id });
  await logAudit(req, {
    action: "finance.adjustment.requested",
    resource: "FeeAdjustment",
    resourceId: adjustment.id,
    details: { adjustmentRef, adjustmentType, feeId: adjustment.feeId, amount, approvalId: approval.id },
  });
  broadcastUpdate("FeeAdjustment", { action: "created", id: adjustment.id });

  return res.status(201).json({
    message: `${adjustmentType} request (${adjustmentRef}) submitted for Admin approval.`,
    adjustment,
    approval,
  });
});

router.delete("/adjustments/:id", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  await logAudit(req, { action: "finance.adjustment.delete_blocked", resource: "FeeAdjustment", resourceId: req.params.id });
  return res.status(403).json({ error: "Financial adjustment entries cannot be deleted." });
});

// -----------------------------------------------------------------------------
// BANK RECONCILIATION (Maker-Checker Verification)
// -----------------------------------------------------------------------------
router.get("/reconciliations", requireRole("admin", "accounts", "director"), async (req, res) => {
  const rows = await BankReconciliation.findAll({ order: [["statementDate", "DESC"], ["createdAt", "DESC"]], limit: 500 });
  const summary = {
    total: rows.length,
    matched: rows.filter((r) => r.matchStatus === "matched").length,
    discrepancy: rows.filter((r) => r.matchStatus === "discrepancy").length,
    pendingVerification: rows.filter((r) => r.verificationStatus === "pending_verification").length,
    verified: rows.filter((r) => r.verificationStatus === "verified").length,
  };
  return res.status(200).json({ reconciliations: rows, summary });
});

router.post("/reconciliations", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const statementDate = String(req.body?.statementDate || getTodayStr()).trim();
  const bankName = String(req.body?.bankName || "").trim().slice(0, 115);
  const accountLast4 = String(req.body?.accountLast4 || "").replace(/\D/g, "").slice(-4) || null;
  const bankReference = String(req.body?.bankReference || "").trim().slice(0, 115);
  const entryType = String(req.body?.entryType || "credit").trim().toLowerCase() === "debit" ? "debit" : "credit";
  const bankAmount = round2(req.body?.bankAmount);
  const bookAmount = round2(req.body?.bookAmount);
  const notes = String(req.body?.notes || "").trim().slice(0, 500) || null;

  if (!isValidDateStr(statementDate) || !bankName || !bankReference) {
    return res.status(400).json({ error: "Statement date, Bank Name, and Bank Reference are required." });
  }
  if (bankAmount < 0 || bookAmount < 0) {
    return res.status(400).json({ error: "Amounts cannot be negative." });
  }

  const variance = round2(bankAmount - bookAmount);
  const matchStatus = variance === 0 ? "matched" : "discrepancy";
  const reconRef = makeRef("REC");

  const recon = await BankReconciliation.create({
    reconRef,
    statementDate,
    bankName,
    accountLast4,
    bankReference,
    entryType,
    bankAmount,
    bookAmount,
    variance,
    matchStatus,
    verificationStatus: "pending_verification",
    notes,
    createdById: req.user.sub,
    createdByLoginId: req.user.loginId || req.user.role,
  });

  await logAudit(req, { action: "finance.recon.create", resource: "BankReconciliation", resourceId: recon.id, details: { reconRef, bankReference, variance, matchStatus } });
  broadcastUpdate("BankReconciliation", { action: "created", id: recon.id });
  return res.status(201).json({ message: `Reconciliation entry ${reconRef} logged (${matchStatus}).`, reconciliation: recon });
});

router.patch("/reconciliations/:id/verify", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  const ctx = await getActorContext(req);
  const decision = String(req.body?.decision || "").trim().toLowerCase();
  const remark = String(req.body?.remark || "").trim().slice(0, 280) || null;

  if (!["verified", "flagged"].includes(decision)) {
    return res.status(400).json({ error: "Decision must be 'verified' or 'flagged'." });
  }
  const recon = await BankReconciliation.findByPk(req.params.id);
  if (!recon) return res.status(404).json({ error: "Reconciliation record not found." });
  if (String(recon.createdById) === String(req.user.sub)) {
    return res.status(403).json({ error: "Maker-checker rule: you cannot verify your own reconciliation entry." });
  }
  if (!ctx.isAdmin && !ctx.isAccountsManager) {
    return res.status(403).json({ error: "Only Admin or Accounts Manager can verify bank reconciliations." });
  }
  if ((decision === "flagged" || toNum(recon.variance) !== 0) && (!remark || remark.length < 3)) {
    return res.status(400).json({ error: "Provide a brief verification remark when flagging or verifying a discrepancy." });
  }

  await recon.update({
    verificationStatus: decision,
    verifiedById: req.user.sub,
    verifiedByLoginId: req.user.loginId || req.user.role,
    verifyRemark: remark,
    verifiedAt: new Date(),
  });

  await logAudit(req, { action: "finance.recon." + decision, resource: "BankReconciliation", resourceId: recon.id, details: { reconRef: recon.reconRef, variance: recon.variance, remark } });
  broadcastUpdate("BankReconciliation", { action: "updated", id: recon.id });
  return res.status(200).json({ message: `Reconciliation ${recon.reconRef} marked ${decision}.`, reconciliation: recon });
});

router.delete("/reconciliations/:id", rejectAdminDirectorWrite, requireRole("admin", "accounts", "director"), async (req, res) => {
  await logAudit(req, { action: "finance.recon.delete_blocked", resource: "BankReconciliation", resourceId: req.params.id });
  return res.status(403).json({ error: "Bank reconciliation records cannot be deleted." });
});

// -----------------------------------------------------------------------------
// INCOME & EXPENDITURE REPORT
// -----------------------------------------------------------------------------
router.get("/reports/income-expenditure", requireRole("admin", "accounts", "director"), async (req, res) => {
  const from = isValidDateStr(req.query?.from) ? String(req.query.from).trim() : null;
  const to = isValidDateStr(req.query?.to) ? String(req.query.to).trim() : null;

  const inRange = (dateVal) => {
    const s = dateVal ? String(dateVal).slice(0, 10) : "";
    if (!from && !to) return true;
    if (!s) return false;
    if (from && s < from) return false;
    if (to && s > to) return false;
    return true;
  };

  const [fees, adjustments, expenses, salaries, fines] = await Promise.all([
    FeeRecord ? FeeRecord.findAll() : Promise.resolve([]),
    FeeAdjustment.findAll({ where: { status: "approved" } }),
    ExpenseRecord.findAll({ where: { status: { [Op.in]: ["approved", "paid"] } } }),
    SalaryRecord.findAll({ where: { status: "paid" } }),
    LibraryFineRecord ? LibraryFineRecord.findAll() : Promise.resolve([]),
  ]);

  const paidFees = round2(fees.filter((f) => f.status === "paid" && inRange(f.paymentDate || f.createdAt)).reduce((s, f) => s + toNum(f.amount), 0));
  const pendingReceivables = round2(fees.filter((f) => ["pending", "partial"].includes(f.status)).reduce((s, f) => s + toNum(f.amount), 0));
  const libraryFineIncome = round2(fines.filter((f) => inRange(f.paidAt || f.createdAt)).reduce((s, f) => s + toNum(f.paidAmount), 0));

  const adjInRange = adjustments.filter((a) => inRange(a.decidedAt || a.createdAt));
  const sumAdj = (t) => round2(adjInRange.filter((a) => a.adjustmentType === t).reduce((s, a) => s + toNum(a.amount), 0));
  const reversals = sumAdj("reversal");
  const refunds = sumAdj("refund");
  const concessions = sumAdj("concession");
  const totalAdjustments = round2(reversals + refunds + concessions);

  const expInRange = expenses.filter((e) => inRange(e.expenseDate));
  const expensesPaid = round2(expInRange.filter((e) => e.status === "paid").reduce((s, e) => s + toNum(e.amount), 0));
  const expensesApprovedUnpaid = round2(expInRange.filter((e) => e.status === "approved").reduce((s, e) => s + toNum(e.amount), 0));
  const expenseByCategoryMap = {};
  for (const e of expInRange) {
    expenseByCategoryMap[e.category] = round2((expenseByCategoryMap[e.category] || 0) + toNum(e.amount));
  }

  const salariesPaid = round2(salaries.filter((s) => inRange(s.paidAt || s.createdAt)).reduce((acc, s) => acc + toNum(s.netPay), 0));

  const grossIncome = round2(paidFees + libraryFineIncome);
  const netIncome = round2(grossIncome - totalAdjustments);
  const totalExpenditure = round2(expensesPaid + expensesApprovedUnpaid + salariesPaid);
  const netSurplus = round2(netIncome - totalExpenditure);

  return res.status(200).json({
    range: { from, to },
    income: {
      paidFees,
      libraryFineIncome,
      grossIncome,
      pendingReceivables,
    },
    adjustments: {
      reversals,
      refunds,
      concessions,
      totalAdjustments,
    },
    netIncome,
    expenditure: {
      expensesPaid,
      expensesApprovedUnpaid,
      salariesPaid,
      totalExpenditure,
      byCategory: expenseByCategoryMap,
    },
    netSurplus,
  });
});

// -----------------------------------------------------------------------------
// FINANCIAL AUDIT LOGS (Read-Only for Admin & Accounts)
// -----------------------------------------------------------------------------
router.get("/audit-logs", requireRole("admin", "accounts", "director"), async (req, res) => {
  if (!AuditLog) return res.status(200).json({ logs: [] });
  const logs = await AuditLog.findAll({
    where: { resource: { [Op.in]: FINANCE_AUDIT_RESOURCES } },
    order: [["createdAt", "DESC"]],
    limit: 200,
  });
  return res.status(200).json({ logs });
});

module.exports = router;