const { Op } = require("sequelize");
const { Notification, User, Student, Parent } = require("../models");
const { sendToUsers } = require("./realtime");

function serializeNotification(row) {
  if (!row) return null;
  const plain = typeof row.toJSON === "function" ? row.toJSON() : row;
  return {
    id: plain.id,
    recipientUserId: plain.recipientUserId,
    senderUserId: plain.senderUserId || null,
    type: plain.type || "general",
    priority: plain.priority || "normal",
    title: plain.title,
    message: plain.message,
    voiceText: plain.voiceText || null,
    link: plain.link || null,
    entityType: plain.entityType || null,
    entityId: plain.entityId || null,
    isRead: Boolean(plain.isRead),
    readAt: plain.readAt || null,
    createdAt: plain.createdAt,
  };
}

async function notifyUsers({
  recipientUserIds = [],
  senderUserId = null,
  excludeSender = false,
  type = "general",
  priority = "normal",
  title,
  message,
  voiceText = null,
  link = null,
  entityType = null,
  entityId = null,
}) {
  if (!title || !message) return [];

  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(recipientUserIds) ? recipientUserIds : [recipientUserIds])
        .filter(Boolean)
        .map((id) => String(id))
    )
  ).filter((id) => !(excludeSender && senderUserId && id === String(senderUserId)));

  if (!uniqueIds.length) return [];

  const payloadRows = uniqueIds.map((uid) => ({
    recipientUserId: uid,
    senderUserId: senderUserId || null,
    type: String(type || "general").slice(0, 40),
    priority: ["normal", "high", "urgent"].includes(priority) ? priority : "normal",
    title: String(title).slice(0, 200),
    message: String(message),
    voiceText: voiceText ? String(voiceText).slice(0, 280) : null,
    link: link ? String(link).slice(0, 255) : null,
    entityType: entityType ? String(entityType).slice(0, 60) : null,
    entityId: entityId ? String(entityId).slice(0, 100) : null,
    isRead: false,
  }));

  // Small batches keep SQLite writes fast and lock-free
  const created = [];
  const chunkSize = 50;
  for (let i = 0; i < payloadRows.length; i += chunkSize) {
    const slice = payloadRows.slice(i, i + chunkSize);
    const saved = await Notification.bulkCreate(slice, { validate: true });
    created.push(...saved);
  }

  for (const row of created) {
    const dto = serializeNotification(row);
    sendToUsers([dto.recipientUserId], "notification", dto);
  }

  return created;
}

async function notifyRoles(roles = [], payload = {}) {
  const cleanRoles = (Array.isArray(roles) ? roles : [roles])
    .map((r) => String(r || "").trim().toLowerCase())
    .filter(Boolean);
  if (!cleanRoles.length) return [];

  const users = await User.findAll({
    where: { role: { [Op.in]: cleanRoles }, status: "active" },
    attributes: ["id"],
    raw: true,
  });
  return notifyUsers({
    ...payload,
    recipientUserIds: users.map((u) => u.id),
  });
}

async function resolveStudentAndParentUserIds(studentIds = [], includeParents = true) {
  const ids = Array.from(new Set((Array.isArray(studentIds) ? studentIds : [studentIds]).filter(Boolean)));
  if (!ids.length) return [];

  const students = await Student.findAll({
    where: { id: { [Op.in]: ids } },
    attributes: ["id", "userId", "parentId"],
    raw: true,
  });

  const userIds = students.map((s) => s.userId).filter(Boolean);
  if (includeParents) {
    const parentIds = Array.from(new Set(students.map((s) => s.parentId).filter(Boolean)));
    if (parentIds.length) {
      const parents = await Parent.findAll({
        where: { id: { [Op.in]: parentIds } },
        attributes: ["id", "userId"],
        raw: true,
      });
      userIds.push(...parents.map((p) => p.userId).filter(Boolean));
    }
  }
  return Array.from(new Set(userIds.map(String)));
}

async function notifyBranchSemester({
  branch = null,
  semester = null,
  includeParents = true,
  ...payload
}) {
  const where = { admissionStatus: "active" };
  if (branch && String(branch).toUpperCase() !== "ALL") where.branch = branch;
  if (semester && String(semester).toUpperCase() !== "ALL") where.currentSemester = semester;

  const students = await Student.findAll({
    where,
    attributes: ["id"],
    raw: true,
  });
  if (!students.length) return [];
  const recipients = await resolveStudentAndParentUserIds(
    students.map((s) => s.id),
    includeParents
  );
  return notifyUsers({ ...payload, recipientUserIds: recipients });
}

async function notifyAttendanceChanges(changes = [], date, markedByUserId = null) {
  if (!Array.isArray(changes) || changes.length === 0) return;
  const studentIds = Array.from(new Set(changes.map((c) => c.studentId).filter(Boolean)));
  if (!studentIds.length) return;

  const students = await Student.findAll({
    where: { id: { [Op.in]: studentIds } },
    include: [{ model: User, attributes: ["id", "fullName"] }],
  });
  const studentMap = new Map(students.map((s) => [String(s.id), s]));

  const parentIds = Array.from(new Set(students.map((s) => s.parentId).filter(Boolean)));
  const parentMap = new Map();
  if (parentIds.length) {
    const parents = await Parent.findAll({
      where: { id: { [Op.in]: parentIds } },
      attributes: ["id", "userId"],
      raw: true,
    });
    for (const p of parents) parentMap.set(String(p.id), p.userId);
  }

  for (const ch of changes) {
    const st = studentMap.get(String(ch.studentId));
    if (!st) continue;
    const statusLabel = String(ch.status || "").toUpperCase();
    const stuName = st.User?.fullName || st.enrollmentNo || "Student";
    const recipients = [];
    if (st.userId) recipients.push(st.userId);
    if (st.parentId && parentMap.get(String(st.parentId))) {
      recipients.push(parentMap.get(String(st.parentId)));
    }
    if (!recipients.length) continue;

    const isAbsent = String(ch.status).toLowerCase() === "absent";
    await notifyUsers({
      recipientUserIds: recipients,
      senderUserId: markedByUserId,
      type: "attendance",
      priority: isAbsent ? "high" : "normal",
      title: `Attendance: ${statusLabel} (${date})`,
      message: `${stuName} was marked ${String(ch.status).toLowerCase()} on ${date}.${ch.remarks ? " Remark: " + ch.remarks : ""}`,
      voiceText: `Attendance alert. ${stuName} is marked ${String(ch.status).toLowerCase()} on ${date}.`,
      link: "/my-attendance",
      entityType: "AttendanceRecord",
      entityId: String(st.id),
    });
  }
}

module.exports = {
  serializeNotification,
  notifyUsers,
  notifyRoles,
  resolveStudentAndParentUserIds,
  notifyBranchSemester,
  notifyAttendanceChanges,
};