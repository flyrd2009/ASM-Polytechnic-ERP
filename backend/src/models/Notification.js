const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Notification = sequelize.define(
  "Notification",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    recipientUserId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    senderUserId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    type: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "general",
    },
    priority: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "normal",
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    voiceText: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    link: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    entityType: {
      type: DataTypes.STRING(60),
      allowNull: true,
    },
    entityId: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    readAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    underscored: true,
    freezeTableName: true,
    tableName: "Notification",
    indexes: [
      { fields: ["recipient_user_id", "is_read"] },
      { fields: ["recipient_user_id", "created_at"] },
    ],
  }
);

module.exports = Notification;