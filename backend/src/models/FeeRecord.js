const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const FeeRecord = sequelize.define("FeeRecord", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  studentId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: "student_id",
    references: {
      model: "Student",
      key: "id",
    },
  },
  feeType: {
    type: DataTypes.STRING, // e.g., "Tuition", "Library", "Exam", "Hostel"
    allowNull: false,
    field: "fee_type",
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  dueDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: "due_date",
  },
  paymentDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: "payment_date",
  },
  status: {
    type: DataTypes.ENUM("pending", "paid", "partial"),
    defaultValue: "pending",
  },
  transactionId: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "transaction_id",
  },
  receiptUrl: {
    type: DataTypes.STRING,
    allowNull: true,
    field: "receipt_url",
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

module.exports = { FeeRecord };