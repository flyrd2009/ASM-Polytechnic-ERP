const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Session = sequelize.define("Session", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  refreshTokenHash: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  // The hash of the refresh token that was active before the current one.
  // Present only right after a rotation — used to detect token replay, which
  // is the classic signal of a stolen session cookie.
  previousRefreshTokenHash: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // Per-session CSRF token, rotated on login/logout. Readable by the
  // frontend via a non-httpOnly cookie and sent back on a custom header for
  // every state-changing request. See middleware/csrf.js.
  csrfToken: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  deviceInfo: {
    type: DataTypes.STRING, // e.g. parsed User-Agent
    allowNull: true,
  },
  ip: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  lastActivityAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
});

module.exports = Session;
