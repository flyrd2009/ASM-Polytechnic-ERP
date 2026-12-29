const { Session } = require("../models");
const { signAccessToken, signRefreshToken, hashToken } = require("../utils/token");
const {
  Parent,
  Student,
  User,
  ROLES,
  sequelize,
} = require("../models");
const { Op } = require("sequelize");
const LIKE_OP = require("../config/db").getDialect() === "postgres" ? Op.iLike : Op.like;
const { phoneMatch } = require("../utils/phone");
const { sendMail, otpEmailTemplate } = require("../utils/mailer");
const { hashPassword, generateTempPassword } = require("../utils/password");

// Create a parent profile and optionally link existing students
// Also creates a parent login account (role="parent")
async function createParent(req, res) {
  const {
    fullName,
    phone,
    email,
    alternatePhone,
    address,
    occupation,
    relationToStudent,
    loginId,
    studentIds, // array of existing student IDs to link
    studentProfiles, // array of new student profiles to create with this parent
  } = req.body;

  if (!fullName || !phone || !loginId) {
    return res.status(400).json({ error: "fullName, phone, and loginId are required." });
  }

  // Check uniqueness
  const existingUser = await User.findOne({
    where: { [Op.or]: [{ loginId }, { email: email?.toLowerCase() }].filter(Boolean) },
  });
  if (existingUser) {
    return res.status(409).json({ error: "Login ID or email already exists." });
  }
  if (await User.findOne({ where: phoneMatch(phone) })) {
    return res.status(409).json({ error: "Phone number already registered." });
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  const parent = await sequelize.transaction(async (t) => {
    // Create parent login account
    const newUser = await User.create(
      {
        loginId,
        email: email?.toLowerCase() || `${loginId}@parent.local`, // fallback for parents without email
        fullName,
        phone,
        role: "parent",
        passwordHash,
        status: "active",
        forcePasswordReset: true,
      },
      { transaction: t }
    );

    // Create parent profile
    const newParent = await Parent.create(
      {
        userId: newUser.id,
        fullName,
        phone,
        email: email?.toLowerCase() || null,
        alternatePhone,
        address,
        occupation,
        relationToStudent: relationToStudent || "Parent",
      },
      { transaction: t }
    );

    // Link existing students
    if (studentIds?.length) {
      await Student.update(
        { parentId: newParent.id },
        { where: { id: { [Op.in]: studentIds } }, transaction: t }
      );
    }

    // Create new student profiles linked to this parent
    if (studentProfiles?.length) {
      for (const sp of studentProfiles) {
        const { enrollmentNo, branch, batchYear, currentSemester, dateOfBirth, address: sAddress, guardianName, guardianPhone } = sp;
        if (!enrollmentNo || !branch || !batchYear) {
          throw new Error("Each student profile needs enrollmentNo, branch, and batchYear");
        }
        const existingEnrollment = await Student.findOne({ where: { enrollmentNo }, transaction: t });
        if (existingEnrollment) {
          throw new Error(`Enrollment number ${enrollmentNo} already in use`);
        }

        // Create student login account
        const studentUser = await User.create(
          {
            loginId: enrollmentNo,
            email: email?.toLowerCase() || `${enrollmentNo}@student.local`,
            fullName: guardianName || "Student",
            phone: guardianPhone || phone,
            role: "student",
            passwordHash: await hashPassword(generateTempPassword()),
            status: "active",
            forcePasswordReset: true,
          },
          { transaction: t }
        );

        await Student.create(
          {
            userId: studentUser.id,
            parentId: newParent.id,
            enrollmentNo,
            branch,
            batchYear: Number(batchYear),
            currentSemester: currentSemester ? Number(currentSemester) : 1,
            dateOfBirth: dateOfBirth || null,
            address: sAddress || null,
            guardianName: guardianName || fullName,
            guardianPhone: guardianPhone || phone,
          },
          { transaction: t }
        );
      }
    }

    return { parent: newParent, user: newUser };
  });

  // Send credentials (fire-and-forget)
  if (parent.user.email && !parent.user.email.endsWith("@parent.local")) {
    sendMail({
      to: parent.user.email,
      subject: "Your ASM Polytechnic ERP parent account",
      html: otpEmailTemplate(tempPassword, "account_created"),
    }).catch(() => {});
  }

  return res.status(201).json({
    message: `Parent account created for ${parent.parent.fullName}`,
    parent: { id: parent.parent.id, fullName: parent.parent.fullName, phone: parent.parent.phone },
    user: { id: parent.user.id, loginId: parent.user.loginId },
  });
}

// Get parent profile with linked children
async function getParent(req, res) {
  const parent = await Parent.findByPk(req.params.parentId, {
    include: [
      { model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "status", "photoUrl"], as: "user" },
      { model: Student, as: "children", include: [{ model: User, attributes: ["fullName", "loginId", "email", "status"] }] },
    ],
  });
  if (!parent) return res.status(404).json({ error: "Parent not found." });
  return res.status(200).json({ parent });
}

// List all parents with their children count
async function listParents(req, res) {
  const { search } = req.query;
  const where = {};
  if (search) {
    where[Op.or] = [
      { fullName: { [LIKE_OP]: `%${search}%` } },
      { phone: { [LIKE_OP]: `%${search}%` } },
      { email: { [LIKE_OP]: `%${search}%` } },
    ];
  }

  const parents = await Parent.findAll({
    where,
    include: [
      { model: User, attributes: ["fullName", "loginId", "email", "phone", "status"], as: "user" },
      { model: Student, as: "children", attributes: ["id"] }, // just count
    ],
    order: [["fullName", "ASC"]],
    limit: 100,
  });

  return res.status(200).json({
    parents: parents.map((p) => ({
      ...p.toJSON(),
      childrenCount: p.children?.length || 0,
    })),
  });
}

// Update parent profile
async function updateParent(req, res) {
  const parent = await Parent.findByPk(req.params.parentId, { include: [{ model: User, as: "user" }] });
  if (!parent) return res.status(404).json({ error: "Parent not found." });

  const { fullName, phone, email, alternatePhone, address, occupation, relationToStudent } = req.body;

  if (phone && phone !== parent.phone) {
    const taken = await User.findOne({ where: { [Op.and]: [phoneMatch(phone), { id: { [Op.ne]: parent.userId } }] } });
    if (taken) return res.status(409).json({ error: "Phone already registered to another account." });
  }
  if (email && email.toLowerCase() !== parent.email) {
    const taken = await User.findOne({ where: { email: email.toLowerCase(), id: { [Op.ne]: parent.userId } } });
    if (taken) return res.status(409).json({ error: "Email already in use." });
  }

  const updates = {};
  if (fullName !== undefined) updates.fullName = fullName;
  if (phone !== undefined) updates.phone = phone;
  if (email !== undefined) updates.email = email.toLowerCase();
  if (alternatePhone !== undefined) updates.alternatePhone = alternatePhone;
  if (address !== undefined) updates.address = address;
  if (occupation !== undefined) updates.occupation = occupation;
  if (relationToStudent !== undefined) updates.relationToStudent = relationToStudent;

  await parent.update(updates);

  // Also update linked User account
  const userUpdates = {};
  if (fullName !== undefined) userUpdates.fullName = fullName;
  if (phone !== undefined) userUpdates.phone = phone;
  if (email !== undefined) userUpdates.email = email.toLowerCase();
  if (Object.keys(userUpdates).length) {
    await parent.user.update(userUpdates);
  }

  return res.status(200).json({ message: "Parent profile updated.", parent });
}

// Link existing students to a parent
async function linkStudents(req, res) {
  const parent = await Parent.findByPk(req.params.parentId);
  if (!parent) return res.status(404).json({ error: "Parent not found." });

  const { studentIds } = req.body;
  if (!studentIds?.length) return res.status(400).json({ error: "studentIds array required." });

  await Student.update({ parentId: parent.id }, { where: { id: { [Op.in]: studentIds } } });

  return res.status(200).json({ message: `${studentIds.length} student(s) linked to parent.` });
}

// Unlink students from a parent
async function unlinkStudents(req, res) {
  const parent = await Parent.findByPk(req.params.parentId);
  if (!parent) return res.status(404).json({ error: "Parent not found." });

  const { studentIds } = req.body;
  if (!studentIds?.length) return res.status(400).json({ error: "studentIds array required." });

  await Student.update({ parentId: null }, { where: { id: { [Op.in]: studentIds }, parentId: parent.id } });

  return res.status(200).json({ message: `${studentIds.length} student(s) unlinked from parent.` });
}

// Delete parent (unlinks children, keeps student accounts)
async function deleteParent(req, res) {
  const parent = await Parent.findByPk(req.params.parentId, { include: [{ model: User, as: "user" }] });
  if (!parent) return res.status(404).json({ error: "Parent not found." });

  const deletedName = parent.fullName;

  await sequelize.transaction(async (t) => {
    await Student.update({ parentId: null }, { where: { parentId: parent.id }, transaction: t });
    await parent.destroy({ transaction: t });
    await parent.user.destroy({ transaction: t });
  });

  return res.status(200).json({ message: `${deletedName}'s parent profile deleted. Children unlinked.` });
}

// Bulk create students (for admin - enroll multiple at once)
async function bulkCreateStudents(req, res) {
  const { students } = req.body; // array of student objects
  if (!students?.length) return res.status(400).json({ error: "students array required." });

  const results = { created: [], failed: [] };

  for (const s of students) {
    try {
      const { enrollmentNo, branch, batchYear, currentSemester, dateOfBirth, address, guardianName, guardianPhone, fullName, email, phone, loginId, parentId } = s;

      if (!enrollmentNo || !branch || !batchYear || !fullName || !loginId) {
        results.failed.push({ student: s, error: "Missing required fields" });
        continue;
      }

      const existingEnrollment = await Student.findOne({ where: { enrollmentNo } });
      if (existingEnrollment) {
        results.failed.push({ student: s, error: "Enrollment number already in use" });
        continue;
      }

      const existingUser = await User.findOne({ where: { [Op.or]: [{ loginId }, { email: email?.toLowerCase() }].filter(Boolean) } });
      if (existingUser) {
        results.failed.push({ student: s, error: "Login ID or email already exists" });
        continue;
      }
      if (phone && (await User.findOne({ where: phoneMatch(phone) }))) {
        results.failed.push({ student: s, error: "Phone already registered" });
        continue;
      }

      const tempPassword = generateTempPassword();
      const passwordHash = await hashPassword(tempPassword);

      await sequelize.transaction(async (t) => {
        const newUser = await User.create(
          {
            loginId,
            email: email?.toLowerCase() || `${enrollmentNo}@student.local`,
            fullName,
            phone: phone || guardianPhone || null,
            role: "student",
            passwordHash,
            status: "active",
            forcePasswordReset: true,
          },
          { transaction: t }
        );

        await Student.create(
          {
            userId: newUser.id,
            parentId: parentId || null,
            enrollmentNo,
            branch,
            batchYear: Number(batchYear),
            currentSemester: currentSemester ? Number(currentSemester) : 1,
            dateOfBirth: dateOfBirth || null,
            address: address || null,
            guardianName: guardianName || null,
            guardianPhone: guardianPhone || phone || null,
          },
          { transaction: t }
        );

        results.created.push({ enrollmentNo, userId: newUser.id, tempPassword });
      });
    } catch (err) {
      results.failed.push({ student: s, error: err.message });
    }
  }

  return res.status(201).json({
    message: `Bulk enrollment complete: ${results.created.length} created, ${results.failed.length} failed.`,
    results,
  });
}

// Bulk update students (semester promotion, batch updates, etc.)
async function bulkUpdateStudents(req, res) {
  const { studentIds, updates } = req.body;
  if (!studentIds?.length) return res.status(400).json({ error: "studentIds array required." });
  if (!updates || Object.keys(updates).length === 0) return res.status(400).json({ error: "updates object required." });

  const allowedFields = ["branch", "batchYear", "currentSemester", "admissionStatus", "dateOfBirth", "address", "guardianName", "guardianPhone"];
  const filteredUpdates = {};
  for (const key of allowedFields) {
    if (updates[key] !== undefined) filteredUpdates[key] = updates[key];
  }
  if (Object.keys(filteredUpdates).length === 0) {
    return res.status(400).json({ error: "No valid fields to update." });
  }

  const [affectedCount] = await Student.update(filteredUpdates, { where: { id: { [Op.in]: studentIds } } });

  return res.status(200).json({ message: `${affectedCount} student(s) updated.`, updatedCount: affectedCount });
}

// Get all students linked to a parent (for parent portal)
async function getMyChildren(req, res) {
  // req.user.sub is the parent's userId
  const parent = await Parent.findOne({ where: { userId: req.user.sub } });
  if (!parent) return res.status(404).json({ error: "No parent profile found for this account." });

  const children = await Student.findAll({
    where: { parentId: parent.id },
    include: [
      { model: User, attributes: ["fullName", "loginId", "email", "phone", "status", "photoUrl"] },
    ],
    order: [["enrollmentNo", "ASC"]],
  });

  return res.status(200).json({ children });
}

// Parent selects a child to act on behalf of (impersonation for viewing)
async function selectChild(req, res) {
  const parent = await Parent.findOne({ where: { userId: req.user.sub } });
  if (!parent) return res.status(404).json({ error: "No parent profile found." });

  const { childId } = req.body;
  const child = await Student.findOne({
    where: { id: childId, parentId: parent.id },
    include: [{ model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "role", "status", "photoUrl"] }],
  });
  if (!child) return res.status(404).json({ error: "Child not found or not linked to you." });

  const childUser = child.User;
  const refreshToken = signRefreshToken(childUser);
  const refreshHash = hashToken(refreshToken);
  const accessToken = signAccessToken(childUser);

  try {
    // SINGLE_SESSION_ENFORCED: invalidate all previous sessions for this user across all roles
await Session.update({ isActive: false }, { where: { userId: user.id, isActive: true } });
await Session.create({
      userId: childUser.id,
      refreshTokenHash: refreshHash,
      previousRefreshTokenHash: null,
      deviceInfo: (req.headers["user-agent"] || "Parent Portal Switch").slice(0, 255),
      ipAddress: req.ip || null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  } catch (e) {
    console.warn("[Parent selectChild] Session log skipped:", e.message);
  }

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(200).json({
    message: `Now viewing as ${childUser.fullName}`,
    accessToken,
    user: {
      id: childUser.id,
      fullName: childUser.fullName,
      loginId: childUser.loginId,
      email: childUser.email,
      phone: childUser.phone,
      role: childUser.role || "student",
      status: childUser.status,
      photoUrl: childUser.photoUrl,
      impersonatedBy: req.user.sub,
    },
    child: { id: child.id, enrollmentNo: child.enrollmentNo, user: childUser },
  });
}

// Parent views full details of a linked child (profile, documents, certificate requests)
async function getChildDetails(req, res) {
  const parent = await Parent.findOne({ where: { userId: req.user.sub } });
  if (!parent) return res.status(404).json({ error: "No parent profile found." });

  const { childId } = req.params;
  const child = await Student.findOne({
    where: { id: childId, parentId: parent.id },
    include: [
      { model: User, attributes: ["id", "fullName", "loginId", "email", "phone", "status", "lockedUntil", "photoUrl"] },
      { model: StudentDocument },
      { model: CertificateRequest },
    ],
  });
  if (!child) return res.status(404).json({ error: "Child not found or not linked to you." });

  return res.status(200).json({ child });
}

module.exports = {
  createParent,
  getParent,
  listParents,
  updateParent,
  linkStudents,
  unlinkStudents,
  deleteParent,
  bulkCreateStudents,
  bulkUpdateStudents,
  getMyChildren,
  selectChild,
  getChildDetails,
};