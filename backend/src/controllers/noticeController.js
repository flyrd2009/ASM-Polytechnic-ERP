const { Announcement, User } = require("../models");
const { Op } = require("sequelize");
const { notifyUsers, notifyRoles } = require("../utils/notifier");
const { sendPushToUsers } = require("../utils/webPush");

const ALLOWED_NOTICE_ROLES = new Set(["all", "student", "faculty", "parent", "admin"]);

const BRANCH_ALIAS_GROUPS = [
  ["cse", "cs", "1695cs", "computer science", "computer science and engineering", "cs e"],
  ["me", "mech", "1634me", "mechanical", "mechanical engineering"],
  ["ma", "1695ma", "mech automobile", "mechanical automobile", "mechanical engineering automobile"],
  ["mp", "1695mp", "mech production", "mechanical production", "mechanical engineering production"],
  ["ee", "1695ee", "electrical", "electrical engineering"],
  ["eee", "electrical and electronics", "electrical and electronics engineering"],
  ["ce", "1695ce", "civil", "civil engineering"],
  ["ece", "ec", "1634ec", "electronics", "electronics and communication", "electronics and communication engineering"],
  ["it", "information technology"],
  ["ai", "aiml", "ai ml", "artificial intelligence"],
];

function normText(v) {
  return String(v || "")
    .replace(/\([^)]*(?:bte|code|\d{3,})[^)]*\)/gi, " ")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanTargetValue(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!s || s.toUpperCase() === "ALL") return null;
  return s;
}

function cleanSemesterValue(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = String(v).trim();
  if (s.toUpperCase() === "ALL") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null;
}

function extractYearNum(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = normText(v);
  if (!s || s === "all") return null;
  if (/\b(1|1st|first|i)\b/.test(s) && !/\b(2|3|4|second|third|fourth|ii|iii|iv)\b/.test(s)) return 1;
  if (/\b(2|2nd|second|ii)\b/.test(s)) return 2;
  if (/\b(3|3rd|third|iii)\b/.test(s)) return 3;
  if (/\b(4|4th|fourth|iv)\b/.test(s)) return 4;
  const m = s.match(/([1-4])/);
  return m ? Number(m[1]) : null;
}

function branchMatches(target, actual) {
  const t = normText(target);
  if (!t) return true;
  const a = normText(actual);
  if (!a) return false;
  if (t === a) return true;
  for (const grp of BRANCH_ALIAS_GROUPS) {
    if (grp.includes(t) && grp.includes(a)) return true;
  }
  return false;
}

function studentMatchesTarget(student, tYearNum, tBranch, tSem) {
  if (tBranch && !branchMatches(tBranch, student.branch)) return false;
  const sSem = student.current_semester != null ? Number(student.current_semester) : null;
  if (tSem !== null && sSem !== tSem) return false;
  if (tYearNum !== null) {
    const sYear = (sSem && sSem >= 1 && sSem <= 8 ? Math.ceil(sSem / 2) : null) || extractYearNum(student.year_label);
    if (sYear !== tYearNum) return false;
  }
  return true;
}

function noticeHasAcademicFilter(n) {
  return Boolean(cleanTargetValue(n.targetYear) || cleanTargetValue(n.targetBranch) || cleanSemesterValue(n.targetSemester) !== null);
}

async function createNotice(req, res) {
  try {
    const { title, body, category, targetRole, targetYear, targetBranch, targetSemester } = req.body || {};

    if (!title || !body) {
      return res.status(400).json({ error: "Title and body are required." });
    }

    const rawRole = String(targetRole || "all").trim().toLowerCase();
    const safeRole = ALLOWED_NOTICE_ROLES.has(rawRole) ? rawRole : "all";
    const safeYear = cleanTargetValue(targetYear);
    const safeBranch = cleanTargetValue(targetBranch);
    const safeSemester = cleanSemesterValue(targetSemester);

    const notice = await Announcement.create({
      title,
      body,
      category: category || "general",
      targetRole: safeRole,
      targetYear: safeYear,
      targetBranch: safeBranch,
      targetSemester: safeSemester,
      postedByUserId: req.user.sub,
    });

    try {
      const sequelize = Announcement.sequelize;
      const isUrgent = /(urgent|important|exam|alert)/i.test(String(notice.category || ""));
      const notifPayload = {
        senderUserId: req.user.sub,
        excludeSender: true,
        type: "notice",
        priority: isUrgent ? "high" : "normal",
        title: `New Notice: ${notice.title}`,
        message: String(notice.body || "").slice(0, 180),
        voiceText: `New notice posted. ${notice.title}.`,
        link: "/notices",
        entityType: "Announcement",
        entityId: String(notice.id),
      };

      const activeUsers = await sequelize.query(
        'SELECT "id", "role", "department" FROM "User" WHERE "status" = ?',
        { replacements: ["active"], type: sequelize.QueryTypes.SELECT }
      );

      const tYearNum = extractYearNum(safeYear);
      const hasAcademic = Boolean(tYearNum !== null || safeBranch || safeSemester !== null);
      let recipientIds = [];

      if (!hasAcademic) {
        recipientIds = activeUsers
          .filter((u) => safeRole === "all" || String(u.role || "").toLowerCase() === safeRole)
          .map((u) => u.id);
      } else {
        const students = await sequelize.query(
          'SELECT "user_id", "parentId", "branch", "current_semester", "year_label" FROM "Student"',
          { type: sequelize.QueryTypes.SELECT }
        );
        const parents = await sequelize.query(
          'SELECT "id", "user_id" FROM "Parent"',
          { type: sequelize.QueryTypes.SELECT }
        );

        const matchingStudents = students.filter((s) => studentMatchesTarget(s, tYearNum, safeBranch, safeSemester));
        const matchingStudentUserIds = new Set(matchingStudents.map((s) => String(s.user_id || "")).filter(Boolean));
        const matchingParentIds = new Set(matchingStudents.map((s) => String(s.parentId || "")).filter(Boolean));
        const matchingParentUserIds = new Set(
          parents.filter((p) => matchingParentIds.has(String(p.id))).map((p) => String(p.user_id || "")).filter(Boolean)
        );

        for (const u of activeUsers) {
          const r = String(u.role || "").toLowerCase();
          if (safeRole !== "all" && r !== safeRole) continue;
          const uid = String(u.id);
          if (r === "admin") {
            recipientIds.push(u.id);
          } else if (r === "student" && matchingStudentUserIds.has(uid)) {
            recipientIds.push(u.id);
          } else if (r === "parent" && matchingParentUserIds.has(uid)) {
            recipientIds.push(u.id);
          } else if (r === "faculty") {
            if (!safeBranch || !u.department || branchMatches(safeBranch, u.department)) {
              recipientIds.push(u.id);
            }
          }
        }
      }

      const finalIds = Array.from(new Set(recipientIds)).filter((id) => String(id) !== String(req.user.sub));
      if (finalIds.length > 0) {
        await notifyUsers({ ...notifPayload, recipientUserIds: finalIds });
        sendPushToUsers(finalIds, {
          title: notifPayload.title,
          body: notifPayload.message,
          url: "/notices",
          tag: "notice-" + notice.id,
        }).catch(() => {});
      }
    } catch (notifyErr) {
      console.warn("Notice notification skipped:", notifyErr.message);
    }

    return res.status(201).json({
      message: "Notice posted successfully.",
      notice,
    });
  } catch (err) {
    console.error("Error creating notice:", err);
    return res.status(500).json({ error: "Internal server error while creating notice." });
  }
}

async function getNotices(req, res) {
  try {
    const userRoleRaw = req.user.role;
    const userRole = String(userRoleRaw || "").toLowerCase();
    const userId = req.user.sub;
    const sequelize = Announcement.sequelize;

    const where =
      userRole === "admin"
        ? {}
        : {
            targetRole: {
              [Op.in]: Array.from(new Set(["all", userRoleRaw, userRole].filter(Boolean))),
            },
          };

    const allNotices = await Announcement.findAll({
      where,
      include: [{
        model: User,
        as: "postedBy",
        attributes: ["fullName", "role"],
      }],
      order: [["createdAt", "DESC"]],
    });

    if (userRole === "admin") {
      return res.status(200).json({ notices: allNotices });
    }

    let studentRows = [];
    let facultyDept = null;
    if (userRole === "student") {
      studentRows = await sequelize.query(
        'SELECT "branch", "current_semester", "year_label" FROM "Student" WHERE "user_id" = ? LIMIT 1',
        { replacements: [userId], type: sequelize.QueryTypes.SELECT }
      );
    } else if (userRole === "parent") {
      studentRows = await sequelize.query(
        'SELECT s."branch", s."current_semester", s."year_label" FROM "Student" s INNER JOIN "Parent" p ON s."parentId" = p."id" WHERE p."user_id" = ?',
        { replacements: [userId], type: sequelize.QueryTypes.SELECT }
      );
    } else if (userRole === "faculty") {
      const fRows = await sequelize.query(
        'SELECT "department" FROM "User" WHERE "id" = ? LIMIT 1',
        { replacements: [userId], type: sequelize.QueryTypes.SELECT }
      );
      facultyDept = fRows[0] ? fRows[0].department : null;
    }

    const notices = allNotices.filter((n) => {
      if (String(n.postedByUserId) === String(userId)) return true;
      if (!noticeHasAcademicFilter(n)) return true;
      const tYearNum = extractYearNum(n.targetYear);
      const tBranch = cleanTargetValue(n.targetBranch);
      const tSem = cleanSemesterValue(n.targetSemester);

      if (userRole === "student" || userRole === "parent") {
        return studentRows.some((s) => studentMatchesTarget(s, tYearNum, tBranch, tSem));
      }
      if (userRole === "faculty") {
        return !tBranch || !facultyDept || branchMatches(tBranch, facultyDept);
      }
      return false;
    });

    return res.status(200).json({ notices });
  } catch (err) {
    console.error("Error fetching notices:", err);
    return res.status(500).json({ error: "Internal server error while fetching notices." });
  }
}

async function deleteNotice(req, res) {
  try {
    const { id } = req.params;
    const notice = await Announcement.findByPk(id);

    if (!notice) {
      return res.status(404).json({ error: "Notice not found." });
    }

    // Only admins or the original creator can delete
    if (req.user.role !== "admin" && notice.postedByUserId !== req.user.sub) {
      return res.status(403).json({ error: "You do not have permission to delete this notice." });
    }

    await notice.destroy();
    return res.status(200).json({ message: "Notice deleted successfully." });
  } catch (err) {
    console.error("Error deleting notice:", err);
    return res.status(500).json({ error: "Internal server error while deleting notice." });
  }
}

module.exports = {
  createNotice,
  getNotices,
  deleteNotice,
};
