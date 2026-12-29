const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const SUBJECT_TYPES = ["theory", "practical", "project", "elective"];

const Department = sequelize.define(
  "Department",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(160),
      allowNull: false,
      unique: true,
    },
    code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    hodUserId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "hod_user_id",
    },
    hodName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "hod_name",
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
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
  },
  {
    tableName: "departments",
    underscored: true,
    timestamps: true,
    indexes: [{ fields: ["code"] }, { fields: ["is_active"] }],
  }
);

const Subject = sequelize.define(
  "Subject",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    branch: {
      type: DataTypes.STRING(160),
      allowNull: false,
    },
    branchCode: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: "branch_code",
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 6 },
    },
    departmentId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "department_id",
    },
    subjectType: {
      type: DataTypes.ENUM(...SUBJECT_TYPES),
      allowNull: false,
      defaultValue: "theory",
      field: "subject_type",
    },
    credits: {
      type: DataTypes.DECIMAL(4, 1),
      allowNull: false,
      defaultValue: 4.0,
    },
    maxMarks: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 100,
      field: "max_marks",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
    createdByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "created_by_login_id",
    },
  },
  {
    tableName: "subjects",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["branch_code", "semester", "is_active"] },
      { fields: ["department_id"] },
    ],
  }
);

const FacultyAssignment = sequelize.define(
  "FacultyAssignment",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    facultyUserId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "faculty_user_id",
    },
    facultyLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "faculty_login_id",
    },
    facultyName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "faculty_name",
    },
    subjectId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "subject_id",
    },
    subjectCode: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "subject_code",
    },
    subjectName: {
      type: DataTypes.STRING(180),
      allowNull: true,
      field: "subject_name",
    },
    branch: {
      type: DataTypes.STRING(160),
      allowNull: false,
    },
    branchCode: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: "branch_code",
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 6 },
    },
    section: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "A",
    },
    academicSession: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "2026-27",
      field: "academic_session",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
    assignedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "assigned_by_id",
    },
    assignedByLoginId: {
      type: DataTypes.STRING(80),
      allowNull: true,
      field: "assigned_by_login_id",
    },
  },
  {
    tableName: "faculty_assignments",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["faculty_user_id", "is_active"] },
      { fields: ["subject_id", "is_active"] },
      { fields: ["branch_code", "semester", "is_active"] },
    ],
  }
);

module.exports = {
  Department,
  Subject,
  FacultyAssignment,
  SUBJECT_TYPES,
};