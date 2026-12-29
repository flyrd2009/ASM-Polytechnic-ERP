const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { sequelize, User } = require("../models");
const { broadcastUpdate } = require("../utils/realtime");
const { sendMail } = require("../utils/mailer");
const { sendWhatsAppMessage } = require("../utils/whatsapp");

const router = express.Router();
const defineModel = require("../models/EnrollmentRequest");
const EnrollmentRequest = sequelize.models.EnrollmentRequest || defineModel(sequelize);

// Ensure table exists automatically on first load (works with SQLite/sql.js & Postgres)
EnrollmentRequest.sync().catch((err) => console.error("EnrollmentRequest sync warning:", err.message));

// Admin: generate a shareable role-specific form link
router.post("/generate-link", async (req, res) => {
  try {
    const { role } = req.body || {};
    if (!["student", "faculty", "staff"].includes(role)) {
      return res.status(400).json({ error: "Role must be student, faculty, or staff." });
    }
    const token = crypto.randomBytes(16).toString("hex");
    await EnrollmentRequest.create({ token, role, status: "invited" });
    const baseUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
    return res.json({ token, role, link: `${baseUrl}/enroll/${token}` });
  } catch (err) {
    console.error("generate-link error:", err);
    return res.status(500).json({ error: "Failed to generate enrollment link." });
  }
});

// Public: fetch form metadata by token
router.get("/form/:token", async (req, res) => {
  try {
    const row = await EnrollmentRequest.findOne({ where: { token: req.params.token } });
    if (!row) return res.status(404).json({ error: "Invalid or expired enrollment link." });
    return res.json({ token: row.token, role: row.role, status: row.status });
  } catch (err) {
    return res.status(500).json({ error: "Could not load form." });
  }
});

// Public: submit filled form -> enters pending admin queue in real time
router.post("/form/:token/submit", async (req, res) => {
  try {
    const row = await EnrollmentRequest.findOne({ where: { token: req.params.token } });
    if (!row || row.status !== "invited") {
      return res.status(400).json({ error: "This link has already been submitted or is invalid." });
    }
    const { fullName, email, phone, ...details } = req.body || {};
    if (!fullName || (!email && !phone)) {
      return res.status(400).json({ error: "Full name and at least email or phone are required." });
    }
    await row.update({
      fullName: String(fullName).trim(),
      email: email ? String(email).trim() : null,
      phone: phone ? String(phone).trim() : null,
      payload: details,
      status: "pending",
    });
    broadcastUpdate("EnrollmentRequest", { action: "submitted", id: row.id, role: row.role, fullName: row.fullName });
    return res.json({ ok: true, message: "Submitted for admin review and approval." });
  } catch (err) {
    console.error("enrollment submit error:", err);
    return res.status(500).json({ error: "Submission failed." });
  }
});

// Admin: list submitted requests
router.get("/requests", async (req, res) => {
  try {
    const rows = await EnrollmentRequest.findAll({
      where: { status: ["pending", "approved", "rejected"] },
      order: [["createdAt", "DESC"]],
    });
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load enrollment requests." });
  }
});

// Admin: approve -> create User + temp password -> send Email & WhatsApp -> broadcast live
router.post("/requests/:id/approve", async (req, res) => {
  try {
    const row = await EnrollmentRequest.findByPk(req.params.id);
    if (!row || row.status !== "pending") {
      return res.status(404).json({ error: "Pending request not found." });
    }

    const prefix = row.role === "student" ? "STU" : "FAC";
    const loginId = `${prefix}-${Date.now().toString().slice(-6)}`;
    const tempPassword = crypto.randomBytes(4).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const user = await User.create({
      loginId,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      role: row.role === "staff" ? "faculty" : row.role,
      passwordHash,
      status: "active",
      mustChangePassword: true,
    });

    await row.update({
      status: "approved",
      createdUserId: user.id,
      createdLoginId: loginId,
      reviewedBy: req.user?.id || null,
      reviewedAt: new Date(),
    });

    const msg = `Welcome to ASM Polytechnic!\nLogin ID: ${loginId}\nTemporary Password: ${tempPassword}\nPlease log in and change your password.`;
    const html = `<p>Welcome to <strong>ASM Polytechnic</strong>!</p><p><strong>Login ID:</strong> ${loginId}<br/><strong>Temporary Password:</strong> ${tempPassword}</p><p>Please log in and change your password.</p>`;

    await Promise.allSettled([
      row.email ? sendMail({ to: row.email, subject: "Your ASM Polytechnic ERP Credentials", html, text: msg }) : Promise.resolve(),
      row.phone ? sendWhatsAppMessage(row.phone, msg) : Promise.resolve(),
    ]);

    broadcastUpdate("EnrollmentRequest", { action: "approved", id: row.id, userId: user.id, loginId });
    broadcastUpdate("User", { action: "created", id: user.id });

    return res.json({ ok: true, loginId, tempPassword, userId: user.id });
  } catch (err) {
    console.error("enrollment approve error:", err);
    return res.status(500).json({ error: err.message || "Approval failed." });
  }
});

// Admin: reject
router.post("/requests/:id/reject", async (req, res) => {
  try {
    const row = await EnrollmentRequest.findByPk(req.params.id);
    if (!row || row.status !== "pending") {
      return res.status(404).json({ error: "Pending request not found." });
    }
    await row.update({ status: "rejected", reviewedBy: req.user?.id || null, reviewedAt: new Date() });
    broadcastUpdate("EnrollmentRequest", { action: "rejected", id: row.id });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Reject failed." });
  }
});

module.exports = router;