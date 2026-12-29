const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const ResultRecord = sequelize.define(
  "ResultRecord",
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
    rollNo: {
      type: DataTypes.STRING,
      allowNull: true,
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
    academicSession: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "2026-27",
    },
    examMonthYear: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    resultDate: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    subjects: {
      type: DataTypes.TEXT,
      allowNull: true,
      get() {
        const raw = this.getDataValue("subjects");
        if (!raw) return [];
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      },
      set(val) {
        if (!val) {
          this.setDataValue("subjects", "[]");
        } else if (typeof val === "string") {
          this.setDataValue("subjects", val);
        } else {
          this.setDataValue("subjects", JSON.stringify(val));
        }
      },
    },
    totalMaxMarks: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    totalObtainedMarks: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    percentage: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    sgpa: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    division: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    resultStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Pass",
    },
    backSubjects: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    publishStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "published",
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    marksheetUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    marksheetName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    marksheetMimeType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    marksheetSize: {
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
    tableName: "result_records",
  }
);

ResultRecord.ResultRecord = ResultRecord;
module.exports = ResultRecord;