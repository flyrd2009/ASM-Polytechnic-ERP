const {
  User,
  Student,
  Session,
  SecuritySetting,
  LoginAttempt,
  OtpVerification,
  PasswordHistory,
  sequelize,
} = require("../models");
const { comparePassword, hashPassword, isStrongPassword } = require("../utils/password");
const { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken, rotateRefreshToken, signSelectionToken, verifySelectionToken } = require("../utils/token");
const { generateOtp, hashOtp, compareOtp } = require("../utils/otp");
const { sendMail, otpEmailTemplate, newDeviceAlertTemplate } = require("../utils/mailer");
const { sendWhatsAppMessage, otpWhatsAppMessage } = require("../utils/whatsapp");
const { Op } = require("sequelize");
const { phoneMatch } = require("../utils/phone");

const REFRESH_COOKIE = "refreshToken";
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
const OTP_TTL_MS = 15 * 60 * 1000;

async function findUserByAnyIdentifier(rawIdentifier) {
  const cleanId = String(rawIdentifier || "").trim();
  if (!cleanId) return null;
  const lowerId = cleanId.toLowerCase();

  // 1. Match User ID / Employee ID / Student ID (login_id) or Email (case-insensitive)
  let user = await User.findOne({
    where: {
      [Op.or]: [
        sequelize.where(sequelize.fn("LOWER", sequelize.col("login_id")), lowerId),
        sequelize.where(sequelize.fn("LOWER", sequelize.col("email")), lowerId),
      ],
    },
  });

  // 2. If not found, match BTE Enrollment Number in Student table
  if (!user && Student) {
    const studentRecord = await Student.findOne({
      where: sequelize.where(sequelize.fn("LOWER", sequelize.col("enrollment_no")), lowerId),
    });
    if (studentRecord && studentRecord.userId) {
      user = await User.findByPk(studentRecord.userId);
    }
  }

  return user;
}

async function getSecurityForRole(role) {
  let setting = await SecuritySetting.findByPk(role);
  if (!setting) {
    try {
      setting = await SecuritySetting.create({ role });
    } catch (err) {
      if (err.name === "SequelizeUniqueConstraintError") {
        setting = await SecuritySetting.findByPk(role);
      } else {
        throw err;
      }
    }
  }
  return setting;
}

async function sendForcedResetOtp(user) {
  const otp = generateOtp();
  await OtpVerification.create({
    userId: user.id,
    otpHash: await hashOtp(otp),
    purpose: "password_reset",
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });
  deliverOtp({
    user,
    channel: "both",
    otp,
    purpose: "password_reset",
    emailSubject: "Complete your ASM Polytechnic ERP password reset",
  });
}

async function findAllUsersByAnyIdentifier(rawIdentifier) {
  const cleanId = String(rawIdentifier || "").trim();
  if (!cleanId) return [];
  const lowerId = cleanId.toLowerCase();

  if (cleanId.includes("@")) {
    return User.findAll({
      where: sequelize.where(sequelize.fn("LOWER", sequelize.col("email")), lowerId),
      order: [["createdAt", "ASC"]],
    });
  }

  const digits = cleanId.replace(/\D/g, "");
  if (/^[+\d\s().\-/]+$/.test(cleanId) && digits.length >= 7) {
    const byPhone = await User.findAll({
      where: phoneMatch(cleanId),
      order: [["createdAt", "ASC"]],
    });
    if (byPhone.length > 0) return byPhone;
  }

  const single = await findUserByAnyIdentifier(cleanId);
  return single ? [single] : [];
}

function deliverOtp({ user, users, channel = "both", otp, purpose, emailSubject }) {
  const targetUsers = Array.isArray(users) && users.length > 0 ? users : user ? [user] : [];
  if (targetUsers.length === 0) return { delivered: false, reason: "no_user" };

  // Entering either email or mobile sends the same code to BOTH registered channels
  const wantEmail = channel === "both" || channel === "email" || channel === "mobile" || !channel;
  const wantPhone = channel === "both" || channel === "mobile" || channel === "email" || !channel;

  const emails = wantEmail
    ? Array.from(new Set(targetUsers.map((u) => String(u.email || "").trim().toLowerCase()).filter((e) => e.includes("@"))))
    : [];
  const phones = wantPhone
    ? Array.from(new Set(targetUsers.map((u) => String(u.phone || "").trim()).filter((p) => p.replace(/\D/g, "").length >= 7)))
    : [];

  const tasks = [];
  for (const to of emails) {
    tasks.push(
      sendMail({ to, subject: emailSubject, html: otpEmailTemplate(otp, purpose) }).then(
        () => ({ channel: "email", to, ok: true }),
        (err) => ({ channel: "email", to, ok: false, err: err?.message || String(err) })
      )
    );
  }
  for (const phone of phones) {
    tasks.push(
      sendWhatsAppMessage(phone, otpWhatsAppMessage(otp, purpose)).then(
        (r) => ({ channel: "whatsapp", to: phone, ok: Boolean(r?.delivered), err: r?.reason || null }),
        (err) => ({ channel: "whatsapp", to: phone, ok: false, err: err?.message || String(err) })
      )
    );
  }

  if (tasks.length === 0) {
    console.warn(`[OTP:${purpose}] No registered email or phone found for dispatch.`);
    return { delivered: false, reason: "no_contact_on_file" };
  }

  Promise.allSettled(tasks).then((settled) => {
    const summary = settled.map((s) => {
      const v = s.status === "fulfilled" ? s.value : { channel: "unknown", ok: false, err: s.reason?.message };
      return v.ok ? `${v.channel}:OK` : `${v.channel}:FAIL(${v.err || "error"})`;
    });
    console.log(`[OTP:${purpose}] Dispatch summary -> ${summary.join(" | ")}`);
  });

  return { delivered: true, emailCount: emails.length, whatsappCount: phones.length };
}

// Login with User ID / Enrollment No / Employee ID / Email + password
async function login(req, res) {
  const { identifier, password } = req.body;
  const ip = req.ip;
  const userAgent = req.headers["user-agent"] || "unknown";

  const cleanId = String(identifier || "").trim();
  if (!cleanId || !password) {
    return res.status(400).json({ error: "User ID / Enrollment / Employee ID and password are required." });
  }

  const user = await findUserByAnyIdentifier(cleanId);

  if (!user) {
    await LoginAttempt.create({ loginIdAttempted: cleanId, success: false, reason: "no_such_user", ip, userAgent });
    return res.status(401).json({ error: "Invalid credentials." });
  }

  const loginId = user.loginId;
  const settings = await getSecurityForRole(user.role);

  if (user.status === "locked" && user.lockedUntil && user.lockedUntil > new Date()) {
    await LoginAttempt.create({ userId: user.id, loginIdAttempted: loginId, success: false, reason: "locked", ip, userAgent });
    return res.status(423).json({
      error: "Account locked due to too many failed attempts. Contact your administrator or try again later.",
      lockedUntil: user.lockedUntil,
    });
  }

  if (user.status === "disabled") {
    await LoginAttempt.create({ userId: user.id, loginIdAttempted: loginId, success: false, reason: "disabled", ip, userAgent });
    return res.status(403).json({ error: "This account has been disabled. Contact the admin office." });
  }

  const passwordOk = await comparePassword(password, user.passwordHash);

  if (!passwordOk) {
    user.failedAttempts += 1;

    if (user.failedAttempts >= settings.maxFailedAttempts) {
      user.status = "locked";
      user.lockedUntil = new Date(Date.now() + settings.lockoutMinutes * 60 * 1000);
      await user.save();
      await LoginAttempt.create({ userId: user.id, loginIdAttempted: loginId, success: false, reason: "locked_now", ip, userAgent });
      return res.status(423).json({
        error: `Too many failed attempts. Account locked for ${settings.lockoutMinutes} minutes or until an admin unlocks it.`,
        lockedUntil: user.lockedUntil,
      });
    }

    await user.save();
    await LoginAttempt.create({ userId: user.id, loginIdAttempted: loginId, success: false, reason: "bad_password", ip, userAgent });
    return res.status(401).json({
      error: "Invalid credentials.",
      attemptsRemaining: settings.maxFailedAttempts - user.failedAttempts,
    });
  }

  user.failedAttempts = 0;
  await user.save();

  if (user.forcePasswordReset) {
    await LoginAttempt.create({ userId: user.id, loginIdAttempted: loginId, success: false, reason: "force_reset_required", ip, userAgent });
    await sendForcedResetOtp(user);
    return res.status(200).json({
      forcePasswordReset: true,
      userId: user.id,
      message: "Password reset required before you can continue. We've emailed you a code to complete it.",
    });
  }

  return completeLogin(req, res, user, settings);
}

async function requestOtpLogin(req, res) {
  const { identifier } = req.body;
  const generic = {
    message: "If that account exists, a 6-digit login code has been sent to both the registered email and WhatsApp number.",
  };

  const matched = await findAllUsersByAnyIdentifier(identifier);
  const activeUsers = matched.filter(
    (u) => u.status !== "disabled" && !(u.status === "locked" && u.lockedUntil && u.lockedUntil > new Date())
  );
  if (activeUsers.length === 0) return res.status(200).json(generic);

  const primaryUser = activeUsers[0];
  const otp = generateOtp();
  await OtpVerification.create({
    userId: primaryUser.id,
    otpHash: await hashOtp(otp),
    purpose: "otp_login",
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  deliverOtp({
    users: activeUsers,
    channel: "both",
    otp,
    purpose: "otp_login",
    emailSubject: "Your ASM Polytechnic ERP login code",
  });

  return res.status(200).json({ ...generic, identifier: String(identifier || "").trim() });
}

async function verifyOtpLogin(req, res) {
  const { identifier, otp } = req.body;
  if (!identifier || !otp) {
    return res.status(400).json({ error: "Email or mobile number and OTP are required." });
  }

  const matched = await findAllUsersByAnyIdentifier(identifier);
  const activeUsers = matched.filter(
    (u) => u.status !== "disabled" && !(u.status === "locked" && u.lockedUntil && u.lockedUntil > new Date())
  );
  if (activeUsers.length === 0) {
    return res.status(401).json({ error: "Invalid or expired code." });
  }

  const record = await OtpVerification.findOne({
    where: {
      userId: { [Op.in]: activeUsers.map((u) => u.id) },
      purpose: "otp_login",
      consumed: false,
      expiresAt: { [Op.gt]: new Date() },
    },
    order: [["createdAt", "DESC"]],
  });

  if (!record || !(await compareOtp(otp, record.otpHash))) {
    return res.status(401).json({ error: "Invalid or expired code." });
  }

  record.consumed = true;
  await record.save();

  if (activeUsers.length === 1) {
    const singleUser = activeUsers[0];
    if (singleUser.forcePasswordReset) {
      await sendForcedResetOtp(singleUser);
      return res.status(200).json({
        forcePasswordReset: true,
        userId: singleUser.id,
        message: "Password reset required.",
      });
    }
    const settings = await getSecurityForRole(singleUser.role);
    return completeLogin(req, res, singleUser, settings, "otp_login");
  }

  const accounts = activeUsers.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    role: u.role,
    subRole: u.subRole || null,
    department: u.department || null,
    loginId: u.loginId,
  }));
  const selectionToken = signSelectionToken(activeUsers.map((u) => u.id));

  return res.status(200).json({
    message: "Identity verified. Please select an account to log into.",
    accounts,
    selectionToken,
  });
}

async function selectAccountLogin(req, res) {
  const { userId, selectionToken } = req.body;
  if (!userId || !selectionToken) {
    return res.status(401).json({ error: "Verification token and account selection are required." });
  }

  let payload;
  try {
    payload = verifySelectionToken(selectionToken);
  } catch {
    return res.status(401).json({ error: "Verification session expired. Please request a new code." });
  }

  if (!payload.allowedUserIds.includes(userId)) {
    return res.status(403).json({ error: "Selected account does not match the verified code." });
  }

  const user = await User.findByPk(userId);
  if (!user) return res.status(404).json({ error: "User not found." });

  if (user.status === "disabled") {
    return res.status(403).json({ error: "This account has been disabled." });
  }
  if (user.status === "locked" && user.lockedUntil && user.lockedUntil > new Date()) {
    return res.status(423).json({ error: "Account locked.", lockedUntil: user.lockedUntil });
  }

  if (user.forcePasswordReset) {
    await sendForcedResetOtp(user);
    return res.status(200).json({ forcePasswordReset: true, userId: user.id, message: "Password reset required." });
  }

  const settings = await getSecurityForRole(user.role);
  return completeLogin(req, res, user, settings, "otp_account_selection");
}

async function completeLogin(req, res, user, settings, attemptReason = "ok") {
  const ip = req.ip;
  const userAgent = req.headers["user-agent"] || "unknown";

  const [, priorFromIp] = await Promise.all([
    settings.singleSessionEnforced
      ? Session.update({ isActive: false }, { where: { userId: user.id, isActive: true } })
      : Promise.resolve(),
    Session.findOne({ where: { userId: user.id, ip } }),
  ]);

  if (!priorFromIp) {
    sendMail({
      to: user.email,
      subject: "New login to your ASM ERP account",
      html: newDeviceAlertTemplate({ ip, device: userAgent, time: new Date().toLocaleString() }),
    }).catch(() => {});
  }

  const { token: refreshToken, hash: refreshHash } = rotateRefreshToken(user);

  user.lastLoginAt = new Date();
  user.lastLoginIp = ip;

  // SINGLE_SESSION_ENFORCED: invalidate all previous sessions for this user across all roles
await Session.update({ isActive: false }, { where: { userId: user.id, isActive: true } });
const sessionRecord = await Session.create({
    userId: user.id,
    refreshTokenHash: refreshHash,
    previousRefreshTokenHash: null,
    deviceInfo: userAgent,
    ip,
    lastActivityAt: new Date(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  user.sid = sessionRecord.id;
  const sid = sessionRecord.id;

  const accessToken = signAccessToken(user);

  await Promise.all([
    user.save(),
    LoginAttempt.create({ userId: user.id, loginIdAttempted: user.loginId, success: true, reason: attemptReason, ip, userAgent }),
  ]);

  const { issueCsrfToken, getCsrfToken } = require("../middleware/csrf");
  await issueCsrfToken(sid);
  const csrfToken = await getCsrfToken(sid);

  res.cookie(REFRESH_COOKIE, refreshToken, REFRESH_COOKIE_OPTS);
  res.cookie("csrfToken", csrfToken || "", {
    httpOnly: false,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return res.status(200).json({
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      subRole: user.subRole || null,
      department: user.department || null,
      phone: user.phone || null,
      loginId: user.loginId,
      email: user.email,
      photoUrl: user.photoUrl || null,
    },
    sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
  });
}

async function refresh(req, res) {
  const token = req.body?.refreshToken || req.headers["x-refresh-token"] || req.cookies?.[REFRESH_COOKIE];
  if (!token) return res.status(401).json({ error: "No refresh token." });

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  const tokenHash = hashToken(token);
  const session = await Session.findOne({
    where: { userId: payload.sub, refreshTokenHash: tokenHash, isActive: true },
  });

  if (!session) {
    // OWASP ASVS: Detect reuse of an already-rotated refresh token and revoke all active sessions
    const reusedSession = await Session.findOne({
      where: { userId: payload.sub, previousRefreshTokenHash: tokenHash, isActive: true },
    });
    if (reusedSession) {
      await Session.update({ isActive: false }, { where: { userId: payload.sub, isActive: true } });
    }
    res.clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_OPTS);
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  if (session.expiresAt < new Date()) {
    session.isActive = false;
    await session.save();
    res.clearCookie(REFRESH_COOKIE, REFRESH_COOKIE_OPTS);
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  const user = await User.findByPk(payload.sub);
  const settings = await getSecurityForRole(user.role);

  const inactiveMinutes = (Date.now() - new Date(session.lastActivityAt).getTime()) / 60000;
  if (inactiveMinutes > settings.sessionTimeoutMinutes) {
    session.isActive = false;
    await session.save();
    return res.status(401).json({ error: "Session expired due to inactivity." });
  }

  const { token: newRefreshToken, hash: newHash } = rotateRefreshToken(user);

  session.lastActivityAt = new Date();
  session.previousRefreshTokenHash = session.refreshTokenHash;
  session.refreshTokenHash = newHash;
  await session.save();

  const { issueCsrfToken, getCsrfToken } = require("../middleware/csrf");
  await issueCsrfToken(session.id);
  const csrfToken = await getCsrfToken(session.id);

  const accessToken = signAccessToken(user);
  res.cookie(REFRESH_COOKIE, newRefreshToken, REFRESH_COOKIE_OPTS);
  res.cookie("csrfToken", csrfToken || "", {
    httpOnly: false,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return res.status(200).json({
    accessToken,
    refreshToken: newRefreshToken,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      subRole: user.subRole || null,
      department: user.department || null,
      phone: user.phone || null,
      loginId: user.loginId,
      email: user.email,
      photoUrl: user.photoUrl || null,
    },
    sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
  });
}

async function logout(req, res) {
  const token = req.cookies[REFRESH_COOKIE];
  if (token) {
    await Session.update(
      { isActive: false, csrfToken: null },
      { where: { refreshTokenHash: hashToken(token) } }
    );
  }
  res.clearCookie(REFRESH_COOKIE, Object.fromEntries(Object.entries(REFRESH_COOKIE_OPTS).filter(([k]) => k !== "maxAge")));
  res.clearCookie("csrfToken", { path: "/" });
  return res.status(200).json({ message: "Logged out." });
}

async function logoutAll(req, res) {
  await Session.update({ isActive: false, csrfToken: null }, { where: { userId: req.user.sub } });
  res.clearCookie(REFRESH_COOKIE, Object.fromEntries(Object.entries(REFRESH_COOKIE_OPTS).filter(([k]) => k !== "maxAge")));
  res.clearCookie("csrfToken", { path: "/" });
  return res.status(200).json({ message: "Logged out from all devices." });
}

async function listSessions(req, res) {
  const currentToken = req.cookies && req.cookies[REFRESH_COOKIE];
  const currentHash = currentToken ? hashToken(currentToken) : null;
  const rows = await Session.findAll({
    where: { userId: req.user.sub, isActive: true },
    attributes: ["id", "deviceInfo", "ip", "lastActivityAt", "createdAt", "refreshTokenHash"],
    order: [["lastActivityAt", "DESC"]],
  });
  const sessions = rows.map((row) => ({
    id: row.id,
    deviceInfo: row.deviceInfo,
    ip: row.ip,
    lastActivityAt: row.lastActivityAt,
    createdAt: row.createdAt,
    isCurrent: Boolean(currentHash && row.refreshTokenHash === currentHash),
  }));
  return res.status(200).json({ sessions });
}

async function revokeSession(req, res) {
  const { sessionId } = req.params;
  const session = await Session.findOne({ where: { id: sessionId, userId: req.user.sub } });
  if (!session) return res.status(404).json({ error: "Session not found." });
  session.isActive = false;
  await session.save();
  return res.status(200).json({ message: "Session revoked." });
}

async function resetPassword(req, res) {
  const { userId, newPassword, otp } = req.body;

  const user = await User.findByPk(userId);
  if (!user) return res.status(404).json({ error: "User not found." });

  if (!otp) {
    return res.status(400).json({ error: "A verification code is required to reset your password." });
  }

  const record = await OtpVerification.findOne({
    where: {
      userId,
      purpose: { [Op.in]: ["password_reset", "admin_unlock_reset"] },
      consumed: false,
      expiresAt: { [Op.gt]: new Date() },
    },
    order: [["createdAt", "DESC"]],
  });
  if (!record || !(await compareOtp(otp, record.otpHash))) {
    return res.status(401).json({ error: "Invalid or expired code." });
  }
  record.consumed = true;
  await record.save();

  const strength = isStrongPassword(newPassword);
  if (!strength.valid) {
    return res.status(400).json({ error: "Password too weak.", missing: strength.missing });
  }

  const history = await PasswordHistory.findAll({
    where: { userId },
    order: [["createdAt", "DESC"]],
    limit: 5,
  });
  for (const h of history) {
    if (await comparePassword(newPassword, h.passwordHash)) {
      return res.status(400).json({ error: "You cannot reuse a recent password." });
    }
  }

  const newHash = await hashPassword(newPassword);
  await PasswordHistory.create({ userId, passwordHash: newHash });

  user.passwordHash = newHash;
  user.forcePasswordReset = false;
  user.status = "active";
  user.failedAttempts = 0;
  user.lockedUntil = null;
  await user.save();

  await Session.update({ isActive: false }, { where: { userId } });

  return res.status(200).json({ message: "Password updated. Please log in with your new password." });
}

async function requestPasswordReset(req, res) {
  const { identifier } = req.body;
  const generic = {
    message: "If that account exists, a reset code has been sent to both the registered email and WhatsApp number.",
  };

  const matched = await findAllUsersByAnyIdentifier(identifier);
  const activeUsers = matched.filter((u) => u.status !== "disabled");
  if (activeUsers.length === 0) return res.status(200).json(generic);

  const user = activeUsers[0];
  const otp = generateOtp();
  await OtpVerification.create({
    userId: user.id,
    otpHash: await hashOtp(otp),
    purpose: "password_reset",
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  deliverOtp({
    user,
    channel: "both",
    otp,
    purpose: "password_reset",
    emailSubject: "Reset your ASM Polytechnic ERP password",
  });

  return res.status(200).json({ ...generic, userId: user.id });
}

async function recoverUsername(req, res) {
  const { identifier, channel } = req.body;
  if (!identifier || !channel) {
    return res.status(400).json({ error: "Identifier and channel are required." });
  }

  const where = channel === "mobile" ? phoneMatch(identifier) : { email: identifier.toLowerCase() };
  const users = await User.findAll({
    where: where,
    attributes: ["loginId", "fullName"],
  });

  if (!users || users.length === 0) {
    return res.status(404).json({ error: "No accounts found associated with this identity." });
  }

  return res.status(200).json({
    message: "Accounts found. Your usernames are listed below.",
    accounts: users.map((u) => ({
      fullName: u.fullName,
      loginId: u.loginId,
    })),
  });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Current and new password are required." });
  }

  const user = await User.findByPk(req.user.sub);
  if (!user) return res.status(404).json({ error: "User not found." });

  const currentOk = await comparePassword(currentPassword, user.passwordHash);
  if (!currentOk) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }

  const strength = isStrongPassword(newPassword);
  if (!strength.valid) {
    return res.status(400).json({ error: "Password too weak.", missing: strength.missing });
  }

  if (await comparePassword(newPassword, user.passwordHash)) {
    return res.status(400).json({ error: "New password must be different from your current password." });
  }

  const history = await PasswordHistory.findAll({
    where: { userId: user.id },
    order: [["createdAt", "DESC"]],
    limit: 5,
  });
  for (const h of history) {
    if (await comparePassword(newPassword, h.passwordHash)) {
      return res.status(400).json({ error: "You cannot reuse a recent password." });
    }
  }

  const newHash = await hashPassword(newPassword);
  await PasswordHistory.create({ userId: user.id, passwordHash: newHash });

  user.passwordHash = newHash;
  await user.save();

  const currentToken = req.cookies[REFRESH_COOKIE];
  const currentHash = currentToken ? hashToken(currentToken) : null;
  await Session.update(
    { isActive: false },
    {
      where: {
        userId: user.id,
        ...(currentHash ? { refreshTokenHash: { [Op.ne]: currentHash } } : {}),
      },
    }
  );

  return res.status(200).json({ message: "Password changed. You've been kept signed in here; other devices were signed out." });
}


async function updateMyCredentials(req, res) {
  const { currentPassword, email, phone, newPassword } = req.body || {};
  if (!currentPassword) {
    return res.status(400).json({ error: "Current password is required to update login credentials." });
  }
  const user = await User.findByPk(req.user.sub);
  if (!user) return res.status(404).json({ error: "User not found." });

  const ok = await comparePassword(currentPassword, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }

  const before = { email: user.email, phone: user.phone || null };
  const changes = [];

  if (email !== undefined) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }
    if (cleanEmail !== String(user.email || "").toLowerCase()) {
      user.email = cleanEmail;
      user.originalEmail = cleanEmail;
      changes.push("email");
    }
  }

  if (phone !== undefined) {
    const cleanPhone = String(phone || "").trim().replace(/\s+/g, "");
    if (cleanPhone && cleanPhone.replace(/\D/g, "").length < 10) {
      return res.status(400).json({ error: "Phone number must have at least 10 digits." });
    }
    const nextPhone = cleanPhone || null;
    if (nextPhone !== (user.phone || null)) {
      user.phone = nextPhone;
      user.originalPhone = nextPhone;
      changes.push("phone");
    }
  }

  if (newPassword !== undefined && String(newPassword).length > 0) {
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }
    user.passwordHash = await hashPassword(String(newPassword));
    user.forcePasswordReset = false;
    changes.push("password");
  }

  if (changes.length === 0) {
    return res.status(200).json({ message: "No changes detected.", user: { id: user.id, email: user.email, phone: user.phone || null } });
  }

  user.updatedByUserId = user.id;
  user.updatedByName = user.fullName;
  await user.save();

  const { logAudit } = require("../utils/audit");
  await logAudit(req, {
    action: "user.self_credentials_update",
    resource: "User",
    resourceId: user.id,
    before,
    after: { email: user.email, phone: user.phone || null, passwordChanged: changes.includes("password") },
  });

  return res.status(200).json({
    message: `Updated: ${changes.join(", ")}.`,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      subRole: user.subRole || null,
      department: user.department || null,
      loginId: user.loginId,
      email: user.email,
      phone: user.phone || null,
      photoUrl: user.photoUrl || null,
    },
  });
}

module.exports = {
  updateMyCredentials,
  changePassword,
  login,
  requestOtpLogin,
  verifyOtpLogin,
  selectAccountLogin,
  recoverUsername,
  refresh,
  logout,
  logoutAll,
  listSessions,
  revokeSession,
  resetPassword,
  requestPasswordReset,
  completeLogin,
  getSecurityForRole,
};