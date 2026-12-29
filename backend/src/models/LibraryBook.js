const { DataTypes } = require("sequelize");
const db = require("../config/db");
const sequelize = db.sequelize || db;

const LibraryBook = sequelize.define(
  "LibraryBook",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    accessionNo: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    author: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bookType: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "TEXT BOOK",
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    publisher: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    isbn: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    edition: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    branch: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: { min: 1, max: 6 },
    },
    rackLocation: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    totalCopies: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: { min: 1 },
    },
    availableCopies: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: { min: 0 },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    addedBy: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    addedByName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: "library_books",
  }
);

LibraryBook.LibraryBook = LibraryBook;
module.exports = LibraryBook;