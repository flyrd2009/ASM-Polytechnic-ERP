const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const LibraryPolicy = sequelize.define(
  "LibraryPolicy",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    policyKey: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
      defaultValue: "default",
      field: "policy_key",
    },
    finePerDay: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 5.0,
      field: "fine_per_day",
    },
    graceDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "grace_days",
    },
    maxFinePerBook: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 500.0,
      field: "max_fine_per_book",
    },
    studentMaxBooks: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
      field: "student_max_books",
    },
    studentLoanDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 14,
      field: "student_loan_days",
    },
    studentMaxRenewals: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
      field: "student_max_renewals",
    },
    facultyMaxBooks: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5,
      field: "faculty_max_books",
    },
    facultyLoanDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 30,
      field: "faculty_loan_days",
    },
    facultyMaxRenewals: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
      field: "faculty_max_renewals",
    },
    staffMaxBooks: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 2,
      field: "staff_max_books",
    },
    staffLoanDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 14,
      field: "staff_loan_days",
    },
    staffMaxRenewals: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      field: "staff_max_renewals",
    },
    renewalExtensionDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 7,
      field: "renewal_extension_days",
    },
    defaultLostBookFine: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 500.0,
      field: "default_lost_book_fine",
    },
    blockIssueIfOverdue: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "block_issue_if_overdue",
    },
    blockIssueIfUnpaidFine: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "block_issue_if_unpaid_fine",
    },
    updatedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "updated_by_login_id",
    },
  },
  {
    tableName: "library_policies",
    underscored: true,
    timestamps: true,
  }
);

const LibraryCategory = sequelize.define(
  "LibraryCategory",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    code: {
      type: DataTypes.STRING(24),
      allowNull: true,
    },
    description: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
    deleteApprovalId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "delete_approval_id",
    },
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
    deletedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "deleted_at",
    },
  },
  {
    tableName: "library_categories",
    underscored: true,
    timestamps: true,
    indexes: [{ fields: ["is_active"] }],
  }
);

const LibraryRenewalLog = sequelize.define(
  "LibraryRenewalLog",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    issueId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "issue_id",
    },
    bookId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "book_id",
    },
    bookTitle: {
      type: DataTypes.STRING(220),
      allowNull: true,
      field: "book_title",
    },
    borrowerRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "borrower_role",
    },
    borrowerUserId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "borrower_user_id",
    },
    studentId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "student_id",
    },
    borrowerName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "borrower_name",
    },
    borrowerLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "borrower_login_id",
    },
    oldDueDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "old_due_date",
    },
    newDueDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "new_due_date",
    },
    renewalNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      field: "renewal_number",
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "rejected"),
      allowNull: false,
      defaultValue: "pending",
    },
    requestReason: {
      type: DataTypes.STRING(300),
      allowNull: true,
      field: "request_reason",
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
    requestedByRole: {
      type: DataTypes.STRING(40),
      allowNull: false,
      field: "requested_by_role",
    },
    decidedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "decided_by_id",
    },
    decidedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "decided_by_login_id",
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
    tableName: "library_renewal_logs",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["issue_id", "status"] },
      { fields: ["status"] },
    ],
  }
);

const LibraryFineRecord = sequelize.define(
  "LibraryFineRecord",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    issueId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "issue_id",
    },
    bookId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "book_id",
    },
    bookTitle: {
      type: DataTypes.STRING(220),
      allowNull: true,
      field: "book_title",
    },
    borrowerRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "borrower_role",
    },
    borrowerUserId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "borrower_user_id",
    },
    studentId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "student_id",
    },
    borrowerName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "borrower_name",
    },
    borrowerLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "borrower_login_id",
    },
    fineType: {
      type: DataTypes.ENUM("overdue", "lost_book", "damage"),
      allowNull: false,
      defaultValue: "overdue",
      field: "fine_type",
    },
    overdueDays: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "overdue_days",
    },
    ratePerDay: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "rate_per_day",
    },
    calculatedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "calculated_amount",
    },
    waivedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "waived_amount",
    },
    paidAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "paid_amount",
    },
    netAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "net_amount",
    },
    status: {
      type: DataTypes.ENUM("unpaid", "waiver_pending", "waived", "paid", "lost_pending_approval"),
      allowNull: false,
      defaultValue: "unpaid",
    },
    paymentMethod: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "payment_method",
    },
    receiptNo: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: "receipt_no",
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "paid_at",
    },
    waiverApprovalId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "waiver_approval_id",
    },
    lostApprovalId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "lost_approval_id",
    },
    recordedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "recorded_by_login_id",
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "library_fine_records",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["issue_id", "fine_type"] },
      { fields: ["status"] },
    ],
  }
);

const LibraryLostBook = sequelize.define(
  "LibraryLostBook",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    issueId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: "issue_id",
    },
    bookId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "book_id",
    },
    bookTitle: {
      type: DataTypes.STRING(220),
      allowNull: true,
      field: "book_title",
    },
    borrowerRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "borrower_role",
    },
    borrowerUserId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "borrower_user_id",
    },
    studentId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: "student_id",
    },
    borrowerName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "borrower_name",
    },
    borrowerLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "borrower_login_id",
    },
    reportedDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "reported_date",
    },
    replacementCost: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "replacement_cost",
    },
    fineAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: "fine_amount",
    },
    status: {
      type: DataTypes.ENUM("reported", "pending_fine_approval", "confirmed_lost", "recovered", "replaced"),
      allowNull: false,
      defaultValue: "pending_fine_approval",
    },
    approvalRequestId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "approval_request_id",
    },
    fineRecordId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "fine_record_id",
    },
    reportedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "reported_by_id",
    },
    reportedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "reported_by_login_id",
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    resolvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "resolved_at",
    },
  },
  {
    tableName: "library_lost_books",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["issue_id"] },
      { fields: ["status"] },
    ],
  }
);

module.exports = {
  LibraryPolicy,
  LibraryCategory,
  LibraryRenewalLog,
  LibraryFineRecord,
  LibraryLostBook,
};