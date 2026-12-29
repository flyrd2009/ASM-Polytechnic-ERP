const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { requireAuth } = require("../middleware/auth");
const FeeRecord = require("../models/FeeRecord");

const router = express.Router();

function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error("Razorpay keys are not configured in .env");
  }
  return new Razorpay({ key_id, key_secret });
}

router.post("/create-order", requireAuth, async (req, res) => {
  try {
    const amountInRupees = Number(req.body.amount);
    if (!Number.isFinite(amountInRupees) || amountInRupees <= 0) {
      return res.status(400).json({ error: "Valid payment amount is required." });
    }
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: Math.round(amountInRupees * 100),
      currency: "INR",
      receipt: `fee_${req.body.feeId || "gen"}_${Date.now()}`,
      notes: {
        feeId: String(req.body.feeId || ""),
        userId: String(req.user?.id || ""),
      },
    });
    return res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error("[Razorpay] create-order error:", err.message);
    return res.status(500).json({ error: err.message || "Failed to create payment order." });
  }
});

router.post("/verify", requireAuth, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, feeId } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Missing Razorpay verification fields." });
    }
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(500).json({ error: "Razorpay secret is not configured." });
    }
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const isValid =
      expectedSignature.length === razorpay_signature.length &&
      crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(razorpay_signature));

    if (!isValid) {
      return res.status(400).json({ error: "Invalid payment signature." });
    }

    let feeUpdated = false;
    if (feeId) {
      const fee = await FeeRecord.findByPk(feeId);
      if (fee) {
        fee.status = "paid";
        fee.paymentDate = new Date().toISOString().slice(0, 10);
        fee.transactionId = razorpay_payment_id;
        await fee.save();
        feeUpdated = true;
      }
    }

    return res.json({
      verified: true,
      feeUpdated,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
    });
  } catch (err) {
    console.error("[Razorpay] verify error:", err.message);
    return res.status(500).json({ error: "Payment verification failed." });
  }
});

module.exports = router;