const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

// Parent/guardian who may have multiple children enrolled
// Linked to User (role="parent") for login access
const Parent = sequelize.define("Parent", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true, // one Parent profile per parent login account
  },
  fullName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  phone: {
    type: DataTypes.STRING,
    allowNull: false, // primary contact - can be shared with students
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true,
    validate: { isEmail: true },
  },
  alternatePhone: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  occupation: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  relationToStudent: {
    // e.g. "Father", "Mother", "Guardian"
    type: DataTypes.STRING,
    allowNull: true,
  },
});

module.exports = { Parent };