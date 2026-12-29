const express = require("express");
const router = express.Router();
const { Notification } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { serializeNotification } = require("../utils/notifier");

router.use(requireAuth);

// GET /api/notifications — strictly scoped to req.user.sub
router.get("/", async (req, res) => {
  const limitRaw = Number(req.query.limit || 30);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
  const unreadOnly = String(req.query.unreadOnly || "").toLowerCase() === "true";

  const where = { recipientUserId: req.user.sub };
  if (unreadOnly) where.isRead = false;

  const [rows, unreadCount] = await Promise.all([
    Notification.findAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
    }),
    Notification.count({
      where: { recipientUserId: req.user.sub, isRead: false },
    }),
  ]);

  return res.json({
    notifications: rows.map(serializeNotification),
    unreadCount,
  });
});

// GET /api/notifications/unread-count
router.get("/unread-count", async (req, res) => {
  const unreadCount = await Notification.count({
    where: { recipientUserId: req.user.sub, isRead: false },
  });
  return res.json({ unreadCount });
});

// PATCH /api/notifications/read-all
router.patch("/read-all", async (req, res) => {
  const [updated] = await Notification.update(
    { isRead: true, readAt: new Date() },
    { where: { recipientUserId: req.user.sub, isRead: false } }
  );
  return res.json({ updated: Number(updated || 0), unreadCount: 0 });
});

// PATCH /api/notifications/:id/read
router.patch("/:id/read", async (req, res) => {
  const notif = await Notification.findOne({
    where: { id: req.params.id, recipientUserId: req.user.sub },
  });
  if (!notif) return res.status(404).json({ error: "Notification not found." });

  if (!notif.isRead) {
    notif.isRead = true;
    notif.readAt = new Date();
    await notif.save();
  }
  const unreadCount = await Notification.count({
    where: { recipientUserId: req.user.sub, isRead: false },
  });
  return res.json({ notification: serializeNotification(notif), unreadCount });
});

// DELETE /api/notifications/:id
router.delete("/:id", async (req, res) => {
  const deleted = await Notification.destroy({
    where: { id: req.params.id, recipientUserId: req.user.sub },
  });
  if (!deleted) return res.status(404).json({ error: "Notification not found." });
  const unreadCount = await Notification.count({
    where: { recipientUserId: req.user.sub, isRead: false },
  });
  return res.json({ deleted: true, unreadCount });
});

module.exports = router;