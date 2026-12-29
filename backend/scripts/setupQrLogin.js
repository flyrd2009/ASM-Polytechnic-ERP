const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_QR_BAK_DIR || path.join(root, "_backups", "qr-login-manual");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

const modified = [];
function writeChecked(fp, content, isCjs, label) {
  if (isCjs) {
    new vm.Script(content, { filename: fp });
  }
  ensureDir(path.dirname(fp));
  if (fs.existsSync(fp)) {
    ensureDir(bakDir);
    const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
    const bak = path.join(bakDir, rel);
    if (!fs.existsSync(bak)) fs.copyFileSync(fp, bak);
    modified.push({ fp, bak, existed: true });
  } else {
    modified.push({ fp, bak: null, existed: false });
  }
  fs.writeFileSync(fp, content, "utf8");
  console.log("[OK] " + label);
}

// -----------------------------------------------------------------------------
// 1. Model: backend/src/models/QrLoginSession.js
// -----------------------------------------------------------------------------
const modelCode = `const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const QrLoginSession = sequelize.define(
  "QrLoginSession",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tokenHash: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: "token_hash",
    },
    pairCode: {
      type: DataTypes.STRING(12),
      allowNull: false,
      field: "pair_code",
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "consumed", "cancelled", "expired"),
      defaultValue: "pending",
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: "user_id",
    },
    requesterIp: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "requester_ip",
    },
    requesterUa: {
      type: DataTypes.STRING(500),
      allowNull: true,
      field: "requester_ua",
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "expires_at",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
    consumedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "consumed_at",
    },
  },
  {
    tableName: "qr_login_sessions",
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ["pair_code", "status"] },
      { fields: ["expires_at"] },
    ],
  }
);

module.exports = QrLoginSession;
`;
writeChecked(
  path.join(backend, "src", "models", "QrLoginSession.js"),
  modelCode,
  true,
  "backend/src/models/QrLoginSession.js"
);

// -----------------------------------------------------------------------------
// 2. Register QrLoginSession in backend/src/models/index.js
// -----------------------------------------------------------------------------
const modelsIdxPath = path.join(backend, "src", "models", "index.js");
let modelsIdx = readLf(modelsIdxPath);
if (!modelsIdx.includes("QrLoginSession")) {
  modelsIdx = modelsIdx.replace(
    'const LibraryIssue = require("./LibraryIssue");',
    'const LibraryIssue = require("./LibraryIssue");\nconst QrLoginSession = require("./QrLoginSession");'
  );
  modelsIdx = modelsIdx.replace(
    'Session.belongsTo(User, { foreignKey: "userId" });',
    'Session.belongsTo(User, { foreignKey: "userId" });\n\nUser.hasMany(QrLoginSession, { foreignKey: "userId", as: "qrLoginSessions" });\nQrLoginSession.belongsTo(User, { foreignKey: "userId", as: "user" });'
  );
  modelsIdx = modelsIdx.replace(
    /  LibraryIssue,\s*\n\};/,
    "  LibraryIssue,\n  QrLoginSession,\n};"
  );
  if (!modelsIdx.includes("QrLoginSession,")) {
    throw new Error("Could not wire QrLoginSession into models/index.js export block.");
  }
  writeChecked(modelsIdxPath, modelsIdx, true, "backend/src/models/index.js (registered QrLoginSession)");
} else {
  console.log("[SKIP] models/index.js already includes QrLoginSession.");
}

// -----------------------------------------------------------------------------
// 3. Export completeLogin & getSecurityForRole from authController.js
// -----------------------------------------------------------------------------
const authCtrlPath = path.join(backend, "src", "controllers", "authController.js");
let authCtrl = readLf(authCtrlPath);
if (!/\bcompleteLogin\b/.test(authCtrl.slice(authCtrl.indexOf("module.exports")))) {
  const updatedCtrl = authCtrl.replace(
    /module\.exports\s*=\s*\{([\s\S]*?)\};/,
    (full, body) => {
      const additions = [];
      if (!/\bcompleteLogin\b/.test(body)) additions.push("  completeLogin,");
      if (!/\bgetSecurityForRole\b/.test(body)) additions.push("  getSecurityForRole,");
      const trimmed = body.trimEnd().replace(/,?$/, ",");
      return "module.exports = {" + trimmed + "\n" + additions.join("\n") + "\n};";
    }
  );
  if (updatedCtrl === authCtrl) {
    throw new Error("Could not locate module.exports in authController.js");
  }
  writeChecked(authCtrlPath, updatedCtrl, true, "backend/src/controllers/authController.js (exported completeLogin & getSecurityForRole)");
} else {
  console.log("[SKIP] authController.js already exports completeLogin.");
}

// -----------------------------------------------------------------------------
// 4. Controller: backend/src/controllers/qrAuthController.js
// -----------------------------------------------------------------------------
const qrCtrlCode = `const crypto = require("crypto");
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
  if (/edg\\//i.test(s)) browser = "Edge";
  else if (/opr\\/|opera/i.test(s)) browser = "Opera";
  else if (/chrome\\//i.test(s) && !/edg\\//i.test(s)) browser = "Chrome";
  else if (/firefox\\//i.test(s)) browser = "Firefox";
  else if (/safari\\//i.test(s) && !/chrome\\//i.test(s)) browser = "Safari";

  return browser + " on " + os;
}

function isAllowedOrigin(candidate) {
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1") return true;
    if (/^192\\.168\\.\\d{1,3}\\.\\d{1,3}$/.test(h)) return true;
    if (/^10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$/.test(h)) return true;
    if (/^172\\.(1[6-9]|2\\d|3[0-1])\\.\\d{1,3}\\.\\d{1,3}$/.test(h)) return true;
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
    return process.env.CLIENT_URL.replace(/\\/$/, "");
  }
  return "http://localhost:5174";
}

function formatPairCode(code) {
  const digits = String(code || "").replace(/\\D/g, "").slice(0, 6);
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
        dark: "#065693",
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

  const isLocalhost = /^https?:\\/\\/(localhost|127\\.0\\.0\\.1)(:\\d+)?$/i.test(origin);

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

  const settings = await getSecurityForRole(user.role);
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
  const digits = String(code || "").replace(/\\D/g, "");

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
`;
writeChecked(
  path.join(backend, "src", "controllers", "qrAuthController.js"),
  qrCtrlCode,
  true,
  "backend/src/controllers/qrAuthController.js"
);

// -----------------------------------------------------------------------------
// 5. Exempt public pre-auth QR routes in backend/src/middleware/csrf.js
//    (approve & reject stay CSRF-protected!)
// -----------------------------------------------------------------------------
const csrfPath = path.join(backend, "src", "middleware", "csrf.js");
let csrfCode = readLf(csrfPath);
if (!csrfCode.includes("/auth/qr/init")) {
  csrfCode = csrfCode.replace(
    '  "/auth/recover-username",',
    '  "/auth/recover-username",\n  "/auth/qr/init",\n  "/auth/qr/claim",\n  "/auth/qr/cancel",'
  );
  writeChecked(csrfPath, csrfCode, true, "backend/src/middleware/csrf.js (exempted init/claim/cancel; approve/reject stay protected)");
} else {
  console.log("[SKIP] csrf.js already lists QR public routes.");
}

// -----------------------------------------------------------------------------
// 6. Wire QR routes into backend/src/routes/authRoutes.js with dedicated rate limits
// -----------------------------------------------------------------------------
const authRoutesPath = path.join(backend, "src", "routes", "authRoutes.js");
let authRoutes = readLf(authRoutesPath);
if (!authRoutes.includes("qrAuthController")) {
  const qrRequire = [
    'const rateLimit = require("express-rate-limit");',
    'const qrAuthController = require("../controllers/qrAuthController");',
    "",
    "const qrInitLimiter = rateLimit({",
    "  windowMs: 15 * 60 * 1000,",
    "  max: 25,",
    "  standardHeaders: true,",
    "  legacyHeaders: false,",
    '  message: { error: "Too many QR codes generated. Please try again in a few minutes." },',
    "});",
    "const qrPollLimiter = rateLimit({",
    "  windowMs: 5 * 60 * 1000,",
    "  max: 200,",
    "  standardHeaders: true,",
    "  legacyHeaders: false,",
    '  message: { error: "Too many QR status checks. Please refresh the login page." },',
    "});",
    "const qrApproveLimiter = rateLimit({",
    "  windowMs: 15 * 60 * 1000,",
    "  max: 25,",
    "  standardHeaders: true,",
    "  legacyHeaders: false,",
    '  message: { error: "Too many QR approval attempts. Please wait a bit." },',
    "});",
  ].join("\n");

  const qrRouteLines = [
    "",
    "// QR Login (WhatsApp-Web style: public init/claim/cancel, auth+CSRF lookup/approve/reject)",
    'router.post("/qr/init", qrInitLimiter, qrAuthController.initQrLogin);',
    'router.post("/qr/claim", qrPollLimiter, qrAuthController.claimQrLogin);',
    'router.post("/qr/cancel", qrPollLimiter, qrAuthController.cancelQrLogin);',
    'router.get("/qr/lookup", requireAuth, qrAuthController.lookupQrLogin);',
    'router.post("/qr/approve", requireAuth, qrApproveLimiter, qrAuthController.approveQrLogin);',
    'router.post("/qr/reject", requireAuth, qrApproveLimiter, qrAuthController.rejectQrLogin);',
  ].join("\n");

  authRoutes = authRoutes.replace(
    'const authController = require("../controllers/authController");',
    'const authController = require("../controllers/authController");\n' + qrRequire
  );
  authRoutes = authRoutes.replace(
    "module.exports = router;",
    qrRouteLines + "\n\nmodule.exports = router;"
  );
  writeChecked(authRoutesPath, authRoutes, true, "backend/src/routes/authRoutes.js (added 6 QR login routes + rate limiters)");
} else {
  console.log("[SKIP] authRoutes.js already wired with QR routes.");
}

// -----------------------------------------------------------------------------
// 7. Add public QR endpoints to PUBLIC_AUTH_PATHS in frontend/src/api/client.js
// -----------------------------------------------------------------------------
const clientPath = path.join(frontend, "src", "api", "client.js");
let clientCode = readLf(clientPath);
if (!clientCode.includes("/auth/qr/init")) {
  clientCode = clientCode.replace(
    '  "/auth/refresh",',
    '  "/auth/refresh",\n  "/auth/qr/init",\n  "/auth/qr/claim",\n  "/auth/qr/cancel",'
  );
  writeChecked(clientPath, clientCode, false, "frontend/src/api/client.js (added public QR routes to PUBLIC_AUTH_PATHS)");
} else {
  console.log("[SKIP] client.js already lists public QR routes.");
}

// -----------------------------------------------------------------------------
// 8. Component: frontend/src/components/QrLoginPanel.jsx
// -----------------------------------------------------------------------------
const qrPanelCode = `import { useState, useEffect, useRef, useCallback } from "react";
import api, { setAccessToken } from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { AuthAlert, AuthButton } from "./AuthLayout";

export default function QrLoginPanel({ onBack }) {
  const [qr, setQr] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | pending | approved | expired | cancelled | error
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState(false);

  const tokenRef = useRef("");
  const pollTimerRef = useRef(null);
  const tickTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const initCalledRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (tickTimerRef.current) {
      clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

  const cancelPrevious = useCallback((oldToken) => {
    if (!oldToken) return;
    api.post("/auth/qr/cancel", { token: oldToken }).catch(() => {});
  }, []);

  const startQrSession = useCallback(async () => {
    clearTimers();
    const prevToken = tokenRef.current;
    tokenRef.current = "";
    if (prevToken) cancelPrevious(prevToken);

    setStatus("loading");
    setError("");
    setCopied(false);

    try {
      const { data } = await api.post("/auth/qr/init", {
        origin: window.location.origin,
      });
      if (!mountedRef.current) {
        cancelPrevious(data?.token);
        return;
      }
      tokenRef.current = data.token;
      setQr(data);
      setStatus("pending");

      const expMs = new Date(data.expiresAt).getTime();
      const updateTick = () => {
        const left = Math.max(0, Math.ceil((expMs - Date.now()) / 1000));
        setSecondsLeft(left);
        if (left <= 0) {
          clearTimers();
          setStatus((cur) => (cur === "approved" ? cur : "expired"));
        }
      };
      updateTick();
      tickTimerRef.current = setInterval(updateTick, 1000);

      pollTimerRef.current = setInterval(async () => {
        const activeToken = tokenRef.current;
        if (!activeToken) return;
        try {
          const resp = await api.post("/auth/qr/claim", { token: activeToken });
          const d = resp.data || {};
          if (!mountedRef.current) return;

          if (d.accessToken && d.user) {
            clearTimers();
            tokenRef.current = "";
            setStatus("approved");
            setAccessToken(d.accessToken);
            // Full reload ensures AuthContext hydrates cleanly from the fresh httpOnly refresh cookie
            setTimeout(() => {
              window.location.replace("/dashboard");
            }, 350);
            return;
          }

          if (d.status === "expired") {
            clearTimers();
            setStatus("expired");
          } else if (d.status === "cancelled") {
            clearTimers();
            setStatus("cancelled");
          }
        } catch (pollErr) {
          const code = pollErr?.response?.status;
          if (code === 404 || code === 409 || code === 403) {
            clearTimers();
            setStatus("error");
            setError(getErrorMessage(pollErr, "QR session is no longer valid. Please refresh."));
          }
        }
      }, 2000);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus("error");
      setError(getErrorMessage(err, "Could not generate QR code. Make sure the backend server is running."));
    }
  }, [cancelPrevious, clearTimers]);

  useEffect(() => {
    mountedRef.current = true;
    if (!initCalledRef.current) {
      initCalledRef.current = true;
      startQrSession();
    }
    return () => {
      mountedRef.current = false;
      clearTimers();
      if (tokenRef.current) {
        cancelPrevious(tokenRef.current);
        tokenRef.current = "";
      }
    };
  }, [cancelPrevious, clearTimers, startQrSession]);

  async function handleCopyLink() {
    if (!qr?.approveUrl) return;
    try {
      await navigator.clipboard.writeText(qr.approveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed — please select and copy the link manually.");
    }
  }

  return (
    <div className="space-y-3 text-center">
      {error && <AuthAlert type="danger">{error}</AuthAlert>}

      <div className="flex flex-col items-center justify-center">
        <div
          className="relative flex items-center justify-center rounded-2xl p-2.5"
          style={{
            width: "196px",
            height: "196px",
            background: "rgba(255, 255, 255, 0.94)",
            border: "1px solid rgba(255, 255, 255, 0.95)",
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.12)",
          }}
        >
          {status === "loading" && (
            <div className="text-xs font-medium text-slate-600">Generating QR...</div>
          )}

          {status === "pending" && qr?.qrDataUrl && (
            <img
              src={qr.qrDataUrl}
              alt="Scan to approve ERP login"
              className="w-full h-full object-contain rounded-lg select-none"
              draggable={false}
            />
          )}

          {status === "pending" && !qr?.qrDataUrl && (
            <div className="px-2 text-xs text-slate-700">
              Use the 6-digit pair code below to approve login from a signed-in device.
            </div>
          )}

          {status === "approved" && (
            <div className="space-y-1 text-emerald-700">
              <div className="text-2xl font-bold">\u2713</div>
              <div className="text-xs font-semibold">Approved! Signing in...</div>
            </div>
          )}

          {(status === "expired" || status === "cancelled" || status === "error") && (
            <div className="space-y-2 px-2">
              <div className="text-xs font-semibold text-slate-700">
                {status === "expired"
                  ? "QR Code Expired"
                  : status === "cancelled"
                  ? "Login Request Rejected"
                  : "QR Unavailable"}
              </div>
              <button
                type="button"
                onClick={startQrSession}
                className="px-3 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer"
                style={{ background: "linear-gradient(90deg, #ff9966, #ff6e3a)", border: "none" }}
              >
                Generate New QR
              </button>
            </div>
          )}
        </div>

        {status === "pending" && qr && (
          <div className="mt-2.5 space-y-1">
            <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Pair Code:{" "}
              <span
                className="font-mono font-bold tracking-widest px-2 py-0.5 rounded-lg"
                style={{
                  background: "rgba(255, 255, 255, 0.72)",
                  color: "#065693",
                  border: "1px solid rgba(6, 86, 147, 0.18)",
                }}
              >
                {qr.displayCode}
              </span>
              <span className="ml-2 text-[11px] font-mono" style={{ color: "var(--text-muted)" }}>
                {secondsLeft}s
              </span>
            </div>
            <p className="text-[11px] max-w-sm mx-auto" style={{ color: "var(--text-secondary)" }}>
              Signed-in phone/browser se scan karein ya Account menu \u2192 <strong>Link Device (QR)</strong> mein Pair Code dalein.
            </p>
            {qr.isLocalhost && (
              <p className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                Phone scan ke liye ERP ko LAN IP URL par kholein; same PC testing ke liye neeche link open karein.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={startQrSession}
          disabled={status === "loading" || status === "approved"}
          className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
          style={{
            background: "rgba(255, 255, 255, 0.68)",
            color: "#1e293b",
            border: "1px solid rgba(255, 255, 255, 0.9)",
          }}
        >
          Refresh QR
        </button>

        {qr?.approveUrl && status === "pending" && (
          <>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                background: "rgba(255, 255, 255, 0.68)",
                color: "#1e293b",
                border: "1px solid rgba(255, 255, 255, 0.9)",
              }}
            >
              {copied ? "Copied!" : "Copy Link"}
            </button>
            <a
              href={qr.approveUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-full text-xs font-semibold no-underline"
              style={{
                background: "rgba(6, 86, 147, 0.12)",
                color: "#065693",
                border: "1px solid rgba(6, 86, 147, 0.25)",
              }}
            >
              Open Approval Page
            </a>
          </>
        )}
      </div>

      <AuthButton type="button" variant="secondary" onClick={onBack}>
        Back to Password
      </AuthButton>
    </div>
  );
}
`;
writeChecked(
  path.join(frontend, "src", "components", "QrLoginPanel.jsx"),
  qrPanelCode,
  false,
  "frontend/src/components/QrLoginPanel.jsx"
);

// -----------------------------------------------------------------------------
// 9. Page: frontend/src/pages/QrApprove.jsx
// -----------------------------------------------------------------------------
const qrApproveCode = `import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton } from "../components/AuthLayout";

export const PENDING_QR_STORAGE_KEY = "asm_pending_qr_token";

function extractTokenOrCode(rawInput) {
  const txt = String(rawInput || "").trim();
  if (!txt) return {};
  if (/^https?:\\/\\//i.test(txt)) {
    try {
      const u = new URL(txt);
      const t = u.searchParams.get("t") || u.searchParams.get("token");
      if (t) return { token: t };
    } catch {}
  }
  const digits = txt.replace(/\\D/g, "");
  if (digits.length === 6 && /^[\\d\\s-]+$/.test(txt)) {
    return { code: digits };
  }
  if (txt.length >= 16) return { token: txt };
  return {};
}

export default function QrApprove() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [inputValue, setInputValue] = useState("");
  const [activeQuery, setActiveQuery] = useState(null); // { token } | { code }
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneMsg, setDoneMsg] = useState("");

  const urlToken = params.get("t") || params.get("token") || "";
  const urlCode = params.get("code") || "";

  // Remember scanned token if user needs to sign in first on this device
  useEffect(() => {
    if (urlToken) {
      try { sessionStorage.setItem(PENDING_QR_STORAGE_KEY, urlToken); } catch {}
    }
  }, [urlToken]);

  const fetchPreview = useCallback(async (queryObj) => {
    if (!queryObj || (!queryObj.token && !queryObj.code)) return;
    setBusy(true);
    setError("");
    setDoneMsg("");
    setPreview(null);
    try {
      const { data } = await api.get("/auth/qr/lookup", { params: queryObj });
      setPreview(data);
      setActiveQuery(queryObj);
    } catch (err) {
      setError(getErrorMessage(err, "No active QR login request found."));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    let storedToken = "";
    try { storedToken = sessionStorage.getItem(PENDING_QR_STORAGE_KEY) || ""; } catch {}
    const token = urlToken || storedToken;
    if (token) {
      fetchPreview({ token });
    } else if (urlCode) {
      setInputValue(urlCode);
      fetchPreview({ code: urlCode.replace(/\\D/g, "") });
    }
  }, [authLoading, user, urlToken, urlCode, fetchPreview]);

  function clearPendingStorage() {
    try { sessionStorage.removeItem(PENDING_QR_STORAGE_KEY); } catch {}
  }

  async function handleLookupSubmit(e) {
    e.preventDefault();
    const q = extractTokenOrCode(inputValue);
    if (!q.token && !q.code) {
      setError("Enter a valid 6-digit Pair Code or paste the QR approval link.");
      return;
    }
    await fetchPreview(q);
  }

  async function handleApprove() {
    if (!activeQuery) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/qr/approve", activeQuery);
      clearPendingStorage();
      setDoneMsg(data?.message || "Login approved! Check your other screen.");
      setPreview((p) => (p ? { ...p, status: "approved" } : null));
    } catch (err) {
      setError(getErrorMessage(err, "Could not approve QR login."));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!activeQuery) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/qr/reject", activeQuery);
      clearPendingStorage();
      setDoneMsg(data?.message || "QR login request rejected.");
      setPreview((p) => (p ? { ...p, status: "cancelled" } : null));
    } catch (err) {
      setError(getErrorMessage(err, "Could not reject request."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Approve QR Login"
      subtitle="Link another browser or desktop session to your signed-in account"
      showBackLink={true}
    >
      <AuthCard>
        {authLoading ? (
          <div className="text-center text-sm py-6" style={{ color: "var(--text-secondary)" }}>
            Checking your session...
          </div>
        ) : !user ? (
          <div className="space-y-4 text-center">
            <AuthAlert type="info">
              Pehle is device par apne ERP account se Sign In karein. Sign In hote hi aap yahan wapas aa kar QR login approve kar payenge.
            </AuthAlert>
            <Link to="/login" className="block no-underline">
              <AuthButton type="button">Sign In to Continue</AuthButton>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="text-xs px-3 py-2 rounded-xl text-center"
              style={{ background: "rgba(6, 86, 147, 0.10)", color: "var(--text-primary)" }}
            >
              Signed in as <strong>{user.fullName}</strong> ({user.role} \u2022 {user.loginId})
            </div>

            {error && <AuthAlert type="danger">{error}</AuthAlert>}
            {doneMsg && <AuthAlert type="info">{doneMsg}</AuthAlert>}

            {!preview && !doneMsg && (
              <form onSubmit={handleLookupSubmit} className="space-y-3">
                <div>
                  <label htmlFor="qrPairCode" className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                    6-Digit Pair Code or Scanned Link
                  </label>
                  <AuthInput
                    id="qrPairCode"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="e.g., 482-915 or paste QR link"
                    disabled={busy}
                  />
                </div>
                <AuthButton type="submit" loading={busy}>
                  Verify Code
                </AuthButton>
              </form>
            )}

            {preview && preview.status === "pending" && !doneMsg && (
              <div className="space-y-4">
                <div
                  className="rounded-2xl p-4 text-left space-y-1.5 text-sm"
                  style={{
                    background: "rgba(255, 255, 255, 0.60)",
                    border: "1px solid rgba(255, 255, 255, 0.85)",
                    color: "#1e293b",
                  }}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    New Sign-In Request
                  </div>
                  <div><strong>Pair Code:</strong> <span className="font-mono">{preview.displayCode}</span></div>
                  <div><strong>Device:</strong> {preview.requesterDevice}</div>
                  <div><strong>IP Address:</strong> <span className="font-mono text-xs">{preview.requesterIp}</span></div>
                  <div className="text-[11px] text-slate-600 pt-1">
                    Sirf tabhi Approve karein jab yeh login screen aapne khud kholi ho.
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <AuthButton type="button" loading={busy} onClick={handleApprove}>
                    Approve Login
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" disabled={busy} onClick={handleReject}>
                    Reject
                  </AuthButton>
                </div>
              </div>
            )}

            {preview && preview.status !== "pending" && !doneMsg && (
              <div className="space-y-3 text-center">
                <AuthAlert type="info">
                  This QR request is already <strong>{preview.status}</strong>.
                </AuthAlert>
                <AuthButton type="button" variant="secondary" onClick={() => { setPreview(null); clearPendingStorage(); }}>
                  Enter Another Code
                </AuthButton>
              </div>
            )}

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="text-xs font-semibold bg-transparent border-0 cursor-pointer underline"
                style={{ color: "var(--text-secondary)" }}
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
`;
writeChecked(
  path.join(frontend, "src", "pages", "QrApprove.jsx"),
  qrApproveCode,
  false,
  "frontend/src/pages/QrApprove.jsx"
);

// -----------------------------------------------------------------------------
// 10. Wire QrLoginPanel + pending QR redirect into frontend/src/pages/Login.jsx
// -----------------------------------------------------------------------------
const loginPath = path.join(frontend, "src", "pages", "Login.jsx");
let loginCode = readLf(loginPath);
if (!loginCode.includes("QrLoginPanel")) {
  loginCode = loginCode.replace(
    "import PasswordInput from '../components/PasswordInput';",
    "import PasswordInput from '../components/PasswordInput';\nimport QrLoginPanel from '../components/QrLoginPanel';"
  );
  loginCode = loginCode.replace(
    "navigate('/dashboard', { replace: true });",
    "let pendingQr = '';\n      try { pendingQr = sessionStorage.getItem('asm_pending_qr_token') || ''; } catch {}\n      navigate(pendingQr ? '/qr-approve' : '/dashboard', { replace: true });"
  );
  const oldQrBlock = [
    "        {showQr ? (",
    "          <div className='space-y-6 text-center'>",
    "            <div style={{ color: 'var(--text-secondary)' }}>",
    "              <p className='mb-2'>Scan the QR code with the mobile app to log in.</p>",
    "              <p className='text-sm'>QR code generator would go here.</p>",
    "            </div>",
    "            <AuthButton type='button' variant='secondary' onClick={() => setShowQr(false)}>",
    "              Back to Password",
    "            </AuthButton>",
    "          </div>",
    "        ) : (",
  ].join("\n");
  if (!loginCode.includes(oldQrBlock)) {
    throw new Error("Could not match placeholder QR block in Login.jsx");
  }
  loginCode = loginCode.replace(
    oldQrBlock,
    "        {showQr ? (\n          <QrLoginPanel onBack={() => setShowQr(false)} />\n        ) : ("
  );
  writeChecked(loginPath, loginCode, false, "frontend/src/pages/Login.jsx (wired live QrLoginPanel + post-login QR redirect)");
} else {
  console.log("[SKIP] Login.jsx already uses QrLoginPanel.");
}

// -----------------------------------------------------------------------------
// 11. Add /qr-approve route in frontend/src/App.jsx
// -----------------------------------------------------------------------------
const appPath = path.join(frontend, "src", "App.jsx");
let appCode = readLf(appPath);
if (!appCode.includes("/qr-approve")) {
  appCode = appCode.replace(
    'const OtpLogin = lazy(() => import("./pages/OtpLogin"));',
    'const OtpLogin = lazy(() => import("./pages/OtpLogin"));\nconst QrApprove = lazy(() => import("./pages/QrApprove"));'
  );
  appCode = appCode.replace(
    '<Route path="/otp-login" element={<OtpLogin />} />',
    '<Route path="/otp-login" element={<OtpLogin />} />\n                <Route path="/qr-approve" element={<QrApprove />} />'
  );
  writeChecked(appPath, appCode, false, "frontend/src/App.jsx (added /qr-approve route)");
} else {
  console.log("[SKIP] App.jsx already has /qr-approve route.");
}

// -----------------------------------------------------------------------------
// 12. Add "Link Device (QR)" shortcut in ASMLayout.jsx account dropdown
// -----------------------------------------------------------------------------
const layoutPath = path.join(frontend, "src", "components", "ASMLayout.jsx");
if (fs.existsSync(layoutPath)) {
  let layoutCode = readLf(layoutPath);
  if (!layoutCode.includes("/qr-approve")) {
    const anchor = '<Link to="/change-password" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>\n                    <Icon name="shield" size={15} /> Change Password\n                  </Link>';
    const qrLink = anchor + '\n                  <Link to="/qr-approve" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>\n                    <Icon name="checkSquare" size={15} /> Link Device (QR)\n                  </Link>';
    if (layoutCode.includes(anchor)) {
      layoutCode = layoutCode.replace(anchor, qrLink);
      writeChecked(layoutPath, layoutCode, false, "frontend/src/components/ASMLayout.jsx (added Link Device (QR) menu item)");
    } else {
      console.log("[INFO] ASMLayout.jsx dropdown anchor not matched; /qr-approve still works directly via URL.");
    }
  }
}

// -----------------------------------------------------------------------------
// 13. Remove unused api.qrserver.com preconnect/prefetch (tokens stay 100% local!)
// -----------------------------------------------------------------------------
const idxHtmlPath = path.join(frontend, "index.html");
if (fs.existsSync(idxHtmlPath)) {
  let html = readLf(idxHtmlPath);
  const nextHtml = html
    .replace(/[ \t]*<link[^>]*api\.qrserver\.com[^>]*>\n?/g, "");
  if (nextHtml !== html) {
    writeChecked(idxHtmlPath, nextHtml, false, "frontend/index.html (removed unused api.qrserver.com preconnect)");
  }
}

// -----------------------------------------------------------------------------
// 14. Sync QrLoginSession table in SQLite + test local QR image generation + build check
// -----------------------------------------------------------------------------
(async () => {
  console.log("\n=== 2. Verify SQLite QrLoginSession Table & Local QR Generator ===");
  const { sequelize, QrLoginSession } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await QrLoginSession.sync();
    console.log("[PASS] SQLite table qr_login_sessions ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  try {
    const QRCode = require("qrcode");
    const testUrl = await QRCode.toDataURL("http://localhost:5174/qr-approve?t=test-check", { width: 120 });
    console.log("[PASS] Local QR generator working (data URL length: " + testUrl.length + ").");
  } catch (e) {
    console.log("[WARN] qrcode package not loaded: " + e.message + " (6-digit Pair Code fallback will still work).");
  }

  console.log("\n=== 3. Verify Frontend Production Build (vite build) ===");
  try {
    execSync("npm run build", { cwd: frontend, stdio: "inherit" });
    console.log("\n[PASS] Complete QR Login system installed & built cleanly!");
    console.log("Backups saved in: " + bakDir);
  } catch {
    console.log("\n[ROLLBACK] Build failed — restoring modified files...");
    for (let i = modified.length - 1; i >= 0; i--) {
      const m = modified[i];
      if (m.existed && m.bak && fs.existsSync(m.bak)) {
        fs.copyFileSync(m.bak, m.fp);
        console.log("[RESTORED] " + path.relative(root, m.fp));
      } else if (!m.existed && fs.existsSync(m.fp)) {
        fs.unlinkSync(m.fp);
        console.log("[REMOVED] " + path.relative(root, m.fp));
      }
    }
    process.exit(1);
  }
})().catch((err) => {
  console.error("[ERR]", err);
  process.exit(1);
});