const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const LibraryIssue = sequelize.define(
  "LibraryIssue",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    bookId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    accessionNo: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bookTitle: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bookType: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    borrowerUserId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    studentId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    borrowerLoginId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    borrowerEnrollmentNo: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    borrowerName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    borrowerRole: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "student",
    },
    issueDate: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    dueDate: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    returnDate: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "issued",
    },
    fineAmount: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    issueRemarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    returnRemarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    issuedBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    issuedByName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    receivedBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    receivedByName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: "library_issues",
  }
);

LibraryIssue.LibraryIssue = LibraryIssue;
module.exports = LibraryIssue;