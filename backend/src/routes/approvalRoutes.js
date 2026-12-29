const express = require("express");
const router = express.Router();
const { ApprovalRequest, APPROVAL_TYPES, LibraryFineRecord, LibraryLostBook, LibraryCategory } = require("../models");
const { ExpenseRecord, FeeAdjustment, FeeRecord: FinFeeRecord } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { logAudit } = require("../utils/audit");
const { notifyRoles, notifyUsers } = require("../utils/notifier");


async function applyLibraryApprovalSideEffect(item, status) {
  try {
    if (item.type === "fine_waiver" && LibraryFineRecord) {
      const fine = (item.resourceId ? await LibraryFineRecord.findByPk(item.resourceId) : null) ||
        (await LibraryFineRecord.findOne({ where: { waiverApprovalId: item.id } }));
      if (!fine) return;
      if (status === "approved") {
        const waived = Number(fine.calculatedAmount || fine.netAmount || 0);
        await fine.update({ waivedAmount: waived, netAmount: 0, status: "waived" });
      } else if (status === "rejected" && fine.status === "waiver_pending") {
        await fine.update({ status: "unpaid" });
      }
    } else if (item.type === "lost_book_fine" && LibraryLostBook) {
      const lost = (item.resourceId ? await LibraryLostBook.findByPk(item.resourceId) : null) ||
        (await LibraryLostBook.findOne({ where: { approvalRequestId: item.id } }));
      if (!lost) return;
      const fine = lost.fineRecordId && LibraryFineRecord ? await LibraryFineRecord.findByPk(lost.fineRecordId) : null;
      if (status === "approved") {
        await lost.update({ status: "confirmed_lost" });
        if (fine) await fine.update({ status: "unpaid" });
      } else if (status === "rejected") {
        await lost.update({ status: "reported" });
        if (fine) await fine.update({ status: "waived", waivedAmount: Number(fine.calculatedAmount || 0), netAmount: 0 });
      }
    } else if (item.type === "book_category_delete" && LibraryCategory && status === "approved") {
      const cat = item.resourceId ? await LibraryCategory.findByPk(item.resourceId) : null;
      if (cat) await cat.update({ isActive: false, deletedAt: new Date(), deleteApprovalId: item.id });
    }
  } catch (e) {
    console.error("Library approval side-effect error:", e.message || e);
  }
}

async function applyFinanceApprovalSideEffect(item, status, req) {
  try {
    if (item.type === "expense_approval" && ExpenseRecord) {
      const exp = (item.resourceId ? await ExpenseRecord.findByPk(item.resourceId) : null) ||
        (await ExpenseRecord.findOne({ where: { approvalRequestId: item.id } }));
      if (exp && exp.status === "pending_approval") {
        await exp.update({
          status,
          approvedById: req?.user?.sub || null,
          approvedByLoginId: req?.user?.loginId || "admin",
          decisionRemark: item.decisionRemark || null,
          approvedAt: new Date(),
        });
      }
    } else if (["transaction_reversal", "fee_refund", "fee_concession"].includes(item.type) && FeeAdjustment) {
      const typeMap = {
        transaction_reversal: "reversal",
        fee_refund: "refund",
        fee_concession: "concession",
      };
      let adj = (item.resourceId && item.resource === 'FeeAdjustment' ? await FeeAdjustment.findByPk(item.resourceId) : null) ||
        (await FeeAdjustment.findOne({ where: { approvalRequestId: item.id } }));
      if (adj) {
        await adj.update({
          status,
          approvedById: req?.user?.sub || null,
          approvedByLoginId: req?.user?.loginId || "admin",
          decisionRemark: item.decisionRemark || null,
          decidedAt: new Date(),
        });
      } else if (status === "approved" && item.resource === "FeeRecord" && item.resourceId && FinFeeRecord) {
        const fee = await FinFeeRecord.findByPk(item.resourceId);
        if (fee) {
          const ref = "ADJ-" + new Date().getFullYear() + "-" + require("crypto").randomBytes(3).toString("hex").toUpperCase();
          await FeeAdjustment.create({
            adjustmentRef: ref,
            adjustmentType: typeMap[item.type],
            feeId: fee.id,
            studentId: fee.studentId,
            originalTransactionId: fee.transactionId || null,
            amount: Number(fee.amount || 0),
            entryDirection: "debit_adjustment",
            reason: item.reason,
            status: "approved",
            approvalRequestId: item.id,
            requestedById: item.requesterId,
            requestedByLoginId: item.requesterLoginId || null,
            approvedById: req?.user?.sub || null,
            approvedByLoginId: req?.user?.loginId || "admin",
            decisionRemark: item.decisionRemark || null,
            decidedAt: new Date(),
          });
        }
      }
    }
  } catch (e) {
    console.error("Finance approval side-effect error:", e.message || e);
  }
}
router.use(requireAuth);

// GET /api/approvals/my — Requester sees own submitted approval requests
router.get("/my", async (req, res) => {
  const requests = await ApprovalRequest.findAll({
    where: { requesterId: req.user.sub },
    order: [["createdAt", "DESC"]],
  });
  return res.status(200).json({ requests });
});

// POST /api/approvals — Submit approval request (fine waiver, fee concession, profile change, marks unlock, etc.)
router.post("/", async (req, res) => {
  const type = String(req.body?.type || "").trim().toLowerCase();
  const resource = String(req.body?.resource || "").trim();
  const resourceId = req.body?.resourceId ? String(req.body.resourceId).trim() : null;
  const reason = String(req.body?.reason || "").trim();

  if (!APPROVAL_TYPES.includes(type)) {
    return res.status(400).json({ error: "Invalid approval type. Allowed: " + APPROVAL_TYPES.join(", ") });
  }
  if (!resource || reason.length < 5) {
    return res.status(400).json({ error: "resource and reason (at least 5 characters) are required." });
  }

  let payloadJson = null;
  if (req.body?.payload && typeof req.body.payload === "object") {
    try { payloadJson = JSON.stringify(req.body.payload).slice(0, 4000); } catch {}
  }

  const request = await ApprovalRequest.create({
    type,
    resource,
    resourceId,
    requesterId: req.user.sub,
    requesterLoginId: req.user.loginId || null,
    requesterRole: String(req.user.role || "").toLowerCase(),
    payloadJson,
    reason,
    status: "pending",
  });

  await logAudit(req, {
    action: "approval.created",
    resource: "ApprovalRequest",
    resourceId: request.id,
    details: { type, targetResource: resource, targetId: resourceId },
  });

  try {
    const niceType = String(type || "approval").replace(/_/g, " ");
    await notifyRoles(["admin"], {
      senderUserId: req.user.sub,
      excludeSender: true,
      type: "approval",
      priority: "normal",
      title: "New Approval Request",
      message: `${req.user.loginId || req.user.role} requested ${niceType} (${resource}).`,
      voiceText: `New approval request for ${niceType}.`,
      link: "/notices?tab=requests",
      entityType: "ApprovalRequest",
      entityId: String(request.id),
    });
  } catch (notifyErr) {
    console.warn("Approval create notification skipped:", notifyErr.message);
  }

  return res.status(201).json({ message: "Approval request submitted.", request });
});

// GET /api/approvals — Admin-only queue
router.get("/", requireRole("admin"), async (req, res) => {
  const where = {};
  if (req.query.status) where.status = String(req.query.status).trim().toLowerCase();
  if (req.query.type) where.type = String(req.query.type).trim().toLowerCase();
  const requests = await ApprovalRequest.findAll({
    where,
    order: [["createdAt", "DESC"]],
    limit: 200,
  });
  return res.status(200).json({ requests });
});

// PATCH /api/approvals/:id/decision — Admin-only with Maker-Checker (no self-approval)
router.patch("/:id/decision", requireRole("admin"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  const remark = String(req.body?.remark || "").trim() || null;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
  }

  const item = await ApprovalRequest.findByPk(req.params.id);
  if (!item) return res.status(404).json({ error: "Approval request not found." });
  if (item.status !== "pending") {
    return res.status(409).json({ error: "Request is already " + item.status + "." });
  }
  if (String(item.requesterId) === String(req.user.sub)) {
    return res.status(403).json({ error: "Maker-checker rule: you cannot approve or reject your own request." });
  }

  await item.update({
    status,
    approverId: req.user.sub,
    approverLoginId: req.user.loginId || null,
    decisionRemark: remark,
    decidedAt: new Date(),
  });

  await applyLibraryApprovalSideEffect(item, status);

  await applyFinanceApprovalSideEffect(item, status, req);

  await logAudit(req, {
    action: "approval." + status,
    resource: "ApprovalRequest",
    resourceId: item.id,
    details: { type: item.type, targetResource: item.resource, targetId: item.resourceId, remark },
  });

  try {
    const niceType = String(item.type || "approval").replace(/_/g, " ");
    await notifyUsers({
      recipientUserIds: [item.requesterId],
      senderUserId: req.user.sub,
      type: "approval",
      priority: status === "rejected" ? "high" : "normal",
      title: `Approval ${status === "approved" ? "Approved" : "Rejected"}`,
      message: `Your ${niceType} request was ${status}.${remark ? " Remark: " + remark : ""}`,
      voiceText: `Your ${niceType} request has been ${status}.`,
      link: "/notices?tab=requests",
      entityType: "ApprovalRequest",
      entityId: String(item.id),
    });
  } catch (notifyErr) {
    console.warn("Approval decision notification skipped:", notifyErr.message);
  }

  return res.status(200).json({ message: "Approval request " + status + ".", request: item });
});

module.exports = router;
