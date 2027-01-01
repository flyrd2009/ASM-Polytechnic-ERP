const express = require("express");
const crypto = require("crypto");
const { Op } = require("sequelize");
const router = express.Router();

const { sequelize, User, Student } = require("../models");
const { hashPassword } = require("../utils/password");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { formatStudentLoginId, formatParentLoginId } = require("../utils/loginId");
const { broadcastUpdate } = require("../utils/realtime");
const { normalizeBranchName } = require("../constants/branches");

const ALLOWED_STAFF_ROLES = new Set(["faculty", "accounts", "library", "admin"]);

function generateTempPassword() {
  const hex = crypto.randomBytes(4).toString("hex");
  return `Asm@${hex}A9`;
}

function normalizeStaffRole(raw) {
  const r = String(raw || "").trim().toLowerCase();
  if (["faculty", "teacher", "lecturer", "hod", "staff"].includes(r)) return "faculty";
  if (["accounts", "accountant", "finance"].includes(r)) return "accounts";
  if (["library", "librarian", "lib"].includes(r)) return "library";
  if (["admin", "administrator"].includes(r)) return "admin";
  return "";
}

function cleanEmail(val) {
  return String(val || "").trim().toLowerCase();
}

function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
}

router.use(requireAuth, requireRole("admin"));

// POST /api/admin/import/staff — Dry-run validation & single-transaction batch creation
router.post("/staff", async (req, res) => {
  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  const dryRun = Boolean(req.body?.dryRun);

  if (rawRows.length === 0) {
    return res.status(400).json({ error: "No staff rows provided." });
  }
  if (rawRows.length > 500) {
    return res.status(400).json({ error: "Maximum 500 rows per batch import." });
  }

  const candidateIds = rawRows.map((r) => String(r?.loginId || "").trim()).filter(Boolean);
  const candidateEmails = rawRows.map((r) => cleanEmail(r?.email)).filter(Boolean);

  const existingUsers = await User.findAll({
    where: {
      [Op.or]: [
        ...(candidateIds.length ? [{ loginId: { [Op.in]: candidateIds } }] : []),
        ...(candidateEmails.length ? [{ email: { [Op.in]: candidateEmails } }] : []),
      ],
    },
    attributes: ["loginId", "email"],
  });

  const existingLoginIds = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));
  const existingEmails = new Set(existingUsers.map((u) => String(u.email).toLowerCase()));
  const seenIds = new Set();
  const seenEmails = new Set();

  const evaluated = rawRows.map((row, idx) => {
    const rowNo = Number(row?.rowNo) || idx + 2;
    const loginId = String(row?.loginId || "").trim();
    const fullName = String(row?.fullName || "").trim();
    const role = normalizeStaffRole(row?.role);
    const email = cleanEmail(row?.email);
    const phone = String(row?.phone || "").replace(/\D/g, "");
    const designation = String(row?.designation || "").trim() || null;
    const rawDept = String(row?.department || "").trim();
    const department = normalizeBranchName(rawDept) || rawDept || null;
    const qualification = String(row?.qualification || "").trim() || null;
    const employmentType = String(row?.employmentType || "").trim() || "Permanent";
    const category = String(row?.category || "").trim() || "GEN";
    const joiningDate = String(row?.joiningDate || "").trim() || null;
    const address = String(row?.address || "").trim() || null;

    const issues = [];
    if (!loginId) issues.push("Missing Login ID");
    else if (existingLoginIds.has(loginId.toLowerCase())) issues.push("Duplicate Login ID in DB");
    else if (seenIds.has(loginId.toLowerCase())) issues.push("Duplicate Login ID in file");

    if (!fullName) issues.push("Missing Full Name");
    if (!role || !ALLOWED_STAFF_ROLES.has(role)) issues.push("Invalid Role (use faculty/accounts/library/admin)");

    if (!email || !isValidEmail(email)) issues.push("Invalid Email");
    else if (existingEmails.has(email)) issues.push("Duplicate Email in DB");
    else if (seenEmails.has(email)) issues.push("Duplicate Email in file");

    if (loginId) seenIds.add(loginId.toLowerCase());
    if (email) seenEmails.add(email);

    return {
      rowNo,
      loginId,
      fullName,
      role,
      email,
      phone: phone || null,
      designation,
      department,
      qualification,
      employmentType,
      category,
      joiningDate,
      address,
      valid: issues.length === 0,
      issues,
    };
  });

  const validRows = evaluated.filter((r) => r.valid);
  const invalidRows = evaluated.filter((r) => !r.valid);

  if (dryRun) {
    return res.status(200).json({
      dryRun: true,
      total: evaluated.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  if (validRows.length === 0) {
    return res.status(400).json({
      error: "No valid staff rows to import.",
      validCount: 0,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  // Hash temp passwords outside transaction to keep SQLite write lock tiny
  const prepared = [];
  for (const r of validRows) {
    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);
    prepared.push({ ...r, tempPassword, passwordHash });
  }

  const outcomes = [];
  await sequelize.transaction(async (t) => {
    for (const p of prepared) {
      await User.create(
        {
          loginId: p.loginId,
          fullName: p.fullName,
          role: p.role,
          email: p.email,
          phone: p.phone,
          passwordHash: p.passwordHash,
          status: "active",
          forcePasswordReset: true,
          designation: p.designation,
          department: p.department,
          qualification: p.qualification,
          employmentType: p.employmentType,
          category: p.category,
          joiningDate: p.joiningDate,
          address: p.address,
        },
        { transaction: t }
      );
      outcomes.push({
        "Login ID": p.loginId,
        "Full Name": p.fullName,
        Role: p.role,
        Email: p.email,
        Department: p.department || "",
        Status: "Created",
        "Temp Password": p.tempPassword,
        Error: "",
      });
    }
  });

  for (const bad of invalidRows) {
    outcomes.push({
      "Login ID": bad.loginId || "",
      "Full Name": bad.fullName || "",
      Role: bad.role || "",
      Email: bad.email || "",
      Department: bad.department || "",
      Status: "Skipped",
      "Temp Password": "",
      Error: bad.issues.join("; "),
    });
  }

  broadcastUpdate("User", { action: "bulk_created", count: prepared.length });
  return res.status(201).json({
    message: `Staff import complete: ${prepared.length} created, ${invalidRows.length} skipped.`,
    createdCount: prepared.length,
    failedCount: invalidRows.length,
    outcomes,
  });
});

// POST /api/admin/import/students — Dry-run validation & single-transaction batch creation
router.post("/students", async (req, res) => {
  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  const dryRun = Boolean(req.body?.dryRun);

  if (rawRows.length === 0) {
    return res.status(400).json({ error: "No student rows provided." });
  }
  if (rawRows.length > 500) {
    return res.status(400).json({ error: "Maximum 500 rows per batch import." });
  }

  // Resolve studentCode using YearASMBranchRollNo when blank or AUTO
  const prepped = rawRows.map((row, idx) => {
    const branch = normalizeBranchName(row?.branch);
    const batch = String(row?.batch || "2026-2029").trim();
    const batchYear = Number(String(batch).split("-")[0]) || new Date().getFullYear();
    const enrollmentNo = String(row?.enrollmentNo || "").trim();
    const explicitId = String(row?.studentCode || row?.loginId || "").trim();
    const rollNo = String(row?.rollNo || "").trim();
    const shouldAuto = !explicitId || explicitId.toUpperCase() === "AUTO";
    const studentCode = shouldAuto && branch
      ? formatStudentLoginId({ year: batchYear, branch, rollNo: rollNo || String(idx + 1) })
      : (explicitId || enrollmentNo);
    const parentLoginId = String(row?.parentLoginId || "").trim() || (studentCode ? formatParentLoginId(studentCode) : null);
    return { row, idx, branch, batch, batchYear, enrollmentNo, studentCode, parentLoginId };
  });

  const candidateEnrs = prepped.map((x) => x.enrollmentNo).filter(Boolean);
  const candidateLogins = prepped.map((x) => x.studentCode).filter(Boolean);

  const existingStudents = await Student.findAll({
    where: candidateEnrs.length ? { enrollmentNo: { [Op.in]: candidateEnrs } } : { enrollmentNo: "" },
    attributes: ["enrollmentNo"],
  });
  const existingUsers = await User.findAll({
    where: candidateLogins.length ? { loginId: { [Op.in]: candidateLogins } } : { loginId: "" },
    attributes: ["loginId"],
  });

  const dbEnrs = new Set(existingStudents.map((s) => String(s.enrollmentNo).toLowerCase()));
  const dbLogins = new Set(existingUsers.map((u) => String(u.loginId).toLowerCase()));
  const seenEnrs = new Set();
  const seenLogins = new Set();

  const evaluated = prepped.map(({ row, idx, branch, batch, batchYear, enrollmentNo, studentCode, parentLoginId: resolvedParentId }) => {
    const rowNo = Number(row?.rowNo) || idx + 2;
    const fullName = String(row?.fullName || "").trim();
    const currentSemester = Number(row?.semester || row?.currentSemester || 1);
    const safeSlug = studentCode.toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const rawEmail = cleanEmail(row?.email);
    const email = rawEmail && isValidEmail(rawEmail) ? rawEmail : (safeSlug ? `${safeSlug}@asmpolytechnic.edu.in` : "");

    const issues = [];
    if (!enrollmentNo) issues.push("Missing Enrollment No");
    else if (dbEnrs.has(enrollmentNo.toLowerCase())) issues.push("Duplicate Enrollment No in DB");
    else if (seenEnrs.has(enrollmentNo.toLowerCase())) issues.push("Duplicate Enrollment No in file");

    if (!studentCode) issues.push("Missing Student / Login ID");
    else if (dbLogins.has(studentCode.toLowerCase())) issues.push("Duplicate Login ID in DB");
    else if (seenLogins.has(studentCode.toLowerCase())) issues.push("Duplicate Login ID in file");

    if (!fullName) issues.push("Missing Full Name");
    if (!branch) issues.push(`Unknown Branch (${row?.branch || "blank"})`);
    if (!Number.isInteger(currentSemester) || currentSemester < 1 || currentSemester > 6) {
      issues.push("Semester must be 1-6");
    }
    if (!email) issues.push("Cannot determine email");

    if (enrollmentNo) seenEnrs.add(enrollmentNo.toLowerCase());
    if (studentCode) seenLogins.add(studentCode.toLowerCase());

    return {
      rowNo,
      enrollmentNo,
      studentCode,
      fullName,
      branch,
      currentSemester,
      email,
      phone: String(row?.phone || "").replace(/\D/g, "") || null,
      fatherName: String(row?.fatherName || "").trim() || null,
      guardianName: String(row?.guardianName || row?.fatherName || "").trim() || null,
      guardianPhone: String(row?.guardianPhone || row?.parentPhone || "").replace(/\D/g, "") || null,
        altMobileSelf: String(row?.altMobileSelf || row?.alt_mobile_self || "").replace(/\D/g, "").slice(0, 15) || null,
        altMobileParent: String(row?.altMobileParent || row?.alt_mobile_parent || "").replace(/\D/g, "").slice(0, 15) || null,
      category: String(row?.category || "").trim() || null,
      permanentAddress: String(row?.permanentAddress || row?.address || "").trim() || null,
      permanentPin: String(row?.permanentPin || "").trim() || null,
      communicationAddress: String(row?.communicationAddress || row?.address || "").trim() || null,
      communicationPin: String(row?.communicationPin || "").trim() || null,
      residenceType: String(row?.residenceType || "").trim() || null,
      batch,
      batchYear,
      yearSem: String(row?.yearSem || `Sem ${currentSemester}`).trim(),
      registrationDate: String(row?.registrationDate || "").trim() || null,
      parentLoginId: resolvedParentId || null,
      valid: issues.length === 0,
      issues,
    };
  });

  const validRows = evaluated.filter((r) => r.valid);
  const invalidRows = evaluated.filter((r) => !r.valid);

  if (dryRun) {
    return res.status(200).json({
      dryRun: true,
      total: evaluated.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  if (validRows.length === 0) {
    return res.status(400).json({
      error: "No valid student rows to import.",
      validCount: 0,
      invalidCount: invalidRows.length,
      rows: evaluated,
    });
  }

  const prepared = [];
  for (const r of validRows) {
    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);
    prepared.push({ ...r, tempPassword, passwordHash });
  }

  const outcomes = [];
  await sequelize.transaction(async (t) => {
    for (const p of prepared) {
      const user = await User.create(
        {
          loginId: p.studentCode,
          fullName: p.fullName,
          role: "student",
          email: p.email,
          phone: p.phone,
          passwordHash: p.passwordHash,
          status: "active",
          forcePasswordReset: true,
          category: p.category,
          address: p.permanentAddress,
        },
        { transaction: t }
      );
      await Student.create(
        {
          userId: user.id,
          enrollmentNo: p.enrollmentNo,
          studentCode: p.studentCode,
          branch: p.branch,
          batchYear: p.batchYear,
          currentSemester: p.currentSemester,
          fatherName: p.fatherName,
          guardianName: p.guardianName,
          guardianPhone: p.guardianPhone,
          address: p.permanentAddress,
          permanentAddress: p.permanentAddress,
          permanentPin: p.permanentPin,
          communicationAddress: p.communicationAddress,
          communicationPin: p.communicationPin,
          category: p.category,
          residenceType: p.residenceType,
          batch: p.batch,
          yearSem: p.yearSem,
          registrationDate: p.registrationDate,
          parentLoginId: p.parentLoginId,
          admissionStatus: "active",
        },
        { transaction: t }
      );
      outcomes.push({
        "Enrollment No": p.enrollmentNo,
        "Student ID": p.studentCode,
        "Full Name": p.fullName,
        Branch: p.branch,
        Semester: p.currentSemester,
        Status: "Created",
        "Temp Password": p.tempPassword,
        Error: "",
      });
    }
  });

  for (const bad of invalidRows) {
    outcomes.push({
      "Enrollment No": bad.enrollmentNo || "",
      "Student ID": bad.studentCode || "",
      "Full Name": bad.fullName || "",
      Branch: bad.branch || "",
      Semester: bad.currentSemester || "",
      Status: "Skipped",
      "Temp Password": "",
      Error: bad.issues.join("; "),
    });
  }

  broadcastUpdate("User", { action: "bulk_created", count: prepared.length });
  broadcastUpdate("Student", { action: "bulk_created", count: prepared.length });
  return res.status(201).json({
    message: `Student import complete: ${prepared.length} created, ${invalidRows.length} skipped.`,
    createdCount: prepared.length,
    failedCount: invalidRows.length,
    outcomes,
  });
});

module.exports = router;
