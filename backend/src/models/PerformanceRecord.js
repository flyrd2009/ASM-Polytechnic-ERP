const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const PerformanceRecord = sequelize.define(
  "PerformanceRecord",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    studentId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    studentUserId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    enrollmentNo: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    studentName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    branch: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 6 },
    },
    examType: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Sessional Test 1",
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    maxMarks: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 100,
    },
    obtainedMarks: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    percentage: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    grade: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "D",
    },
    resultStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Pass",
    },
    examDate: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    attachmentUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    attachmentName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    attachmentMimeType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    attachmentSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    createdBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    createdByName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: "performance_records",
  }
);

PerformanceRecord.PerformanceRecord = PerformanceRecord;
module.exports = PerformanceRecord;