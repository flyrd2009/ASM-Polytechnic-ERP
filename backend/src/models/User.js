const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

// Roles supported by the ERP login system
const ROLES = ["admin", "director", "admissions", "img", "tp_cell", "faculty", "student", "parent", "accounts", "library"];

const User = sequelize.define("User", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  loginId: {
    // Enrollment No. for students, Employee ID for staff, username for admin
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { isEmail: true },
  },
  photoUrl: {
    // Relative path to an uploaded profile photo (e.g. /uploads/photos/<uuid>.jpg).
    // Lives on User, not Student, so faculty/staff/admin accounts can have one too.
    type: DataTypes.STRING,
    allowNull: true,
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  fullName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM(...ROLES),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM("active", "disabled", "locked"),
    defaultValue: "active",
  },
  failedAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  lockedUntil: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  forcePasswordReset: {
    type: DataTypes.BOOLEAN,
    defaultValue: true, // true on first login / after admin unlock
  },
  twoFactorEnabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
    lastLoginIp: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  designation: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "designation",
  },
  department: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "department",
  },
  qualification: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "qualification",
  },
  employmentType: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "employment_type",
  },
  category: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "category",
  },
  joiningDate: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "joining_date",
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: "address",
  },
  subRole: {
    type: DataTypes.STRING(60),
    allowNull: true,
    field: "sub_role",
  },
  originalLoginId: { type: DataTypes.STRING, allowNull: true, field: "original_login_id" },
  originalEmail: { type: DataTypes.STRING, allowNull: true, field: "original_email" },
  originalPhone: { type: DataTypes.STRING, allowNull: true, field: "original_phone" },
  seatCode: { type: DataTypes.STRING, allowNull: true, field: "seat_code" },
  isArchived: { type: DataTypes.BOOLEAN, defaultValue: false, field: "is_archived" },
  offboardedAt: { type: DataTypes.DATE, allowNull: true, field: "offboarded_at" },
  offboardedByUserId: { type: DataTypes.UUID, allowNull: true, field: "offboarded_by_user_id" },
  offboardedByName: { type: DataTypes.STRING, allowNull: true, field: "offboarded_by_name" },
  offboardReason: { type: DataTypes.TEXT, allowNull: true, field: "offboard_reason" },
  handoverNotes: { type: DataTypes.TEXT, allowNull: true, field: "handover_notes" },
  replacedByUserId: { type: DataTypes.UUID, allowNull: true, field: "replaced_by_user_id" },
  createdByUserId: { type: DataTypes.UUID, allowNull: true, field: "created_by_user_id" },
  createdByName: { type: DataTypes.STRING, allowNull: true, field: "created_by_name" },
  updatedByUserId: { type: DataTypes.UUID, allowNull: true, field: "updated_by_user_id" },
  updatedByName: { type: DataTypes.STRING, allowNull: true, field: "updated_by_name" },
});

module.exports = { User, ROLES };
