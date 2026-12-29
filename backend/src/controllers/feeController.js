const models = require("../models");
const { FeeRecord, Student, User } = models;
const { Op } = require("sequelize");
const { getParentChildren, getTodayStr } = require("../utils/erpHelpers");
const { broadcastUpdate } = require("../utils/realtime");
const { resolveStudentAndParentUserIds, notifyUsers } = require("../utils/notifier");

function formatFeeRow(row) {
  const plain = typeof row.toJSON === "function" ? row.toJSON() : { ...row };
  return {
    ...plain,
    amountPaid: plain.status === "paid" ? Number(plain.amount || 0) : 0,
    receiptNo: plain.transactionId || null,
    paymentMode: plain.feeType || null,
  };
}

async function getMyFees(req, res) {
  try {
    const role = String(req.user?.role || "").toLowerCase();
    if (role === "parent") {
      const children = await getParentChildren(models, req.user.sub);
      if (children.length === 0) return res.status(200).json({ fees: [] });
      const childIds = children.map((c) => c.id).filter(Boolean);
      const fees = await FeeRecord.findAll({
        where: { studentId: { [Op.in]: childIds } },
        include: [{
          model: Student,
          as: "student",
          attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],
          include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],
        }],
        order: [["dueDate", "ASC"]],
      });
      return res.status(200).json({ fees: fees.map(formatFeeRow) });
    }

    const student = await Student.findOne({ where: { userId: req.user.sub } });
    if (!student) {
      return res.status(200).json({ fees: [] });
    }

    const fees = await FeeRecord.findAll({
      where: { studentId: student.id },
      include: [{
        model: Student,
        as: "student",
        attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],
        include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],
      }],
      order: [["dueDate", "ASC"]],
    });

    return res.status(200).json({ fees: fees.map(formatFeeRow) });
  } catch (err) {
    console.error("Error fetching my fees:", err);
    return res.status(500).json({ error: "Internal server error while fetching fees." });
  }
}

async function createFee(req, res) {
  try {
    const body = req.body || {};
    const studentId = String(body.studentId || "").trim();
    const feeType = String(body.feeType || body.paymentMode || "Tuition / General").trim();
    const rawAmount = body.amount !== undefined ? body.amount : body.amountPaid;
    const amount = Number(rawAmount);
    const dueDate = String(body.dueDate || getTodayStr()).trim();
    const status = ["pending", "paid", "partial"].includes(String(body.status || "").toLowerCase())
      ? String(body.status).toLowerCase()
      : (body.amountPaid !== undefined ? "paid" : "pending");
    const transactionId = String(body.transactionId || body.receiptNo || "").trim() ||
      (status === "paid" ? "ASM-" + Date.now().toString().slice(-6) : null);
    const paymentDate = status === "paid" ? (body.paymentDate || getTodayStr()) : (body.paymentDate || null);

    if (!studentId || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Valid studentId and positive amount are required." });
    }

    const student = await Student.findByPk(studentId);
    if (!student) {
      return res.status(404).json({ error: "Selected student not found." });
    }

    const fee = await FeeRecord.create({
      studentId: student.id,
      feeType,
      amount: Number(amount.toFixed(2)),
      dueDate,
      paymentDate,
      status,
      transactionId,
    });

    broadcastUpdate("FeeRecord", { action: "created", id: fee.id });
    try {
      const recipients = await resolveStudentAndParentUserIds([student.id], true);
      const amtText = "₹" + Number(fee.amount || 0).toLocaleString("en-IN");
      const isPaid = fee.status === "paid";
      await notifyUsers({
        recipientUserIds: recipients,
        senderUserId: req.user.sub,
        type: "fee",
        priority: isPaid ? "normal" : "high",
        title: isPaid ? "Fee Receipt Recorded" : `New Fee Due (${String(fee.status).toUpperCase()})`,
        message: `${fee.feeType}: ${amtText}${isPaid ? " paid" : ` due by ${fee.dueDate}`}.${fee.transactionId ? " Ref: " + fee.transactionId : ""}`,
        voiceText: isPaid
          ? `Fee payment of rupees ${Number(fee.amount || 0)} recorded for ${fee.feeType}.`
          : `New fee entry of rupees ${Number(fee.amount || 0)} for ${fee.feeType}, due by ${fee.dueDate}.`,
        link: "/fees",
        entityType: "FeeRecord",
        entityId: String(fee.id),
      });
    } catch (notifyErr) {
      console.warn("Fee create notification skipped:", notifyErr.message);
    }
    return res.status(201).json({
      message: "Fee record created successfully.",
      fee: formatFeeRow(fee),
    });
  } catch (err) {
    console.error("Error creating fee record:", err);
    return res.status(500).json({ error: "Internal server error while creating fee record." });
  }
}

async function markFeeAsPaid(req, res) {
  try {
    const { id } = req.params;
    const { transactionId, paymentDate } = req.body || {};

    const fee = await FeeRecord.findByPk(id);
    if (!fee) {
      return res.status(404).json({ error: "Fee record not found." });
    }

    await fee.update({
      status: "paid",
      transactionId: transactionId || fee.transactionId || "TID-" + Math.random().toString(36).slice(2, 11).toUpperCase(),
      paymentDate: paymentDate || getTodayStr(),
    });

    broadcastUpdate("FeeRecord", { action: "updated", id: fee.id });
    try {
      const recipients = await resolveStudentAndParentUserIds([fee.studentId], true);
      const amtText = "₹" + Number(fee.amount || 0).toLocaleString("en-IN");
      await notifyUsers({
        recipientUserIds: recipients,
        senderUserId: req.user.sub,
        type: "fee",
        priority: "normal",
        title: "Fee Payment Confirmed",
        message: `${fee.feeType} (${amtText}) has been marked Paid. Ref: ${fee.transactionId || "—"}`,
        voiceText: `Fee payment of rupees ${Number(fee.amount || 0)} is confirmed as paid.`,
        link: "/fees",
        entityType: "FeeRecord",
        entityId: String(fee.id),
      });
    } catch (notifyErr) {
      console.warn("Fee paid notification skipped:", notifyErr.message);
    }
    return res.status(200).json({
      message: "Fee marked as paid successfully.",
      fee: formatFeeRow(fee),
    });
  } catch (err) {
    console.error("Error marking fee as paid:", err);
    return res.status(500).json({ error: "Internal server error while updating payment status." });
  }
}

async function getAllFees(req, res) {
  try {
    const search = String(req.query.search || "").trim().toLowerCase();
    const status = String(req.query.status || "").trim().toLowerCase();
    const pageNum = Math.max(1, Number(req.query.page) || 1);
    const hasLimit = req.query.limit !== undefined;
    const limitNum = hasLimit ? Math.min(200, Math.max(1, Number(req.query.limit) || 50)) : null;

    const where = {};
    if (status && ["pending", "paid", "partial"].includes(status)) {
      where.status = status;
    }

    const rows = await FeeRecord.findAll({
      where,
      include: [{
        model: Student,
        as: "student",
        attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],
        include: [{ model: User, attributes: ["id", "fullName", "loginId"] }],
      }],
      order: [["dueDate", "DESC"], ["createdAt", "DESC"]],
    });

    let fees = rows.map(formatFeeRow);
    if (search) {
      fees = fees.filter((f) => {
        const hay = [
          f.studentId,
          f.feeType,
          f.transactionId,
          f.student?.enrollmentNo,
          f.student?.branch,
          f.student?.User?.fullName,
          f.student?.User?.loginId,
        ].filter(Boolean).join(" ").toLowerCase();
        return hay.includes(search);
      });
    }

    const total = fees.length;
    if (limitNum) {
      const start = (pageNum - 1) * limitNum;
      fees = fees.slice(start, start + limitNum);
      res.setHeader("X-Total-Count", String(total));
      res.setHeader("X-Page-Count", String(Math.max(1, Math.ceil(total / limitNum))));
    }

    return res.status(200).json({
      fees,
      total,
      page: pageNum,
      totalPages: limitNum ? Math.max(1, Math.ceil(total / limitNum)) : 1,
    });
  } catch (err) {
    console.error("Error fetching all fees:", err);
    return res.status(500).json({ error: "Internal server error while fetching all fee records." });
  }
}

module.exports = { getMyFees, createFee, markFeeAsPaid, getAllFees };
