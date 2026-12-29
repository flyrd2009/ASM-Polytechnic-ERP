const { DataTypes } = require("sequelize");

module.exports = (sequelize) => {
  const EnrollmentRequest = sequelize.define(
    "EnrollmentRequest",
    {
      token: { type: DataTypes.STRING, allowNull: false, unique: true },
      role: { type: DataTypes.STRING, allowNull: false }, // 'student' | 'faculty' | 'staff'
      status: { type: DataTypes.STRING, allowNull: false, defaultValue: "invited" }, // 'invited' | 'pending' | 'approved' | 'rejected'
      fullName: { type: DataTypes.STRING },
      email: { type: DataTypes.STRING },
      phone: { type: DataTypes.STRING },
      payload: { type: DataTypes.JSON, defaultValue: {} },
      createdUserId: { type: DataTypes.INTEGER },
      createdLoginId: { type: DataTypes.STRING },
      reviewedBy: { type: DataTypes.INTEGER },
      reviewedAt: { type: DataTypes.DATE },
    },
    { tableName: "enrollment_requests", underscored: true }
  );
  return EnrollmentRequest;
};