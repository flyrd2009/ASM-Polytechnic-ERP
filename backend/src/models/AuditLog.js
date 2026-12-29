const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const AuditLog = sequelize.define(
  "AuditLog",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    actorId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "actor_id",
    },
    actorLoginId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "actor_login_id",
    },
    actorRole: {
      type: DataTypes.STRING(40),
      allowNull: true,
      field: "actor_role",
    },
    actorSubRole: {
      type: DataTypes.STRING(60),
      allowNull: true,
      field: "actor_sub_role",
    },
    action: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    resource: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    resourceId: {
      type: DataTypes.STRING(120),
      allowNull: true,
      field: "resource_id",
    },
    detailsJson: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "details_json",
    },
    ip: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    userAgent: {
      type: DataTypes.STRING(400),
      allowNull: true,
      field: "user_agent",
    },
  },
  {
    tableName: "audit_logs",
    underscored: true,
    timestamps: true,
    updatedAt: false,
    indexes: [
      { fields: ["actor_id"] },
      { fields: ["resource", "resource_id"] },
      { fields: ["action"] },
      { fields: ["created_at"] },
    ],
  }
);

module.exports = AuditLog;
