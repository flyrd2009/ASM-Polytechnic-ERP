const { LeaveApplication, User } = require("../models");
const { Op } = require("sequelize");

async function requestLeave(req, res) {
  try {
    const { startDate, endDate, reason } = req.body;

    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ error: "Start date, end date, and reason are required." });
    }

    if (new Date(startDate) > new Date(endDate)) {
      return res.status(400).json({ error: "Start date cannot be after end date." });
    }

    const leave = await LeaveApplication.create({
      userId: req.user.sub,
      startDate,
      endDate,
      reason,
      status: "pending",
    });

    return res.status(201).json({
      message: "Leave application submitted successfully.",
      leave,
    });
  } catch (err) {
    console.error("Error requesting leave:", err);
    return res.status(500).json({ error: "Internal server error while submitting leave request." });
  }
}

async function getMyLeaves(req, res) {
  try {
    const leaves = await LeaveApplication.findAll({
      where: { userId: req.user.sub },
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({ leaves });
  } catch (err) {
    console.error("Error fetching my leaves:", err);
    return res.status(500).json({ error: "Internal server error while fetching leave history." });
  }
}

async function getPendingLeaves(req, res) {
  try {
    const leaves = await LeaveApplication.findAll({
      where: { status: "pending" },
      include: [{
        model: User,
        as: "user", // Ensure relationship is defined in index.js
        attributes: ["fullName", "role"],
      }],
      order: [["createdAt", "ASC"]],
    });
    return res.status(200).json({ leaves });
  } catch (err) {
    console.error("Error fetching pending leaves:", err);
    return res.status(500).json({ error: "Internal server error while fetching pending requests." });
  }
}

async function processLeave(req, res) {
  try {
    const { id } = req.params;
    const { status, adminRemarks } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Status must be either 'approved' or 'rejected'." });
    }

    const leave = await LeaveApplication.findByPk(id);
    if (!leave) {
      return res.status(404).json({ error: "Leave application not found." });
    }
    const currentStatus = String(leave.status || "").toLowerCase();
    if (currentStatus !== "pending") {
      return res.status(409).json({
        error: `Leave application is already ${currentStatus} and locked.`,
        leave,
      });
    }

    await leave.update({
      status,
      adminRemarks,
      processedById: req.user.sub,
    });

    return res.status(200).json({
      message: `Leave application ${status} successfully.`,
      leave,
    });
  } catch (err) {
    console.error("Error processing leave:", err);
    return res.status(500).json({ error: "Internal server error while processing leave request." });
  }
}

module.exports = {
  requestLeave,
  getMyLeaves,
  getPendingLeaves,
  processLeave,
};
