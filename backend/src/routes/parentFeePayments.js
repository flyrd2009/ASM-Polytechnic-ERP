const express = require("express");
const router = express.Router();

function ensurePaymentTable(db) {
  if (!db || !db.prepare) return;
  db.prepare(`
    CREATE TABLE IF NOT EXISTS fee_payment_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      parent_user_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL CHECK (method IN ('upi', 'razorpay')),
      utr_number TEXT,
      razorpay_order_id TEXT,
      razorpay_payment_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending_verification'
        CHECK (status IN ('pending_verification', 'approved', 'rejected')),
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      verified_at DATETIME
    )
  `).run();
}

router.get("/config", (req, res) => {
  res.json({
    upi: {
      enabled: true,
      vpa: process.env.COLLEGE_UPI_ID || "114721520018849@cnrb",
      payeeName: process.env.COLLEGE_UPI_NAME || "ASM Polytechnic Mathura",
    },
    razorpay: {
      enabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      keyId: process.env.RAZORPAY_KEY_ID || null,
    },
  });
});

router.post("/upi-submit", (req, res) => {
  const { studentId, amount, utrNumber, remarks } = req.body;
  const parentUserId = req.user?.sub || req.user?.id || 0;

  if (!studentId || !amount || Number(amount) <= 0) {
    return res.status(400).json({ error: "Valid student and amount are required." });
  }
  const cleanUtr = String(utrNumber || "").trim().toUpperCase();
  if (cleanUtr.length < 6) {
    return res.status(400).json({ error: "Please enter a valid UTR / Transaction ID." });
  }

  const db = req.app.get("db");
  const duplicate = db
    .prepare("SELECT id FROM fee_payment_requests WHERE utr_number = ?")
    .get(cleanUtr);
  if (duplicate) {
    return res.status(409).json({ error: "This UTR / Transaction ID has already been submitted." });
  }

  const info = db
    .prepare(`
      INSERT INTO fee_payment_requests (student_id, parent_user_id, amount, method, utr_number, status, remarks)
      VALUES (?, ?, ?, 'upi', ?, 'pending_verification', ?)
    `)
    .run(studentId, parentUserId, Number(amount), cleanUtr, remarks || null);

  return res.status(201).json({
    id: info.lastInsertRowid,
    status: "pending_verification",
    message: "Payment submitted. Accounts will verify your UTR shortly.",
  });
});

router.post("/razorpay/order", async (req, res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return res.status(503).json({
      error: "Online gateway (Razorpay) is not configured yet. Please use UPI / QR.",
    });
  }
  return res.status(501).json({ error: "Wire Razorpay SDK order creation here when keys are added." });
});

router.get("/history/:studentId", (req, res) => {
  const db = req.app.get("db");
  const rows = db
    .prepare(`
      SELECT id, amount, method, utr_number, status, remarks, created_at, verified_at
      FROM fee_payment_requests
      WHERE student_id = ?
      ORDER BY created_at DESC
    `)
    .all(req.params.studentId);
  res.json(rows);
});

module.exports = { router, ensurePaymentTable };