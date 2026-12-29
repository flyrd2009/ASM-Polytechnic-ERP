const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const QrLoginSession = sequelize.define(
  "QrLoginSession",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tokenHash: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: "token_hash",
    },
    pairCode: {
      type: DataTypes.STRING(12),
      allowNull: false,
      field: "pair_code",
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "consumed", "cancelled", "expired"),
      defaultValue: "pending",
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "user_id",
    },
    requesterIp: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "requester_ip",
    },
    requesterUa: {
      type: DataTypes.STRING(500),
      allowNull: true,
      field: "requester_ua",
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "expires_at",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
    consumedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "consumed_at",
    },
  },
  {
    tableName: "qr_login_sessions",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["pair_code", "status"] },
      { fields: ["expires_at"] },
    ],
  }
);

module.exports = QrLoginSession;
