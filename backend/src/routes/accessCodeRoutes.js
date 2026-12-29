const express = require("express");
const crypto = require("crypto");
let bcrypt;
try { bcrypt = require("bcryptjs"); } catch { bcrypt = require("bcrypt"); }
const router = express.Router();

const db = require("../config/db");
const sequelize = db.sequelize || db;
const { User, Session } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { signAccessToken, signRefreshToken, hashToken } = require("../utils/token");

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

// POST /api/access-codes  (Owner creates a time-limited delegated access code)
router.post("/", requireAuth, async (req, res) => {
  try {
    const durationMinutes = Math.max(1, Math.min(1440, Number(req.body.durationMinutes) || 30));
    const inactivityMinutes = Math.max(1, Math.min(120, Number(req.body.inactivityMinutes) || 15));
    const label = String(req.body.label || "").trim().slice(0, 80) || "Temporary access";

    const plainCode = generateCode();
    const codeHash = await bcrypt.hash(plainCode, 10);
    const id = crypto.randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);

    await sequelize.query(
      `INSERT INTO delegated_access_codes
         (id, owner_user_id, code_hash, label, duration_minutes, inactivity_minutes, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      {
        replacements: [
          id,
          req.user.sub,
          codeHash,
          label,
          durationMinutes,
          inactivityMinutes,
          expiresAt.toISOString(),
          now.toISOString(),
        ],
      }
    );

    return res.status(201).json({
      id,
      accessCode: plainCode, // Shown once only
      label,
      durationMinutes,
      inactivityMinutes,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error("[access-codes POST]", err);
    return res.status(500).json({ error: "Failed to create access code." });
  }
});

// GET /api/access-codes  (Owner lists their delegated access codes)
router.get("/", requireAuth, async (req, res) => {
  try {
    const [rows] = await sequelize.query(
      `SELECT id, label, duration_minutes, inactivity_minutes, expires_at, used_at, revoked_at, created_at
       FROM delegated_access_codes
       WHERE owner_user_id = ?
       ORDER BY created_at DESC
       LIMIT 50;`,
      { replacements: [req.user.sub] }
    );
    return res.json({ codes: rows });
  } catch (err) {
    console.error("[access-codes GET]", err);
    return res.status(500).json({ error: "Failed to load access codes." });
  }
});

// DELETE /api/access-codes/:id  (Owner revokes a code immediately)
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const now = new Date().toISOString();
    await sequelize.query(
      `UPDATE delegated_access_codes
       SET revoked_at = ?
       WHERE id = ? AND owner_user_id = ? AND revoked_at IS NULL;`,
      { replacements: [now, req.params.id, req.user.sub] }
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error("[access-codes DELETE]", err);
    return res.status(500).json({ error: "Failed to revoke access code." });
  }
});

// POST /api/access-codes/login  (Public: log in using loginId + accessCode)
router.post("/login", async (req, res) => {
  try {
    const loginId = String(req.body.loginId || "").trim();
    const accessCode = String(req.body.accessCode || "").trim().toUpperCase();
    if (!loginId || !accessCode) {
      return res.status(400).json({ error: "Login ID and access code are required." });
    }

    const user = await User.findOne({ where: { loginId } });
    if (!user) return res.status(401).json({ error: "Invalid login ID or access code." });

    const [candidates] = await sequelize.query(
      `SELECT * FROM delegated_access_codes
       WHERE owner_user_id = ? AND revoked_at IS NULL AND expires_at > ?
       ORDER BY created_at DESC;`,
      { replacements: [user.id, new Date().toISOString()] }
    );

    let matched = null;
    for (const row of candidates) {
      if (await bcrypt.compare(accessCode, row.code_hash)) {
        matched = row;
        break;
      }
    }
    if (!matched) {
      return res.status(401).json({ error: "Invalid, expired, or revoked access code." });
    }

    const nowIso = new Date().toISOString();
    await sequelize.query(
      `UPDATE delegated_access_codes SET used_at = ? WHERE id = ?;`,
      { replacements: [nowIso, matched.id] }
    );

    const refreshToken = signRefreshToken(user);
    const refreshHash = hashToken(refreshToken);
    const accessToken = signAccessToken(user);
    const expiresAt = new Date(matched.expires_at);

    try {
      // SINGLE_SESSION_ENFORCED: invalidate all previous sessions for this user across all roles
await Session.update({ isActive: false }, { where: { userId: user.id, isActive: true } });
await Session.create({
        userId: user.id,
        refreshTokenHash: refreshHash,
        previousRefreshTokenHash: null,
        deviceInfo: `Delegated (${matched.label || "Code"})`,
        ipAddress: req.ip || null,
        expiresAt,
      });
    } catch (e) {
      console.warn("[access-codes login] Session log skipped:", e.message);
    }

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });

    return res.json({
      accessToken,
      delegated: true,
      expiresAt: matched.expires_at,
      inactivityMinutes: matched.inactivity_minutes,
      user: {
        id: user.id,
        loginId: user.loginId,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        photoUrl: user.photoUrl,
      },
    });
  } catch (err) {
    console.error("[access-codes login]", err);
    return res.status(500).json({ error: "Access code login failed." });
  }
});


// POST /api/access-codes/force-logout-all  (Owner revokes all active codes & sessions across devices)
router.post("/force-logout-all", requireAuth, async (req, res) => {
  try {
    const now = new Date().toISOString();

    // 1. Revoke all active delegated access codes for this user
    await sequelize.query(
      `UPDATE delegated_access_codes
       SET revoked_at = ?
       WHERE owner_user_id = ? AND revoked_at IS NULL;`,
      { replacements: [now, req.user.sub] }
    );

    // 2. Delete all active Session rows for this user
    const deleted = await Session.destroy({
      where: { userId: req.user.sub },
    });

    // 3. Clear current refresh cookie so this tab also logs out cleanly if desired
    res.clearCookie("refreshToken", {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return res.json({
      ok: true,
      sessionsRevoked: deleted,
      message: "All active sessions and access codes have been force-logged out.",
    });
  } catch (err) {
    console.error("[access-codes force-logout-all]", err);
    return res.status(500).json({ error: "Failed to force logout sessions." });
  }
});

// POST /api/access-codes/force-logout/:userId  (Admin force-logouts any user from all devices)
router.post("/force-logout/:userId", requireAuth, async (req, res) => {
  try {
    if (String(req.user.role || "").toLowerCase() !== "admin") {
      return res.status(403).json({ error: "Admin access required." });
    }
    const targetUserId = req.params.userId;
    const now = new Date().toISOString();

    await sequelize.query(
      `UPDATE delegated_access_codes
       SET revoked_at = ?
       WHERE owner_user_id = ? AND revoked_at IS NULL;`,
      { replacements: [now, targetUserId] }
    );

    const deleted = await Session.destroy({
      where: { userId: targetUserId },
    });

    return res.json({
      ok: true,
      sessionsRevoked: deleted,
      message: "User has been force-logged out from all devices.",
    });
  } catch (err) {
    console.error("[access-codes force-logout user]", err);
    return res.status(500).json({ error: "Failed to force logout user." });
  }
});

module.exports = router;