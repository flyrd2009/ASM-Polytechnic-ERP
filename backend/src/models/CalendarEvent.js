const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const CalendarEvent = sequelize.define(
  "CalendarEvent",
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
    category: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Academic",
    },
    eventDate: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    endDate: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    academicYear: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: "2026-27",
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    fileUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    fileName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    fileMimeType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    fileSize: {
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
    tableName: "calendar_events",
  }
);

CalendarEvent.CalendarEvent = CalendarEvent;
module.exports = CalendarEvent;