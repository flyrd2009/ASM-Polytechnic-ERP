const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const MessageThread = sequelize.define(
  "MessageThread",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    subject: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    studentId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "student_id",
    },
    studentName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "student_name",
    },
    studentEnrollmentNo: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "student_enrollment_no",
    },
    branchCode: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: "branch_code",
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    parentUserId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "parent_user_id",
    },
    parentName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "parent_name",
    },
    facultyUserId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "faculty_user_id",
    },
    facultyName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "faculty_name",
    },
    facultyRole: {
      type: DataTypes.STRING(30),
      allowNull: true,
      field: "faculty_role",
    },
    lastMessageAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "last_message_at",
    },
    lastMessagePreview: {
      type: DataTypes.STRING(240),
      allowNull: true,
      field: "last_message_preview",
    },
    status: {
      type: DataTypes.ENUM("open", "closed"),
      allowNull: false,
      defaultValue: "open",
    },
  },
  {
    tableName: "message_threads",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["parent_user_id", "last_message_at"] },
      { fields: ["faculty_user_id", "last_message_at"] },
      { fields: ["student_id"] },
    ],
  }
);

const DirectMessage = sequelize.define(
  "DirectMessage",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    threadId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "thread_id",
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "sender_id",
    },
    senderLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "sender_login_id",
    },
    senderName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "sender_name",
    },
    senderRole: {
      type: DataTypes.STRING(30),
      allowNull: false,
      field: "sender_role",
    },
    body: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "is_read",
    },
  },
  {
    tableName: "direct_messages",
    underscored: true,
    timestamps: true,
    updatedAt: false,
    indexes: [{ fields: ["thread_id", "created_at"] }],
  }
);

module.exports = {
  MessageThread,
  DirectMessage,
};