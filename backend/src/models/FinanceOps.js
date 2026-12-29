const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const EXPENSE_CATEGORIES = [
  "Utilities",
  "Maintenance",
  "Lab Equipment",
  "Library Books",
  "Stationery",
  "Events",
  "Internet / IT",
  "Transport",
  "Other",
];

const ADJUSTMENT_TYPES = ["reversal", "refund", "concession"];

const ExpenseRecord = sequelize.define(
  "ExpenseRecord",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    expenseRef: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
      field: "expense_ref",
    },
    category: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    vendorName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "vendor_name",
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    expenseDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "expense_date",
    },
    paymentMode: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "Bank Transfer",
      field: "payment_mode",
    },
    billRef: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "bill_ref",
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("pending_approval", "approved", "rejected", "paid"),
      allowNull: false,
      defaultValue: "pending_approval",
    },
    requiresAdminApproval: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "requires_admin_approval",
    },
    approvalRequestId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approval_request_id",
    },
    createdById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "created_by_id",
    },
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
    approvedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approved_by_id",
    },
    approvedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "approved_by_login_id",
    },
    decisionRemark: {
      type: DataTypes.STRING(300),
      allowNull: true,
      field: "decision_remark",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "paid_at",
    },
  },
  {
    tableName: "expense_records",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["status", "expense_date"] },
      { fields: ["category"] },
    ],
  }
);

const SalaryRecord = sequelize.define(
  "SalaryRecord",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    payslipNo: {
      type: DataTypes.STRING(48),
      allowNull: false,
      unique: true,
      field: "payslip_no",
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "user_id",
    },
    employeeLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "employee_login_id",
    },
    employeeName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "employee_name",
    },
    employeeRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "employee_role",
    },
    department: {
      type: DataTypes.STRING(120),
      allowNull: true,
    },
    designation: {
      type: DataTypes.STRING(120),
      allowNull: true,
    },
    payMonth: {
      type: DataTypes.STRING(7), // YYYY-MM
      allowNull: false,
      field: "pay_month",
    },
    basicPay: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "basic_pay",
    },
    allowances: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    deductions: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    netPay: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "net_pay",
    },
    status: {
      type: DataTypes.ENUM("draft", "approved", "paid", "cancelled"),
      allowNull: false,
      defaultValue: "draft",
    },
    paymentMode: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "payment_mode",
    },
    paymentRef: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "payment_ref",
    },
    remarks: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    createdById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "created_by_id",
    },
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
    approvedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approved_by_id",
    },
    approvedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "approved_by_login_id",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "paid_at",
    },
  },
  {
    tableName: "salary_records",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["user_id", "pay_month"] },
      { fields: ["status"] },
    ],
  }
);

const FeeAdjustment = sequelize.define(
  "FeeAdjustment",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    adjustmentRef: {
      type: DataTypes.STRING(48),
      allowNull: false,
      unique: true,
      field: "adjustment_ref",
    },
    adjustmentType: {
      type: DataTypes.ENUM(...ADJUSTMENT_TYPES),
      allowNull: false,
      field: "adjustment_type",
    },
    feeId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "fee_id",
    },
    studentId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "student_id",
    },
    studentEnrollmentNo: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "student_enrollment_no",
    },
    originalTransactionId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "original_transaction_id",
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    entryDirection: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: "debit_adjustment",
      field: "entry_direction",
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("pending_approval", "approved", "rejected"),
      allowNull: false,
      defaultValue: "pending_approval",
    },
    approvalRequestId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approval_request_id",
    },
    requestedById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "requested_by_id",
    },
    requestedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "requested_by_login_id",
    },
    approvedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approved_by_id",
    },
    approvedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "approved_by_login_id",
    },
    decisionRemark: {
      type: DataTypes.STRING(300),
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
    tableName: "fee_adjustments",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["fee_id", "adjustment_type"] },
      { fields: ["status"] },
      { fields: ["student_id"] },
    ],
  }
);

const BankReconciliation = sequelize.define(
  "BankReconciliation",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    reconRef: {
      type: DataTypes.STRING(48),
      allowNull: false,
      unique: true,
      field: "recon_ref",
    },
    statementDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "statement_date",
    },
    bankName: {
      type: DataTypes.STRING(120),
      allowNull: false,
      field: "bank_name",
    },
    accountLast4: {
      type: DataTypes.STRING(8),
      allowNull: true,
      field: "account_last4",
    },
    bankReference: {
      type: DataTypes.STRING(120),
      allowNull: false,
      field: "bank_reference",
    },
    entryType: {
      type: DataTypes.ENUM("credit", "debit"),
      allowNull: false,
      defaultValue: "credit",
      field: "entry_type",
    },
    bankAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      field: "bank_amount",
    },
    bookAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      field: "book_amount",
    },
    variance: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    matchStatus: {
      type: DataTypes.ENUM("matched", "discrepancy"),
      allowNull: false,
      defaultValue: "matched",
      field: "match_status",
    },
    verificationStatus: {
      type: DataTypes.ENUM("pending_verification", "verified", "flagged"),
      allowNull: false,
      defaultValue: "pending_verification",
      field: "verification_status",
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    createdById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "created_by_id",
    },
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
    verifiedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "verified_by_id",
    },
    verifiedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "verified_by_login_id",
    },
    verifyRemark: {
      type: DataTypes.STRING(300),
      allowNull: true,
      field: "verify_remark",
    },
    verifiedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "verified_at",
    },
  },
  {
    tableName: "bank_reconciliations",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["statement_date"] },
      { fields: ["verification_status"] },
    ],
  }
);

module.exports = {
  ExpenseRecord,
  SalaryRecord,
  FeeAdjustment,
  BankReconciliation,
  EXPENSE_CATEGORIES,
  ADJUSTMENT_TYPES,
};