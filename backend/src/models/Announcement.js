const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Announcement = sequelize.define("Announcement", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  body: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  category: {
    type: DataTypes.ENUM("general", "academic", "examination", "fees", "event"),
    defaultValue: "general",
    field: "category",
  },
  targetRole: {
    type: DataTypes.ENUM("all", "student", "faculty", "parent", "admin"),
    defaultValue: "all",
    field: "targetRole", // Migration created this as camelCase
  },
  targetYear: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: null,
  },
  targetBranch: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: null,
  },
  targetSemester: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: null,
  },
  postedByUserId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: "posted_by_user_id",
    references: {
      model: "User",
      key: "id",
    },
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: "created_at", // Sequelize default timestamp column (snake_case in DB)
  },
  updatedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: "updated_at", // Sequelize default timestamp column (snake_case in DB)
  },
}, {
  // Indexes removed - will be added via migrations to avoid sync issues
  // with mixed camelCase/snake_case column naming in existing database
  indexes: [],
});

module.exports = { Announcement };