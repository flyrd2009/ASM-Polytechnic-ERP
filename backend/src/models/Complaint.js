const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const COMPLAINT_CATEGORIES = [
  "Academic",
  "Attendance",
  "Fees",
  "Library",
  "Examination",
  "Infrastructure",
  "Hostel / Transport",
  "Discipline / Conduct",
  "Portal / Technical",
  "Other",
];

const COMPLAINT_PRIORITIES = ["low", "medium", "high", "urgent"];
const COMPLAINT_STATUSES = ["open", "in_progress", "resolved", "rejected", "closed", "withdrawn"];

const Complaint = sequelize.define(
  "Complaint",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    ticketNo: {
      type: DataTypes.STRING(32),
      allowNull: false,
      unique: true,
      field: "ticket_no",
    },
    submittedById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "submitted_by_id",
    },
    submittedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "submitted_by_login_id",
    },
    submittedByName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "submitted_by_name",
    },
    submittedByRole: {
      type: DataTypes.STRING(30),
      allowNull: false,
      field: "submitted_by_role",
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
    category: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    priority: {
      type: DataTypes.ENUM(...COMPLAINT_PRIORITIES),
      defaultValue: "medium",
      allowNull: false,
    },
    subject: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    attachmentUrl: {
      type: DataTypes.STRING(300),
      allowNull: true,
      field: "attachment_url",
    },
    attachmentName: {
      type: DataTypes.STRING(220),
      allowNull: true,
      field: "attachment_name",
    },
    status: {
      type: DataTypes.ENUM(...COMPLAINT_STATUSES),
      defaultValue: "open",
      allowNull: false,
    },
    adminRemarks: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "admin_remarks",
    },
    assignedTo: {
      type: DataTypes.STRING(120),
      allowNull: true,
      field: "assigned_to",
    },
    processedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "processed_by_id",
    },
    processedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "processed_by_login_id",
    },
    processedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "processed_at",
    },
    resolvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "resolved_at",
    },
    isWithdrawn: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      field: "is_withdrawn",
    },
    withdrawnAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "withdrawn_at",
    },
  },
  {
    tableName: "complaints",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["submitted_by_id", "status"] },
      { fields: ["status", "category"] },
      { fields: ["priority"] },
    ],
  }
);

module.exports = {
  Complaint,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
};