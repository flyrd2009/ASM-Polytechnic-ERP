// In-memory timer overrides per approved QR session (avoids schema migration)
const qrTimerMap = new Map();

const crypto = require("crypto");
const { Op } = require("sequelize");
const { QrLoginSession, User } = require("../models");
const { hashToken } = require("../utils/token");
const { completeLogin, getSecurityForRole } = require("./authController");

let QRCode = null;
try {
  QRCode = require("qrcode");
} catch {
  QRCode = null;
}

const QR_TTL_SECONDS = 120;

function getClientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.ip || req.socket?.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
}

function parseDeviceLabel(ua) {
  const s = String(ua || "");
  let os = "Unknown OS";
  if (/windows/i.test(s)) os = "Windows";
  else if (/android/i.test(s)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(s)) os = "iOS";
  else if (/mac os x|macintosh/i.test(s)) os = "macOS";
  else if (/linux/i.test(s)) os = "Linux";

  let browser = "Browser";
  if (/edg\//i.test(s)) browser = "Edge";
  else if (/opr\/|opera/i.test(s)) browser = "Opera";
  else if (/chrome\//i.test(s) && !/edg\//i.test(s)) browser = "Chrome";
  else if (/firefox\//i.test(s)) browser = "Firefox";
  else if (/safari\//i.test(s) && !/chrome\//i.test(s)) browser = "Safari";

  return browser + " on " + os;
}

function isAllowedOrigin(candidate) {
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1") return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
    if (process.env.CLIENT_URL) {
      try {
        if (u.origin === new URL(process.env.CLIENT_URL).origin) return true;
      } catch {}
    }
    return false;
  } catch {
    return false;
  }
}

function resolveFrontendOrigin(req) {
  const reqOrigin = String(req.body?.origin || req.headers.origin || "").trim();
  if (reqOrigin && isAllowedOrigin(reqOrigin)) {
    return new URL(reqOrigin).origin;
  }
  if (process.env.CLIENT_URL) {
    return process.env.CLIENT_URL.replace(/\/$/, "");
  }
  return "http://localhost:5174";
}

function formatPairCode(code) {
  const digits = String(code || "").replace(/\D/g, "").slice(0, 6);
  if (digits.length === 6) return digits.slice(0, 3) + "-" + digits.slice(3);
  return digits;
}

async function generateUniquePairCode() {
  for (let i = 0; i < 8; i += 1) {
    const code = String(crypto.randomInt(100000, 1000000));
    const existing = await QrLoginSession.findOne({
      where: {
        pairCode: code,
        status: "pending",
        expiresAt: { [Op.gt]: new Date() },
      },
      attributes: ["id"],
    });
    if (!existing) return code;
  }
  return String(crypto.randomInt(100000, 1000000));
}

async function renderQrDataUrl(text) {
  if (QRCode && typeof QRCode.toDataURL === "function") {
    return QRCode.toDataURL(text, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });
  }
  return null;
}

// POST /api/auth/qr/init — Public: create short-lived QR login challenge
async function initQrLogin(req, res) {
  // Best-effort cleanup of stale QR rows older than 1 hour
  QrLoginSession.destroy({
    where: { expiresAt: { [Op.lt]: new Date(Date.now() - 60 * 60 * 1000) } },
  }).catch(() => {});

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const pairCode = await generateUniquePairCode();
  const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);

  const origin = resolveFrontendOrigin(req);
  const approveUrl = origin + "/qr-approve?t=" + encodeURIComponent(rawToken);
  const qrDataUrl = await renderQrDataUrl(approveUrl);

  const session = await QrLoginSession.create({
    tokenHash,
    pairCode,
    status: "pending",
    requesterIp: getClientIp(req),
    requesterUa: String(req.headers["user-agent"] || "").slice(0, 480),
    expiresAt,
  });

  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

  return res.status(201).json({
    qrId: session.id,
    token: rawToken,
    pairCode,
    displayCode: formatPairCode(pairCode),
    approveUrl,
    qrDataUrl,
    expiresAt: expiresAt.toISOString(),
    ttlSeconds: QR_TTL_SECONDS,
    isLocalhost,
    qrLibraryReady: Boolean(qrDataUrl),
  });
}

// POST /api/auth/qr/claim — Public polling endpoint; consumes token atomically on approval
async function claimQrLogin(req, res) {
  const rawToken = String(req.body?.token || "").trim();
  if (!rawToken || rawToken.length < 16) {
    return res.status(400).json({ error: "Invalid QR token." });
  }

  const qr = await QrLoginSession.findOne({ where: { tokenHash: hashToken(rawToken) } });
  if (!qr) {
    return res.status(404).json({ status: "not_found", error: "QR session not found." });
  }

  const now = new Date();
  if (qr.status === "consumed") {
    return res.status(409).json({ status: "consumed", error: "QR code has already been used." });
  }
  if (qr.status === "cancelled") {
    return res.status(200).json({ status: "cancelled" });
  }
  if (qr.expiresAt <= now) {
    if (qr.status === "pending" || qr.status === "approved") {
      await qr.update({ status: "expired" });
    }
    return res.status(200).json({ status: "expired" });
  }
  if (qr.status === "pending") {
    return res.status(200).json({ status: "pending", expiresAt: qr.expiresAt.toISOString() });
  }
  if (qr.status !== "approved" || !qr.userId) {
    return res.status(200).json({ status: qr.status });
  }

  // Atomic single-use claim prevents double-login race conditions
  const durationMinutes = Math.max(1, Math.min(1440, Number(req.body?.durationMinutes) || 60));
  const inactivityMinutes = Math.max(1, Math.min(120, Number(req.body?.inactivityMinutes) || 15));
  const expiresAtIso = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
  qrTimerMap.set(qr.id, { durationMinutes, inactivityMinutes, expiresAt: expiresAtIso });

  const [updated] = await QrLoginSession.update(
    { status: "consumed", consumedAt: new Date() },
    {
      where: {
        id: qr.id,
        status: "approved",
        expiresAt: { [Op.gt]: new Date() },
      },
    }
  );
  if (updated !== 1) {
    return res.status(409).json({ status: "consumed", error: "QR code has already been claimed." });
  }

  const user = await User.findByPk(qr.userId);
  if (!user || user.status !== "active") {
    return res.status(403).json({ status: "denied", error: "Account is no longer active." });
  }

  const baseSettings = await getSecurityForRole(user.role);
  const timers = qrTimerMap.get(qr.id);
  if (timers) qrTimerMap.delete(qr.id);

  const settings = timers
    ? { ...baseSettings, sessionTimeoutMinutes: timers.inactivityMinutes }
    : baseSettings;

  // Intercept JSON response to include delegated timer metadata for QrLoginPanel.jsx
  if (timers) {
    const origJson = res.json.bind(res);
    res.json = (body) => {
      if (body && typeof body === "object" && body.accessToken) {
        return origJson({
          ...body,
          inactivityMinutes: timers.inactivityMinutes,
          durationMinutes: timers.durationMinutes,
          expiresAt: timers.expiresAt,
        });
      }
      return origJson(body);
    };
  }

  return completeLogin(req, res, user, settings, "qr_login");
}

// POST /api/auth/qr/cancel — Public: cancel own pending QR session on refresh/tab leave
async function cancelQrLogin(req, res) {
  const rawToken = String(req.body?.token || "").trim();
  if (!rawToken) return res.status(200).json({ status: "ok" });

  await QrLoginSession.update(
    { status: "cancelled" },
    { where: { tokenHash: hashToken(rawToken), status: "pending" } }
  );
  return res.status(200).json({ status: "cancelled" });
}

async function findPendingQrFromInput({ token, code }) {
  const rawToken = String(token || "").trim();
  const digits = String(code || "").replace(/\D/g, "");

  if (rawToken) {
    return QrLoginSession.findOne({ where: { tokenHash: hashToken(rawToken) } });
  }
  if (digits.length === 6) {
    return QrLoginSession.findOne({
      where: {
        pairCode: digits,
        status: "pending",
        expiresAt: { [Op.gt]: new Date() },
      },
      order: [["createdAt", "DESC"]],
    });
  }
  return null;
}

// GET /api/auth/qr/lookup — Authenticated preview of pending QR login request
async function lookupQrLogin(req, res) {
  const qr = await findPendingQrFromInput({
    token: req.query?.token,
    code: req.query?.code,
  });

  if (!qr) {
    return res.status(404).json({ error: "No active QR login request found for that code or link." });
  }

  if (qr.expiresAt <= new Date() && qr.status === "pending") {
    await qr.update({ status: "expired" });
  }

  return res.status(200).json({
    id: qr.id,
    pairCode: qr.pairCode,
    displayCode: formatPairCode(qr.pairCode),
    status: qr.status,
    expiresAt: qr.expiresAt.toISOString(),
    requesterDevice: parseDeviceLabel(qr.requesterUa),
    requesterIp: qr.requesterIp || "Unknown IP",
  });
}

// POST /api/auth/qr/approve — Authenticated (+ CSRF): approve pending QR login
async function approveQrLogin(req, res) {
  const qr = await findPendingQrFromInput({
    token: req.body?.token,
    code: req.body?.code,
  });

  if (!qr) {
    return res.status(404).json({ error: "QR login request not found or expired." });
  }
  if (qr.expiresAt <= new Date()) {
    await qr.update({ status: "expired" });
    return res.status(410).json({ error: "QR code expired. Refresh the login screen and try again." });
  }
  if (qr.status !== "pending") {
    return res.status(409).json({ error: "This QR request is already " + qr.status + "." });
  }

  const user = await User.findByPk(req.user.sub, { attributes: ["id", "status", "fullName", "loginId"] });
  if (!user || user.status !== "active") {
    return res.status(403).json({ error: "Your account is not active." });
  }

  const durationMinutes = Math.max(1, Math.min(1440, Number(req.body?.durationMinutes) || 60));
  const inactivityMinutes = Math.max(1, Math.min(120, Number(req.body?.inactivityMinutes) || 15));
  const expiresAtIso = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
  qrTimerMap.set(qr.id, { durationMinutes, inactivityMinutes, expiresAt: expiresAtIso });

  const [updated] = await QrLoginSession.update(
    { status: "approved", userId: user.id, approvedAt: new Date() },
    { where: { id: qr.id, status: "pending", expiresAt: { [Op.gt]: new Date() } } }
  );

  if (updated !== 1) {
    return res.status(409).json({ error: "QR request is no longer pending." });
  }

  return res.status(200).json({
    status: "approved",
    message: "Login approved for " + user.fullName + ". The other device will sign in shortly.",
  });
}

// POST /api/auth/qr/reject — Authenticated (+ CSRF): reject pending QR login
async function rejectQrLogin(req, res) {
  const qr = await findPendingQrFromInput({
    token: req.body?.token,
    code: req.body?.code,
  });
  if (!qr) {
    return res.status(404).json({ error: "QR login request not found." });
  }
  if (qr.status === "pending") {
    await qr.update({ status: "cancelled" });
  }
  return res.status(200).json({ status: "cancelled", message: "QR login request rejected." });
}

module.exports = {
  initQrLogin,
  claimQrLogin,
  cancelQrLogin,
  lookupQrLogin,
  approveQrLogin,
  rejectQrLogin,
};
