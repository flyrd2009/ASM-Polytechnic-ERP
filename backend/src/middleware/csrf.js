// CSRF protection for state-changing requests.

// Why this matters here: the refresh token is stored in an httpOnly cookie,
// which browsers send automatically on cross-site requests. A state-changing
// GET is the classic CSRF vector — a malicious page can't READ the cookie,
// but the browser will happily attach it to a request the page issues, and if
// any endpoint treats a GET as an action, the attacker's page performs it
// with the victim's session.
//
// SameSite=strict on the refresh cookie is a strong mitigation but is not a
// guarantee: it is not set on every cookie, it is weaker in older browsers,
// and it does not cover the case where the victim is already on the
// attacker's domain. This middleware is the real control.

const crypto = require("crypto");
const { Op } = require("sequelize");
const { Session } = require("../models");

// GET/HEAD/OPTIONS are read-only and safe by convention. Everything else is
// state-changing and must carry a valid CSRF token.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

// Paths where a CSRF token is not required, because the risk profile is
// different (see server.js for the reasoning behind each).
const EXEMPT_PATHS = [
  "/auth/login",
  "/auth/otp-login/request",
  "/auth/otp-login/verify",
  "/auth/otp-login/select-account",
  "/auth/refresh",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/recover-username",
  "/auth/qr/init",
  "/auth/qr/claim",
  "/auth/qr/cancel",
  // Token refresh itself is exempt: it is the one endpoint that must work
  // without a CSRF token, since it is how a client that has lost its token
  // gets a new one. It is rate-limited and still requires the refresh cookie.
  "/csrf/refresh-csrf",
];

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

// One token per session, rotated on login and logout. Keeping it per-session
// (rather than per-request) means a token stolen in one response is still
// usable until the session rotates — which is the same window any CSRF
// token has, and far simpler than trying to track per-request tokens.
async function issueCsrfToken(sessionId) {
  const token = generateToken();
  await Session.update(
    { csrfToken: token },
    { where: { id: sessionId } }
  );
  return token;
}

// Re-fetch the current token for a session, so callers (login, token
// refresh) can hand it to the browser. The token lives on the Session row.
async function getCsrfToken(sessionId) {
  const session = await Session.findOne({ where: { id: sessionId }, attributes: ["csrfToken"] });
  return session ? session.csrfToken : null;
}

async function verifyCsrfToken(sessionId, token) {
  if (!sessionId || !token) return false;
  const session = await Session.findOne({
    where: { id: sessionId, csrfToken: token },
    attributes: ["id"],
  });
  return !!session;
}

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const reqPath = (req.originalUrl || req.path || "").split("?")[0].replace(/^\/api(?=\/|$)/, "") || "/";
  if (EXEMPT_PATHS.some((p) => reqPath === p || reqPath.startsWith(p + "/"))) return next();

  // The token travels in a NON-httpOnly cookie (readable by JS) or a custom
  // header. A cookie is the usual choice; the header is the robust one
  // because a cross-site request can set arbitrary headers but cannot read
  // cross-site cookies to copy them into a header.
  const token =
    (req.headers["x-csrf-token"] && String(req.headers["x-csrf-token"])) ||
    (req.cookies && req.cookies.csrfToken);

  if (!token) {
    return res.status(403).json({ error: "CSRF token missing. Request blocked.", code: "CSRF_MISSING" });
  }

  // Resolve the session the token must belong to. The session id comes from
  // the verified JWT payload (set by requireAuth), never from a cookie the
  // client could tamper with.
  const sessionId = req.user && req.user.sid;
  if (!sessionId) {
    return res.status(403).json({ error: "CSRF token missing. Request blocked.", code: "CSRF_MISSING" });
  }

  verifyCsrfToken(sessionId, token).then((ok) => {
    if (!ok) return res.status(403).json({ error: "CSRF token invalid. Request blocked.", code: "CSRF_INVALID" });
    next();
  }).catch((err) => next(err));
}

module.exports = { generateToken, issueCsrfToken, getCsrfToken, verifyCsrfToken, csrfProtection };