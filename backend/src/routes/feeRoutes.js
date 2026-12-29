const express = require("express");
const router = express.Router();
const { Op } = require("sequelize");
const feeController = require("../controllers/feeController");
const { FeeRecord, ApprovalRequest } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { validators, validateRequest } = require("../middleware/validators");
const { logAudit, auditMiddleware } = require("../utils/audit");
const { notifyRoles } = require("../utils/notifier");

// Student / Parent - view own / linked child fees
router.get("/my", requireAuth, feeController.getMyFees);

// Library / Accounts / Admin - clearance-only view (NO amounts or receipts exposed to library)
router.get("/clearance/:studentId", requireAuth, requireRole("admin", "accounts", "library", "director"), async (req, res) => {
  const pendingCount = await FeeRecord.count({
    where: {
      studentId: req.params.studentId,
      status: { [Op.in]: ["pending", "partial"] },
    },
  });
  return res.status(200).json({
    studentId: req.params.studentId,
    clearanceStatus: pendingCount === 0 ? "Cleared" : "Pending",
    hasPendingDues: pendingCount > 0,
    pendingCount,
  });
});

// Admin / Accounts - manage fees (audited)
router.get("/", requireAuth, requireRole("admin", "accounts", "director"), feeController.getAllFees);
router.post(
  "/",
  requireAuth,
  requireRole("admin", "accounts", "director"),
  validators.fee,
  validateRequest,
  auditMiddleware("fee.create", "FeeRecord"),
  feeController.createFee
);
router.patch(
  "/:id/pay",
  requireAuth,
  requireRole("admin", "accounts", "director"),
  auditMiddleware("fee.mark_paid", "FeeRecord"),
  feeController.markFeeAsPaid
);

// Block direct financial deletion — reversal entry workflow is mandatory
router.delete("/:id", requireAuth, requireRole("admin", "accounts", "director"), async (req, res) => {
  await logAudit(req, {
    action: "fee.delete_blocked",
    resource: "FeeRecord",
    resourceId: req.params.id,
  });
  return res.status(403).json({
    error: "Direct deletion of financial transactions is prohibited. Use POST /api/fees/:id/request-reversal instead.",
  });
});

// Request reversal entry (goes into Maker-Checker approval workflow)
router.post("/:id/request-reversal", requireAuth, requireRole("admin", "accounts", "director"), async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  if (reason.length < 5) {
    return res.status(400).json({ error: "Please provide a clear reason (at least 5 characters) for reversal." });
  }
  const fee = await FeeRecord.findByPk(req.params.id);
  if (!fee) return res.status(404).json({ error: "Fee record not found." });

  const request = await ApprovalRequest.create({
    type: "transaction_reversal",
    resource: "FeeRecord",
    resourceId: fee.id,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || null,
    requesterRole: String(req.user.role || "").toLowerCase(),
    payloadJson: JSON.stringify({ feeId: fee.id, amount: fee.amount, status: fee.status, transactionId: fee.transactionId }),
    reason,
    status: "pending",
  });

  await logAudit(req, {
    action: "fee.reversal_requested",
    resource: "FeeRecord",
    resourceId: fee.id,
    details: { approvalId: request.id, reason },
  });

  try {
    await notifyRoles(["admin"], {
      senderUserId: req.user.sub,
      excludeSender: true,
      type: "approval",
      priority: "high",
      title: "Fee Reversal Approval Request",
      message: `${req.user.loginId || req.user.role} requested reversal for ₹${Number(fee.amount || 0).toLocaleString("en-IN")}. Reason: ${reason}`,
      voiceText: "New fee reversal approval request received.",
      link: "/notices?tab=requests",
      entityType: "ApprovalRequest",
      entityId: String(request.id),
    });
  } catch (notifyErr) {
    console.warn("Fee reversal notification skipped:", notifyErr.message);
  }

  return res.status(201).json({
    message: "Reversal request submitted for maker-checker approval.",
    approvalRequest: request,
  });
});

module.exports = router;
