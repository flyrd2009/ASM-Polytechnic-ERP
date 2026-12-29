const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const SyllabusItem = sequelize.define(
  "SyllabusItem",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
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
    syllabusType: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Full Semester Syllabus",
    },
    subjectCode: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    academicYear: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "2026-27",
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    fileUrl: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    fileName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    fileMimeType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    uploadedBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    uploadedByName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: "syllabus_items",
  }
);

SyllabusItem.SyllabusItem = SyllabusItem;
module.exports = SyllabusItem;