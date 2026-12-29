const { verifyAccessToken, verifyRefreshToken, hashToken } = require("../utils/token");
const { csrfProtection } = require("./csrf");

const ENFORCE_CSRF = true;

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = payload; // { sub, role, loginId, sid }
    if (ENFORCE_CSRF && req.user && req.user.sid) {
      return csrfProtection(req, res, next);
    }
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired access token." });
  }
}

// Used by EventSource (SSE) and direct browser file links (<a target="_blank"> / <img>)
// where Authorization headers cannot be attached.
async function requireSessionCookieOrAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (bearer) {
    try {
      req.user = verifyAccessToken(bearer);
      return next();
    } catch {
      // fall through to httpOnly refresh cookie if access token expired
    }
  }

  const hasBearer = Boolean(req.headers.authorization && req.headers.authorization.startsWith("Bearer "));
  const cookieToken = hasBearer ? null : (req.cookies && req.cookies.refreshToken);
  if (!cookieToken) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = verifyRefreshToken(cookieToken);
    const { Session, User } = require("../models");
    const session = await Session.findOne({
      where: { userId: payload.sub, refreshTokenHash: hashToken(cookieToken), isActive: true },
      attributes: ["id", "userId"],
    });
    if (!session) {
      return res.status(401).json({ error: "Session expired." });
    }
    const user = await User.findByPk(payload.sub, { attributes: ["id", "role", "status", "loginId"] });
    if (!user || user.status !== "active") {
      return res.status(401).json({ error: "Account inactive." });
    }
    req.user = { sub: user.id, role: user.role, loginId: user.loginId, sid: session.id };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session." });
  }
}

module.exports = { requireAuth, requireSessionCookieOrAuth };
