const express = require("express");
const fs = require("fs");
const path = require("path");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const wa = require("../utils/whatsapp");

const router = express.Router();
router.use(requireAuth, requireRole("admin", "director"));

const envPath = path.resolve(__dirname, "../../.env");

function upsertEnvKey(content, key, value) {
  const re = new RegExp(`^${key}=.*$`, "m");
  if (re.test(content)) return content.replace(re, `${key}=${value}`);
  const sep = content.endsWith("\n") || content.length === 0 ? "" : "\n";
  return `${content}${sep}${key}=${value}\n`;
}

// WhatsApp Gateway status + QR (admin only)
router.get("/whatsapp/status", (req, res) => {
  const s = typeof wa.getWhatsAppStatus === "function" ? wa.getWhatsAppStatus() : {};
  const st = String(s.status || "").toLowerCase();
  return res.json({
    connected: st === "connected" || st === "open" || st === "ready",
    status: s.status || "disconnected",
    lastQr: s.lastQr || null,
    lastQrAt: s.lastQrAt || null,
    lastError: s.lastError || null,
  });
});

// Razorpay settings (masked secret)
router.get("/razorpay", (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const hasSecret = Boolean(process.env.RAZORPAY_KEY_SECRET);
  return res.json({
    keyId,
    configured: Boolean(keyId && hasSecret),
    hasSecret,
    mode: keyId.startsWith("rzp_live_") ? "live" : keyId.startsWith("rzp_test_") ? "test" : "unset",
  });
});

// Save Razorpay keys to .env and update process.env live
router.post("/razorpay", (req, res) => {
  try {
    const keyId = String(req.body.keyId || "").trim();
    const keySecret = String(req.body.keySecret || "").trim();
    if (!keyId || !keySecret) {
      return res.status(400).json({ error: "Both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required." });
    }
    let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
    content = upsertEnvKey(content, "RAZORPAY_KEY_ID", keyId);
    content = upsertEnvKey(content, "RAZORPAY_KEY_SECRET", keySecret);
    fs.writeFileSync(envPath, content, "utf8");

    process.env.RAZORPAY_KEY_ID = keyId;
    process.env.RAZORPAY_KEY_SECRET = keySecret;

    return res.json({
      saved: true,
      keyId,
      mode: keyId.startsWith("rzp_live_") ? "live" : "test",
    });
  } catch (err) {
    console.error("[AdminIntegrations] Razorpay save error:", err.message);
    return res.status(500).json({ error: "Failed to save Razorpay keys." });
  }
});


// Disconnect WhatsApp session, clear .wa-auth, and generate fresh QR
router.post("/whatsapp/disconnect", async (req, res) => {
  try {
    if (typeof wa.disconnectWhatsApp === "function") {
      await wa.disconnectWhatsApp();
      return res.json({ disconnected: true, message: "WhatsApp disconnected. Generating a new QR code..." });
    }
    return res.status(501).json({ error: "disconnectWhatsApp helper not available." });
  } catch (err) {
    console.error("[AdminIntegrations] WhatsApp disconnect error:", err.message);
    return res.status(500).json({ error: "Failed to disconnect WhatsApp." });
  }
});

module.exports = router;