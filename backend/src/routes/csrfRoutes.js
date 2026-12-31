const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const { issueCsrfToken } = require("../middleware/csrf");

// A small endpoint for the frontend to force a CSRF token refresh without
// re-logging in. The token is stored on the Session row and issued during
// login; this allows a benign "rotation" if the UI suspects a token was
// compromised.
router.post("/refresh-csrf", requireAuth, async (req, res) => {
  try {
    // Find this user's current active session that matches the refresh cookie.
    // The session id is stored in the access token payload as sid, so the
    // client never needs to send its own session id.
    const { verifyRefreshToken, hashToken } = require("../utils/token");
    const token = (req.cookies && req.cookies.refreshToken) || req.get("x-refresh-token") || (req.body && req.body.refreshToken);
    if (!token) return res.status(401).json({ error: "No session." });

    const payload = verifyRefreshToken(token);
    const { Session } = require("../models");
    const cookieValue = token;
    const session = await Session.findOne({
      where: { userId: payload.sub, refreshTokenHash: hashToken(cookieValue), isActive: true },
    });
    if (!session) return res.status(401).json({ error: "No active session." });

    const newCsrfToken = await issueCsrfToken(session.id);
    res.cookie("csrfToken", newCsrfToken, { httpOnly: false, sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    return res.status(200).json({ message: "CSRF token refreshed.", csrfToken: newCsrfToken });
  } catch (e) {
    return res.status(401).json({ error: "Session expired." });
  }
});

module.exports = router;