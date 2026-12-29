const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const LeaveApplication = sequelize.define("LeaveApplication", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: "user_id",
    references: {
      model: "User",
      key: "id",
    },
  },
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: "start_date",
  },
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: "end_date",
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM("pending", "approved", "rejected"),
    defaultValue: "pending",
  },
  adminRemarks: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: "admin_remarks",
  },
  processedById: {
    type: DataTypes.UUID,
    allowNull: true,
    field: "processed_by_id",
    references: {
      model: "User",
      key: "id",
    },
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: "created_at",
  },
  updatedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: "updated_at",
  },
}, {
  // Indexes removed - will be added via migrations to avoid sync issues
  indexes: [],
});

module.exports = { LeaveApplication };