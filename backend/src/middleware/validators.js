const { body, validationResult } = require("express-validator");

const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: "Validation failed",
      details: errors.array().map(err => err.msg)
    });
  }
  next();
};

const validators = {
  homework: [
    body("title").trim().notEmpty().withMessage("Title is required").escape(),
    body("description").trim().notEmpty().withMessage("Description is required").escape(),
    body("dueDate").isISO8601().withMessage("Valid due date is required"),
    body("branch").trim().notEmpty().withMessage("Branch, required").escape(),
    body("semester").isInt({ min: 1, max: 8 }).withMessage("Semester must be between 1 and 8"),
    body("subject").trim().notEmpty().withMessage("Subject is required").escape(),
    body("attachmentUrl").optional().isURL().withMessage("Attachment must be a valid URL"),
  ],
  leave: [
    body("startDate").isDate().withMessage("Valid start date is required"),
    body("endDate").isDate().withMessage("Valid end date is required"),
    body("reason").trim().notEmpty().withMessage("Reason is required").escape(),
  ],
  fee: [
    body("studentId").isUUID().withMessage("Valid Student ID is required"),
    body("feeType").optional().trim().isLength({ max: 120 }).withMessage("Fee type is too long"),
    body("paymentMode").optional().trim().isLength({ max: 120 }).withMessage("Payment mode is too long"),
    body("amount").optional().isFloat({ min: 0.01 }).withMessage("Amount must be greater than 0"),
    body("amountPaid").optional().isFloat({ min: 0.01 }).withMessage("Amount paid must be greater than 0"),
    body().custom((val) => {
      const raw = val && val.amount !== undefined ? val.amount : val && val.amountPaid;
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) throw new Error("Amount must be greater than 0");
      return true;
    }),
    body("dueDate").optional({ checkFalsy: true }).isDate().withMessage("Valid due date is required"),
    body("status").optional().isIn(["pending", "paid", "partial"]).withMessage("Invalid fee status"),
    body("receiptNo").optional().trim().isLength({ max: 80 }),
    body("remarks").optional().trim().isLength({ max: 300 }),
  ],
};

const validateLogin = [
  body("identifier").trim().notEmpty().withMessage("Identifier is required"),
  body("password").notEmpty().withMessage("Password is required"),
  validateRequest,
];

const validateForgotPassword = [
  body("identifier").trim().notEmpty().withMessage("Identifier is required"),
  body("channel").optional().isIn(["email", "mobile", "both"]).withMessage("Invalid channel"),
  validateRequest,
];

const validateResetPassword = [
  body("userId").isUUID().withMessage("Valid User ID is required"),
  body("otp").trim().notEmpty().withMessage("OTP is required"),
  body("newPassword").notEmpty().withMessage("New password is required"),
  validateRequest,
];

const validateOtpLoginRequest = [
  body("identifier").trim().notEmpty().withMessage("Identifier is required"),
  body("channel").optional().isIn(["email", "mobile", "both"]).withMessage("Invalid channel"),
  validateRequest,
];

const validateOtpLoginVerify = [
  body("identifier").trim().notEmpty().withMessage("Identifier is required"),
  body("otp").trim().notEmpty().withMessage("OTP is required"),
  body("channel").optional().isIn(["email", "mobile", "both"]).withMessage("Invalid channel"),
  validateRequest,
];

const validateChangePassword = [
  body("currentPassword").notEmpty().withMessage("Current password is required"),
  body("newPassword").notEmpty().withMessage("New password is required"),
  validateRequest,
];

const validateCreateUser = [
  body("loginId").trim().notEmpty().withMessage("Login ID is required").escape(),
  body("email").trim().notEmpty().withMessage("Email is required").isEmail().withMessage("Invalid email format").normalizeEmail(),
  body("fullName").trim().notEmpty().withMessage("Full name is required").escape(),
  body("password").optional().notEmpty().withMessage("Password cannot be empty if provided"),
  body("role").isIn(["admin", "faculty", "student", "parent", "accounts", "library"]).withMessage("Invalid role"),
  validateRequest,
];

const validateUpdateUser = [
  body("email").optional().trim().isEmail().withMessage("Invalid email format").normalizeEmail(),
  body("fullName").optional().trim().escape(),
  body("role").optional().isIn(["admin", "faculty", "student", "parent", "accounts", "library"]).withMessage("Invalid role"),
  validateRequest,
];

const validateCreateStudentProfile = [
  body("userId").isUUID().withMessage("Valid User ID is required"),
  body("enrollmentNo").trim().notEmpty().withMessage("Enrollment number is required").escape(),
  body("branch").isIn(require("../models/Student").BRANCHES).withMessage("Invalid branch"),
  body("batchYear").isInt({ min: 1900, max: 2100 }).withMessage("Valid batch year is required"),
  body("currentSemester").isInt({ min: 1, max: 8 }).withMessage("Semester must be between 1 and 8"),
  validateRequest,
];

const validateMarkAttendance = [
  body("date").isDate().withMessage("Valid date is required"),
  body("records").isArray({ min: 1 }).withMessage("Records array cannot be empty"),
  body("records.*.studentId").isUUID().withMessage("Valid studentId required for each record"),
  body("records.*.status").isIn(["present", "absent", "leave", "holiday"]).withMessage("Invalid status"),
  validateRequest,
];

const validateCreateParent = [
  body("fullName").trim().notEmpty().withMessage("Full name is required").escape(),
  body("phone").trim().notEmpty().withMessage("Phone is required"),
  body("loginId").trim().notEmpty().withMessage("Login ID is required").escape(),
  body("email").optional().trim().isEmail().withMessage("Invalid email format").normalizeEmail(),
  body("alternatePhone").optional().trim(),
  body("address").optional().trim(),
  body("occupation").optional().trim(),
  body("relationToStudent").optional().trim(),
  body("studentIds").optional().isArray(),
  body("studentProfiles").optional().isArray(),
  validateRequest,
];

const validateUpdateParent = [
  body("fullName").optional().trim().escape(),
  body("phone").optional().trim(),
  body("email").optional().trim().isEmail().withMessage("Invalid email format").normalizeEmail(),
  body("alternatePhone").optional().trim(),
  body("address").optional().trim(),
  body("occupation").optional().trim(),
  body("relationToStudent").optional().trim(),
  validateRequest,
];

const validateBulkCreateStudents = [
  body("students").isArray({ min: 1 }).withMessage("At least one student is required"),
  body("students.*.enrollmentNo").trim().notEmpty().withMessage("Enrollment number is required"),
  body("students.*.fullName").trim().notEmpty().withMessage("Full name is required"),
  body("students.*.loginId").trim().notEmpty().withMessage("Login ID is required"),
  body("students.*.branch").trim().notEmpty().withMessage("Branch is required"),
  body("students.*.batchYear").isInt({ min: 1900, max: 2100 }).withMessage("Valid batch year required"),
  body("students.*.currentSemester").optional().isInt({ min: 1, max: 8 }),
  body("students.*.email").optional().trim().isEmail(),
  body("students.*.phone").optional().trim(),
  body("students.*.dateOfBirth").optional().isDate(),
  body("students.*.address").optional().trim(),
  body("students.*.guardianName").optional().trim(),
  body("students.*.guardianPhone").optional().trim(),
  body("students.*.parentId").optional().isUUID(),
  validateRequest,
];

const validateBulkUpdateStudents = [
  body("studentIds").isArray({ min: 1 }).withMessage("At least one student ID required"),
  body("studentIds.*").isUUID().withMessage("Valid student UUID required"),
  body("updates").isObject().withMessage("Updates object required"),
  body("updates.branch").optional().trim(),
  body("updates.batchYear").optional().isInt({ min: 1900, max: 2100 }),
  body("updates.currentSemester").optional().isInt({ min: 1, max: 8 }),
  body("updates.admissionStatus").optional().isIn(["active", "on_leave", "graduated", "dropped_out"]),
  body("updates.dateOfBirth").optional().isDate(),
  body("updates.address").optional().trim(),
  body("updates.guardianName").optional().trim(),
  body("updates.guardianPhone").optional().trim(),
  validateRequest,
];

const validateRecoverUsername = [
  body("identifier").trim().notEmpty().withMessage("Identifier is required"),
  body("channel").optional().isIn(["email", "mobile", "both"]).withMessage("Invalid channel"),
  validateRequest,
];

module.exports = {
  validators,
  validateRequest,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateOtpLoginRequest,
  validateOtpLoginVerify,
  validateChangePassword,
  validateCreateUser,
  validateUpdateUser,
  validateCreateStudentProfile,
  validateMarkAttendance,
  validateCreateParent,
  validateUpdateParent,
  validateBulkCreateStudents,
  validateBulkUpdateStudents,
  validateRecoverUsername,
};
