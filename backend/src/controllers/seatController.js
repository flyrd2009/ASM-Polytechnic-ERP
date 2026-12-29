const crypto = require("crypto");
const { Op } = require("sequelize");
const { sequelize, User, Session, OtpVerification, PushSubscription, Department } = require("../models");
const { hashPassword } = require("../utils/password");
const { logAudit } = require("../utils/audit");
const { broadcastUpdate } = require("../utils/realtime");
const { sendMail, otpEmailTemplate } = require("../utils/mailer");
const { sendWhatsAppMessage } = require("../utils/whatsapp");
const { extractBranchShortCode } = require("../utils/loginId");

const nowSql = () => new Date().toISOString().replace("T", " ").replace("Z", " +00:00");
const dateTag = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");

async function archiveHolder(req, user, { reason = "Resignation / offboard", handoverNotes = null, replacedByUserId = null, replacedByName = null, transaction }) {
  const shortId = crypto.randomBytes(2).toString("hex");
  const stamp = dateTag();
  const seatCode = String(user.seatCode || user.originalLoginId || user.loginId).toUpperCase();
  const before = {
    id: user.id,
    loginId: user.loginId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    subRole: user.subRole,
    department: user.department,
    status: user.status,
  };

  const origLogin = user.originalLoginId || user.loginId;
  const origEmail = user.originalEmail || user.email;
  const origPhone = user.originalPhone || user.phone || null;

  await user.update(
    {
      originalLoginId: origLogin,
      originalEmail: origEmail,
      originalPhone: origPhone,
      seatCode,
      loginId: `${seatCode}__OFF_${stamp}_${shortId}`,
      email: `off.${stamp}.${shortId}@archived.asmp.ac.in`,
      phone: null,
      status: "disabled",
      isArchived: true,
      offboardedAt: new Date(),
      offboardedByUserId: req.user?.sub || null,
      offboardedByName: req.user?.fullName || req.user?.loginId || "Admin",
      offboardReason: String(reason || "Offboarded").slice(0, 500),
      handoverNotes: handoverNotes ? String(handoverNotes).slice(0, 1000) : null,
      replacedByUserId: replacedByUserId || null,
    },
    { transaction }
  );

  // Revoke active sessions, OTPs, and push subscriptions immediately
  await Promise.all([
    Session ? Session.update({ isActive: false }, { where: { userId: user.id }, transaction }) : Promise.resolve(),
    OtpVerification ? OtpVerification.update({ consumed: true }, { where: { userId: user.id, consumed: false }, transaction }) : Promise.resolve(),
    PushSubscription ? PushSubscription.destroy({ where: { userId: user.id }, transaction }).catch(() => {}) : Promise.resolve(),
  ]);

  const ts = nowSql();
  await sequelize.query(
    `UPDATE "seat_tenures"
     SET "status" = 'ended',
         "ended_at" = ?,
         "end_reason" = ?,
         "handover_notes" = COALESCE(?, "handover_notes"),
         "replaced_by_user_id" = COALESCE(?, "replaced_by_user_id"),
         "replaced_by_name" = COALESCE(?, "replaced_by_name"),
         "offboarded_by_user_id" = ?,
         "offboarded_by_name" = ?,
         "offboarded_by_role" = ?,
         "updated_at" = ?
     WHERE "user_id" = ? AND "status" = 'active'`,
    {
      replacements: [
        ts, String(reason || "Offboarded").slice(0, 400),
        handoverNotes ? String(handoverNotes).slice(0, 1000) : null,
        replacedByUserId || null, replacedByName || null,
        req.user?.sub || null, req.user?.fullName || req.user?.loginId || "Admin", req.user?.role || "admin",
        ts, user.id,
      ],
      transaction,
    }
  );

  await logAudit(req, {
    action: "user.offboard",
    resource: "User",
    resourceId: user.id,
    reason,
    before,
    after: { loginId: user.loginId, status: "disabled", isArchived: true, replacedByUserId },
  });

  return { seatCode, origLogin, origEmail, origPhone };
}

// POST /api/admin/users/:userId/offboard
async function offboardUser(req, res) {
  const { userId } = req.params;
  const reason = String(req.body?.reason || "Resigned / offboarded").trim();
  const handoverNotes = String(req.body?.handoverNotes || "").trim() || null;

  if (String(userId) === String(req.user.sub)) {
    return res.status(400).json({ error: "You cannot offboard your own active account." });
  }

  const user = await User.findByPk(userId);
  if (!user) return res.status(404).json({ error: "User not found." });
  if (user.isArchived) return res.status(400).json({ error: "This account is already archived/offboarded." });

  const info = await sequelize.transaction(async (transaction) => {
    const archived = await archiveHolder(req, user, { reason, handoverNotes, transaction });
    if (Department && String(user.subRole || "").toLowerCase() === "hod") {
      await Department.update({ hodUserId: null, hodName: null }, { where: { hodUserId: user.id }, transaction });
    }
    return archived;
  });

  broadcastUpdate("User", { action: "offboarded", id: user.id });
  broadcastUpdate("SeatTenure", { action: "updated", seatCode: info.seatCode });
  broadcastUpdate("Department", { action: "updated" });
  return res.status(200).json({
    message: `Offboarded ${user.fullName}. Original login ID '${info.origLogin}' is now free for handover.`,
    seatCode: info.seatCode,
    archivedUserId: user.id,
  });
}

// POST /api/admin/seats/handover — Plug & Play offboard + seat replacement
async function handoverSeat(req, res) {
  const {
    seatCode,
    previousUserId,
    fullName,
    email,
    phone,
    role,
    subRole = null,
    department = null,
    designation = null,
    reason = "Handover / replacement",
    handoverNotes = null,
    tempPassword = null,
  } = req.body || {};

  const cleanName = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPhone = String(phone || "").trim().replace(/\s+/g, "") || null;
  const cleanRole = String(role || "faculty").trim().toLowerCase();
  const cleanSubRole = subRole ? String(subRole).trim().toLowerCase() : null;
  const cleanSeat = String(seatCode || "").trim().toUpperCase();

  if (!cleanSeat) return res.status(400).json({ error: "seatCode (e.g. HOD-1695CS) is required." });
  if (cleanName.length < 2) return res.status(400).json({ error: "Incoming person's full name is required." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return res.status(400).json({ error: "Valid email is required." });

  const pw = tempPassword && String(tempPassword).length >= 8
    ? String(tempPassword)
    : crypto.randomBytes(6).toString("base64url").slice(0, 10) + "A1!";
  const passwordHash = await hashPassword(pw);

  const result = await sequelize.transaction(async (transaction) => {
    const newUserId = crypto.randomUUID();
    let prev = null;
    if (previousUserId) {
      prev = await User.findByPk(previousUserId, { transaction });
    } else {
      prev = await User.findOne({
        where: {
          [Op.or]: [{ loginId: cleanSeat }, { seatCode: cleanSeat, isArchived: false }],
        },
        transaction,
      });
    }

    if (prev && !prev.isArchived) {
      await archiveHolder(req, prev, {
        reason,
        handoverNotes,
        replacedByUserId: newUserId,
        replacedByName: cleanName,
        transaction,
      });
    }

    const branchCode = department ? extractBranchShortCode(department) : null;
    const created = await User.create(
      {
        id: newUserId,
        loginId: cleanSeat,
        seatCode: cleanSeat,
        originalLoginId: cleanSeat,
        email: cleanEmail,
        originalEmail: cleanEmail,
        phone: cleanPhone,
        originalPhone: cleanPhone,
        fullName: cleanName,
        passwordHash,
        role: cleanRole,
        subRole: cleanSubRole,
        department: department || null,
        designation: designation || (cleanSubRole === "hod" ? "Head of Department" : null),
        status: "active",
        isArchived: false,
        forcePasswordReset: !tempPassword,
        createdByUserId: req.user?.sub || null,
        createdByName: req.user?.fullName || req.user?.loginId || "Admin",
      },
      { transaction }
    );

    const ts = nowSql();
    await sequelize.query(
      `INSERT INTO "seat_tenures"
        ("id", "seat_code", "role", "sub_role", "branch_code", "department_name", "user_id",
         "holder_login_id", "holder_name", "holder_email", "holder_phone", "status",
         "started_at", "handover_notes", "assigned_by_user_id", "assigned_by_name", "assigned_by_role",
         "created_at", "updated_at")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)`,
      {
        replacements: [
          crypto.randomUUID(), cleanSeat, cleanRole, cleanSubRole, branchCode, department || null, created.id,
          created.loginId, created.fullName, created.email, created.phone,
          ts, handoverNotes || null, req.user?.sub || null, req.user?.fullName || req.user?.loginId || "Admin", req.user?.role || "admin",
          ts, ts,
        ],
        transaction,
      }
    );

    if (Department && cleanSubRole === "hod" && branchCode && branchCode !== "GN") {
      await Department.update({ hodUserId: created.id, hodName: created.fullName }, { where: { code: branchCode }, transaction });
    }

    await logAudit(req, {
      action: "seat.handover",
      resource: "User",
      resourceId: created.id,
      reason,
      before: prev ? { previousUserId: prev.id, previousName: prev.fullName } : null,
      after: { seatCode: cleanSeat, newUserId: created.id, newName: created.fullName, role: cleanRole, subRole: cleanSubRole, department },
    });

    return { created, prevId: prev?.id || null };
  });

  // Best-effort onboarding dispatch (email + WhatsApp)
  sendMail({
    to: cleanEmail,
    subject: `ASM Polytechnic ERP Account Ready (${cleanSeat})`,
    html: otpEmailTemplate(pw, "account_created"),
  }).catch(() => {});
  if (cleanPhone) {
    sendWhatsAppMessage(
      cleanPhone,
      `Welcome to ASM Polytechnic ERP. Your login ID is *${cleanSeat}* and temporary password is *${pw}*. You will be asked to set your own password on first login.`
    ).catch(() => {});
  }

  broadcastUpdate("User", { action: "handover", id: result.created.id });
  broadcastUpdate("SeatTenure", { action: "created", seatCode: cleanSeat });
  broadcastUpdate("Department", { action: "updated" });
  return res.status(201).json({
    message: `Seat '${cleanSeat}' assigned to ${cleanName}.`,
    seatCode: cleanSeat,
    previousUserId: result.prevId,
    user: {
      id: result.created.id,
      loginId: result.created.loginId,
      fullName: result.created.fullName,
      email: result.created.email,
      phone: result.created.phone,
      role: result.created.role,
      subRole: result.created.subRole,
      department: result.created.department,
    },
  });
}

// GET /api/admin/seats/tenures — Handover & resignation audit history
async function listSeatTenures(req, res) {
  const { seatCode } = req.query;
  const whereSql = seatCode ? `WHERE "seat_code" = ?` : "";
  const replacements = seatCode ? [String(seatCode).trim().toUpperCase()] : [];
  const tenures = await sequelize.query(
    `SELECT * FROM "seat_tenures" ${whereSql} ORDER BY "started_at" DESC LIMIT 200`,
    { replacements, type: sequelize.QueryTypes.SELECT }
  );
  return res.status(200).json({ tenures });
}

module.exports = { offboardUser, handoverSeat, listSeatTenures };
