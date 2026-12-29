const jwt = require("jsonwebtoken");
const crypto = require("crypto");

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, loginId: user.loginId, sid: user.sid || null },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || "15m" }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, tokenId: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || "7d" }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

// Refresh tokens are stored hashed (like passwords) so a DB leak
// doesn't hand out valid session tokens directly.
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Refresh tokens are single-use: every refresh mints a NEW token and
// retires the old one. Without this, a stolen refresh token keeps working
// forever — it is a 7-day bearer credential that never expires, so the only
// thing that can invalidate it is an explicit logout or an admin action.
// Rotation means a theft is discovered the next time the victim refreshes
// (their old token no longer resolves), and it detects token replay
// attempts, which is the classic signal of an intercepted session.
function rotateRefreshToken(user) {
  const token = signRefreshToken(user);
  return { token, hash: hashToken(token) };
}

function signSelectionToken(allowedUserIds) {
  return jwt.sign(
    { typ: "otp_select", allowedUserIds },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "5m" }
  );
}

function verifySelectionToken(token) {
  const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  if (!payload || payload.typ !== "otp_select" || !Array.isArray(payload.allowedUserIds)) {
    throw new Error("Invalid or expired account selection token.");
  }
  return payload;
}

module.exports = {
  signSelectionToken,
  verifySelectionToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  rotateRefreshToken,
};
