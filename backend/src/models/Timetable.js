const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Timetable = sequelize.define(
  "Timetable",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    branch: {
      type: DataTypes.STRING(160),
      allowNull: false,
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 6 },
    },
    academicSession: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "academic_session",
    },
    effectiveFrom: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      field: "effective_from",
    },
    publishStatus: {
      type: DataTypes.ENUM("draft", "published", "archived"),
      defaultValue: "draft",
      allowNull: false,
      field: "publish_status",
    },
    fileUrl: {
      type: DataTypes.STRING(300),
      allowNull: true,
      field: "file_url",
    },
    fileName: {
      type: DataTypes.STRING(220),
      allowNull: true,
      field: "file_name",
    },
    scheduleJson: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "schedule_json",
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    uploadedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "uploaded_by_id",
    },
    uploadedByName: {
      type: DataTypes.STRING(160),
      allowNull: true,
      field: "uploaded_by_name",
    },
    uploadedByRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "uploaded_by_role",
    },
    publishedById: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "published_by_id",
    },
    publishedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "published_at",
    },
  },
  {
    tableName: "timetables",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["branch", "semester", "publish_status"] },
      { fields: ["publish_status"] },
    ],
  }
);

module.exports = Timetable;