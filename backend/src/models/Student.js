const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
const { ALL_ACCEPTED_BRANCHES } = require("../constants/branches");

// One-to-one with User (role="student"). Kept separate from User so the
// login/auth table stays lean and role-agnostic — academic fields live here.
const BRANCHES = ALL_ACCEPTED_BRANCHES;

const Student = sequelize.define("Student", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    field: "user_id",
  },
  parentId: {
    type: DataTypes.UUID,
    allowNull: true, // optional: links to Parent profile (for parent portal access)
    field: "parentId", // Migration created this as camelCase
  },
  enrollmentNo: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: "enrollment_no",
  },
  branch: {
    type: DataTypes.ENUM(...BRANCHES),
    allowNull: false,
  },
  batchYear: {
    // e.g. 2024 — the year this student's batch was admitted
    type: DataTypes.INTEGER,
    allowNull: false,
    field: "batch_year",
  },
  currentSemester: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: { min: 1, max: 8 },
    field: "current_semester",
  },
  dateOfBirth: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: "date_of_birth",
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  guardianName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "guardian_name",
  },
  guardianPhone: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "guardian_phone",
  },
  altMobileSelf: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "alt_mobile_self",
  },
  altMobileParent: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "alt_mobile_parent",
  },
  admissionStatus: {
    type: DataTypes.ENUM("active", "on_leave", "graduated", "dropped_out"),
    defaultValue: "active",
    field: "admission_status",
  },
  studentCode: { type: DataTypes.STRING, allowNull: true, field: "student_code" },
  fatherName: { type: DataTypes.STRING, allowNull: true, field: "father_name" },
  yearLabel: { type: DataTypes.STRING, allowNull: true, field: "year_label" },
  yearSem: { type: DataTypes.STRING, allowNull: true, field: "year_sem" },
  category: { type: DataTypes.STRING, allowNull: true, field: "category" },
  permanentAddress: { type: DataTypes.TEXT, allowNull: true, field: "permanent_address" },
  permanentPin: { type: DataTypes.STRING, allowNull: true, field: "permanent_pin" },
  communicationAddress: { type: DataTypes.TEXT, allowNull: true, field: "communication_address" },
  communicationPin: { type: DataTypes.STRING, allowNull: true, field: "communication_pin" },
  residenceType: { type: DataTypes.STRING, allowNull: true, field: "residence_type" },
  course: { type: DataTypes.STRING, allowNull: true, field: "course" },
  batch: { type: DataTypes.STRING, allowNull: true, field: "batch" },
  promotionSem: { type: DataTypes.STRING, allowNull: true, field: "promotion_sem" },
  registrationDate: { type: DataTypes.STRING, allowNull: true, field: "registration_date" },
  parentLoginId: { type: DataTypes.STRING, allowNull: true, field: "parent_login_id" },
}, {
  // Note: userId and enrollmentNo already have unique: true which creates indexes automatically
  // Other indexes are managed via migrations to avoid conflicts with sequelize.sync()
});

module.exports = { Student, BRANCHES };