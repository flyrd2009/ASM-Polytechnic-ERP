const express = require("express");
const router = express.Router();

const { LeaveApplication, User, Student, Parent } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { Op } = require("sequelize");
const { getFacultyScope } = require("../utils/facultyScope");
const { extractBranchShortCode } = require("../utils/loginId");
const { broadcastUpdate } = require("../utils/realtime");
const { notifyRoles, notifyUsers } = require("../utils/notifier");
const { logAudit, auditMiddleware } = require("../utils/audit");

router.use(requireAuth);

function normalizeLeave(row) {
  const p = typeof row?.toJSON === "function" ? row.toJSON() : { ...row };
  const start = p.startDate || p.fromDate || null;
  const end = p.endDate || p.toDate || null;
  const remark = p.adminRemarks ?? p.reviewRemark ?? null;
  return {
    ...p,
    startDate: start,
    endDate: end,
    fromDate: start,
    toDate: end,
    adminRemarks: remark,
    reviewRemark: remark,
  };
}

function isDateStr(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || "").trim());
}

// GET /api/leaves — Admin sees all requests; Parent sees child requests; others see their own
router.get("/", async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  let where = {};

  if (role === "admin") {
    where = {};
  } else if (role === "parent") {
    const parent = await Parent.findOne({ where: { userId: req.user.sub } });
    const children = parent ? await Student.findAll({ where: { parentId: parent.id } }) : [];
    const childUserIds = children.map((c) => c.userId).filter(Boolean);
    where = childUserIds.length > 0 ? { userId: childUserIds } : { userId: req.user.sub };
  } else if (role === "faculty") {
    const scope = await getFacultyScope(req.user.sub);
    if (scope.isHod) {
      const allowedIds = new Set([String(req.user.sub)]);
      const students = await Student.findAll({ attributes: ["userId", "branch"] });
      for (const s of students) {
        if (!s.userId) continue;
        if (!scope.hodBranchCode || extractBranchShortCode(s.branch) === scope.hodBranchCode) {
          allowedIds.add(String(s.userId));
        }
      }
      const staff = await User.findAll({ where: { role: "faculty" }, attributes: ["id", "subRole", "department"] });
      for (const f of staff) {
        if (String(f.subRole || "").toLowerCase() === "hod") continue;
        if (!scope.hodBranchCode || extractBranchShortCode(f.department) === scope.hodBranchCode) {
          allowedIds.add(String(f.id));
        }
      }
      where = { userId: { [Op.in]: Array.from(allowedIds) } };
    } else {
      where = { userId: req.user.sub };
    }
  } else {
    where = { userId: req.user.sub };
  }

  const leaves = await LeaveApplication.findAll({
    where,
    include: [{ model: User, as: "user", attributes: ["id", "fullName", "loginId", "role"], required: false }],
    order: [["createdAt", "DESC"]],
  });

  return res.status(200).json({ leaves: leaves.map(normalizeLeave) });
});

// POST /api/leaves — Non-admin roles only (Admin does NOT apply for leave)
router.post("/", async (req, res) => {
  if (String(req.user.role || "").toLowerCase() === "admin") {
    return res.status(403).json({ error: "Admin accounts do not apply for leave." });
  }

  const rawStart = String(req.body?.fromDate || req.body?.startDate || "").trim();
  const rawEnd = String(req.body?.toDate || req.body?.endDate || "").trim();
  const rawType = String(req.body?.leaveType || "").trim();
  const rawReason = String(req.body?.reason || "").trim();

  if (!rawStart || !rawEnd || !rawReason) {
    return res.status(400).json({ error: "From date, to date, and reason are required." });
  }
  if (!isDateStr(rawStart) || !isDateStr(rawEnd)) {
    return res.status(400).json({ error: "Dates must use YYYY-MM-DD format." });
  }
  if (rawStart > rawEnd) {
    return res.status(400).json({ error: "End date cannot be earlier than start date." });
  }

  const attrs = LeaveApplication.rawAttributes || {};
  const payload = { userId: req.user.sub, status: "pending" };
  if (attrs.startDate) payload.startDate = rawStart;
  else payload.fromDate = rawStart;
  if (attrs.endDate) payload.endDate = rawEnd;
  else payload.toDate = rawEnd;
  if (attrs.leaveType) {
    payload.leaveType = rawType || "Casual / Medical Leave";
    payload.reason = rawReason;
  } else {
    payload.reason = rawType && !rawReason.startsWith("[") ? "[" + rawType + "] " + rawReason : rawReason;
  }

  const leave = await LeaveApplication.create(payload);
  await logAudit(req, { action: "leave.applied", resource: "LeaveApplication", resourceId: leave.id, details: { startDate: rawStart, endDate: rawEnd, leaveType: rawType || null } });
  broadcastUpdate("LeaveApplication", { action: "created", id: leave.id });
  try {
    const applicant = await User.findByPk(req.user.sub, { attributes: ["fullName", "loginId", "role"] });
    const aName = applicant?.fullName || applicant?.loginId || req.user.role;
    await notifyRoles(["admin"], {
      senderUserId: req.user.sub,
      excludeSender: true,
      type: "leave",
      priority: "normal",
      title: "New Leave Request",
      message: `${aName} (${applicant?.role || req.user.role}) applied for leave from ${rawStart} to ${rawEnd}.`,
      voiceText: `New leave request from ${aName}.`,
      link: "/leaves",
      entityType: "LeaveApplication",
      entityId: String(leave.id),
    });
  } catch (notifyErr) {
    console.warn("Leave create notification skipped:", notifyErr.message);
  }
  return res.status(201).json({ message: "Leave request submitted.", leave: normalizeLeave(leave) });
});

// PATCH /api/leaves/:id/status — Admin Approve / Reject in real time
async function enforceLeaveApprovalScope(req, res, next) {
  const role = String(req.user.role || "").toLowerCase();
  const leave = await LeaveApplication.findByPk(req.params.id, {
    include: [{ model: User, as: "user", attributes: ["id", "role", "subRole", "department"] }],
  });
  if (!leave) return res.status(404).json({ error: "Leave request not found." });
  if (String(leave.userId) === String(req.user.sub)) {
    return res.status(403).json({ error: "You cannot approve or reject your own leave request." });
  }
  const applicant = leave.user;
  const appRole = String(applicant?.role || "").toLowerCase();
  const appSubRole = String(applicant?.subRole || "").toLowerCase();
  if (appRole === "parent") {
    return res.status(403).json({ error: "Parent accounts do not have leave requests to review." });
  }
  if (role === "admin") return next();
  if (role === "director") {
    if (appRole === "student" || appRole === "admin") {
      return res.status(403).json({ error: "Director can only review staff leave requests, not student or admin leaves." });
    }
    return next();
  }
  const scope = await getFacultyScope(req.user.sub);
  if (!scope.isHod) {
    return res.status(403).json({ error: "Only HOD (for branch faculty & students) or Director (for staff) can review leave requests." });
  }
  if (appRole === "admin" || appSubRole === "hod") {
    return res.status(403).json({ error: "HOD cannot review Admin or HOD leave requests." });
  }
  if (appRole !== "faculty" && appRole !== "student") {
    return res.status(403).json({ error: "HOD can only review faculty or student leave requests of their own branch." });
  }
  if (scope.hodBranchCode) {
    let appBranch = applicant?.department || "";
    if (appRole === "student") {
      const st = await Student.findOne({ where: { userId: applicant.id }, attributes: ["branch"] });
      appBranch = st?.branch || appBranch;
    }
    if (extractBranchShortCode(appBranch) !== scope.hodBranchCode) {
      return res.status(403).json({ error: `HOD can only review leave requests for branch '${scope.hodBranchCode}'.` });
    }
  }
  return next();
}

router.patch("/:id/status", requireRole("admin", "faculty", "director"), enforceLeaveApprovalScope, auditMiddleware("leave.decision", "LeaveApplication"), async (req, res) => {
  const status = String(req.body?.status || "").toLowerCase();
  const remark = String(req.body?.remark || req.body?.adminRemarks || "").trim() || null;

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
  }

  const leave = await LeaveApplication.findByPk(req.params.id);
  if (!leave) return res.status(404).json({ error: "Leave request not found." });

  const attrs = LeaveApplication.rawAttributes || {};
  leave.status = status;
  if (attrs.processedById) leave.processedById = req.user.sub;
  if (attrs.adminRemarks) leave.adminRemarks = remark;
  if (attrs.reviewedBy) leave.reviewedBy = req.user.sub;
  if (attrs.reviewRemark) leave.reviewRemark = remark;
  if (attrs.reviewedAt) leave.reviewedAt = new Date();
  await leave.save();

  broadcastUpdate("LeaveApplication", { action: "updated", id: leave.id, status });
  try {
    const recipients = [leave.userId];
    const st = await Student.findOne({ where: { userId: leave.userId }, attributes: ["parentId"], raw: true });
    if (st?.parentId) {
      const par = await Parent.findByPk(st.parentId, { attributes: ["userId"], raw: true });
      if (par?.userId) recipients.push(par.userId);
    }
    await notifyUsers({
      recipientUserIds: recipients,
      senderUserId: req.user.sub,
      type: "leave",
      priority: status === "rejected" ? "high" : "normal",
      title: `Leave ${status === "approved" ? "Approved" : "Rejected"}`,
      message: `Your leave request has been ${status}.${remark ? " Remark: " + remark : ""}`,
      voiceText: `Your leave request has been ${status}.`,
      link: "/leaves",
      entityType: "LeaveApplication",
      entityId: String(leave.id),
    });
  } catch (notifyErr) {
    console.warn("Leave status notification skipped:", notifyErr.message);
  }
  return res.status(200).json({
    message: "Leave request " + status + ".",
    leave: normalizeLeave(leave),
  });
});

// DELETE /api/leaves/:id — Applicant can withdraw ONLY their own pending leave
router.delete("/:id", async (req, res) => {
  const leave = await LeaveApplication.findByPk(req.params.id);
  if (!leave) return res.status(404).json({ error: "Leave request not found." });
  if (String(leave.userId) !== String(req.user.sub)) {
    return res.status(403).json({ error: "You can only withdraw your own leave application." });
  }
  if (String(leave.status || "").toLowerCase() !== "pending") {
    return res.status(403).json({ error: "Processed leave applications cannot be deleted." });
  }
  await leave.destroy();
  await logAudit(req, { action: "leave.withdrawn", resource: "LeaveApplication", resourceId: req.params.id });
  broadcastUpdate("LeaveApplication", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Pending leave application withdrawn." });
});

module.exports = router;
