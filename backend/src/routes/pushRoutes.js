const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const PushSubscription = require("../models/PushSubscription");
const { assertPublicPushEndpoint } = require("../utils/pushEndpointGuard");

router.get("/vapid-public-key", requireAuth, (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
});

router.post("/subscribe", requireAuth, async (req, res) => {
  const { endpoint, keys } = req.body || {};
  if (
    !keys ||
    typeof keys.p256dh !== "string" ||
    typeof keys.auth !== "string" ||
    !keys.p256dh.trim() ||
    !keys.auth.trim() ||
    keys.p256dh.length > 512 ||
    keys.auth.length > 512
  ) {
    return res.status(400).json({ message: "Invalid push subscription keys." });
  }
  const epCheck = await assertPublicPushEndpoint(endpoint, { requireDns: true });
  if (!epCheck.ok) {
    return res.status(400).json({ message: epCheck.reason });
  }
  await PushSubscription.upsert({
    userId: req.user.sub || req.user.id,
    endpoint: epCheck.url,
    p256dh: keys.p256dh.trim(),
    auth: keys.auth.trim(),
    userAgent: String(req.headers["user-agent"] || "").slice(0, 250),
  });
  res.json({ subscribed: true });
});

router.post("/unsubscribe", requireAuth, async (req, res) => {
  const { endpoint } = req.body || {};
  if (typeof endpoint === "string" && endpoint.trim()) {
    await PushSubscription.destroy({
      where: { userId: req.user.sub || req.user.id, endpoint: endpoint.trim() },
    });
  }
  res.json({ unsubscribed: true });
});

module.exports = router;
