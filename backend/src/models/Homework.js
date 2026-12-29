const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Homework = sequelize.define(
  "Homework",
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
    subject: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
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
    dueDate: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    attachments: {
      type: DataTypes.TEXT,
      allowNull: true,
      get() {
        const raw = this.getDataValue("attachments");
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
          this.setDataValue("attachments", "[]");
        } else if (typeof val === "string") {
          this.setDataValue("attachments", val);
        } else {
          this.setDataValue("attachments", JSON.stringify(val));
        }
      },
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
    tableName: "homeworks",
  }
);

Homework.Homework = Homework;
module.exports = Homework;