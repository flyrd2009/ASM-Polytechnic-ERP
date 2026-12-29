const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const APPROVAL_TYPES = [
  "fee_refund",
  "fee_concession",
  "transaction_reversal",
  "fine_waiver",
  "lost_book_fine",
  "book_category_delete",
  "profile_change",
  "marks_unlock",
  "expense_approval",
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
