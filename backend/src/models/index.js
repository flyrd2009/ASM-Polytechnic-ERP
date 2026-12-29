const sequelize = require("../config/db");
const { MessageThread, DirectMessage } = require("./MessageThread");
const { User, ROLES } = require("./User");
const Session = require("./Session");
const OtpVerification = require("./OtpVerification");
const SecuritySetting = require("./SecuritySetting");
const PasswordHistory = require("./PasswordHistory");
const LoginAttempt = require("./LoginAttempt");
const { Student, BRANCHES } = require("./Student");
const { StudentDocument, DOC_TYPES } = require("./StudentDocument");
const { CertificateRequest, CERT_TYPES } = require("./CertificateRequest");
const { AttendanceRecord, ATTENDANCE_STATUSES } = require("./AttendanceRecord");
const { Announcement } = require("./Announcement");
const PushSubscription = require("./PushSubscription");
const { Homework } = require("./Homework");
const { LeaveApplication } = require("./LeaveApplication");
const { FeeRecord } = require("./FeeRecord");
const { ExpenseRecord, SalaryRecord, FeeAdjustment, BankReconciliation, EXPENSE_CATEGORIES, ADJUSTMENT_TYPES } = require("./FinanceOps");
const { Parent } = require("./Parent");
const CalendarEvent = require("./CalendarEvent");
const GalleryPhoto = require("./GalleryPhoto");
const PerformanceRecord = require("./PerformanceRecord");
const ResultRecord = require("./ResultRecord");
const SyllabusItem = require("./SyllabusItem");
const LibraryBook = require("./LibraryBook");
const LibraryIssue = require("./LibraryIssue");
const { Department, Subject, FacultyAssignment, SUBJECT_TYPES } = require("./SubjectOps");
const { LibraryPolicy, LibraryCategory, LibraryRenewalLog, LibraryFineRecord, LibraryLostBook } = require("./LibraryOps");
const QrLoginSession = require("./QrLoginSession");
const AuditLog = require("./AuditLog");
const Timetable = require("./Timetable");
const { Complaint, COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } = require("./Complaint");
const { ApprovalRequest, APPROVAL_TYPES } = require("./ApprovalRequest");
const Notification = require("./Notification");

User.hasMany(Session, { foreignKey: "userId" });
Session.belongsTo(User, { foreignKey: "userId" });

User.hasMany(QrLoginSession, { foreignKey: "userId", as: "qrLoginSessions" });
QrLoginSession.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(OtpVerification, { foreignKey: "userId" });
OtpVerification.belongsTo(User, { foreignKey: "userId" });

User.hasMany(PasswordHistory, { foreignKey: "userId" });
PasswordHistory.belongsTo(User, { foreignKey: "userId" });

User.hasMany(LoginAttempt, { foreignKey: "userId" });
LoginAttempt.belongsTo(User, { foreignKey: "userId" });

User.hasOne(Student, { foreignKey: "userId" });
Student.belongsTo(User, { foreignKey: "userId" });

// Parent relationships
User.hasOne(Parent, { foreignKey: "userId", as: "parentProfile" });
Parent.belongsTo(User, { foreignKey: "userId", as: "user" });

Parent.hasMany(Student, { foreignKey: "parentId", as: "children" });
Student.belongsTo(Parent, { foreignKey: "parentId", as: "parent" });

Student.hasMany(StudentDocument, { foreignKey: "studentId" });
StudentDocument.belongsTo(Student, { foreignKey: "studentId" });

Student.hasMany(CertificateRequest, { foreignKey: "studentId" });
CertificateRequest.belongsTo(Student, { foreignKey: "studentId" });

Student.hasMany(AttendanceRecord, { foreignKey: "studentId" });
AttendanceRecord.belongsTo(Student, { foreignKey: "studentId" });

User.hasMany(Announcement, { foreignKey: "postedByUserId", as: "announcements" });
Announcement.belongsTo(User, { foreignKey: "postedByUserId", as: "postedBy" });

User.hasMany(Homework, { foreignKey: "postedByUserId", as: "homeworks" });
Homework.belongsTo(User, { foreignKey: "postedByUserId", as: "postedBy" });

User.hasMany(LeaveApplication, { foreignKey: "userId", as: "leaveRequests" });
LeaveApplication.belongsTo(User, { foreignKey: "userId", as: "user" });

Student.hasMany(FeeRecord, { foreignKey: "studentId", as: "feeRecords" });
FeeRecord.belongsTo(Student, { foreignKey: "studentId", as: "student" });

// Library relationships
if (!LibraryBook.associations.issues) {
  LibraryBook.hasMany(LibraryIssue, { foreignKey: "bookId", as: "issues" });
  LibraryIssue.belongsTo(LibraryBook, { foreignKey: "bookId", as: "book" });
}

// Notification relationships (strictly per recipient user)
User.hasMany(Notification, { foreignKey: "recipientUserId", as: "notifications", onDelete: "CASCADE" });
Notification.belongsTo(User, { foreignKey: "recipientUserId", as: "recipient" });

module.exports = {
  MessageThread,
  DirectMessage,
  ExpenseRecord,
  SalaryRecord,
  FeeAdjustment,
  BankReconciliation,
  EXPENSE_CATEGORIES,
  ADJUSTMENT_TYPES,
  Department,
  Subject,
  FacultyAssignment,
  SUBJECT_TYPES,
  sequelize,
  User,
  ROLES,
  Session,
  OtpVerification,
  SecuritySetting,
  PasswordHistory,
  LoginAttempt,
  Student,
  BRANCHES,
  StudentDocument,
  DOC_TYPES,
  CertificateRequest,
  CERT_TYPES,
  AttendanceRecord,
  ATTENDANCE_STATUSES,
  Announcement,
  PushSubscription,
  Homework,
  LeaveApplication,
  FeeRecord,
  Parent,
  CalendarEvent,
  GalleryPhoto,
  PerformanceRecord,
  ResultRecord,
  SyllabusItem,
  LibraryBook,
  LibraryIssue,
  LibraryPolicy,
  LibraryCategory,
  LibraryRenewalLog,
  LibraryFineRecord,
  LibraryLostBook,
  QrLoginSession,
  AuditLog,
  Timetable,
  Complaint,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  ApprovalRequest,
  APPROVAL_TYPES,
  Notification,
};
