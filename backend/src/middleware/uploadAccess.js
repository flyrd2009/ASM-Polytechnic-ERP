const path = require("path");
const { Op } = require("sequelize");
const models = require("../models");
const { requireSessionCookieOrAuth } = require("./auth");
const { getParentChildren, enrollmentVariants } = require("../utils/erpHelpers");

const PUBLIC_FOLDERS = new Set(["gallery", "photos"]);
const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "timetables", "complaints"]);
const LIBRARY_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "fees", "receipts", "timetables", "complaints"]);
const DOWNLOAD_EXTS = new Set([".doc", ".docx", ".xls", ".xlsx"]);

async function checkRecordOwnership(folder, fileUrl, user) {
  const role = String(user?.role || "").toLowerCase();
  if (role === "admin" || role === "faculty") return true;

  const isResult = folder === "results";
  const Model = isResult ? models.ResultRecord : models.PerformanceRecord;
  if (!Model) return true;

  const where = isResult ? { marksheetUrl: fileUrl } : { attachmentUrl: fileUrl };
  const rec = await Model.findOne({ where });
  if (!rec) return false;
  if (isResult && rec.publishStatus !== "published") return false;

  if (role === "student") {
    const student = models.Student ? await models.Student.findOne({ where: { userId: user.sub } }) : null;
    if (rec.studentUserId && String(rec.studentUserId) === String(user.sub)) return true;
    if (student?.id && rec.studentId && String(rec.studentId) === String(student.id)) return true;
    if (student?.enrollmentNo && rec.enrollmentNo) {
      return enrollmentVariants(student.enrollmentNo).includes(String(rec.enrollmentNo).trim());
    }
    return false;
  }

  if (role === "parent") {
    const children = await getParentChildren(models, user.sub);
    for (const child of children) {
      if (child.id && rec.studentId && String(rec.studentId) === String(child.id)) return true;
      if (child.userId && rec.studentUserId && String(rec.studentUserId) === String(child.userId)) return true;
      if (child.enrollmentNo && rec.enrollmentNo && enrollmentVariants(child.enrollmentNo).includes(String(rec.enrollmentNo).trim())) {
        return true;
      }
    }
    return false;
  }

  return false;
}

function uploadAccessGuard(req, res, next) {
  let decodedPath = "";
  try {
    decodedPath = decodeURIComponent(req.path || "");
  } catch {
    return res.status(400).json({ error: "Invalid file path." });
  }
  if (decodedPath.includes("\0") || decodedPath.includes("..")) {
    return res.status(400).json({ error: "Invalid file path." });
  }

  const normalized = path.posix.normalize(decodedPath);
  const parts = normalized.split("/").filter(Boolean);
  const folder = String(parts[0] || "").toLowerCase();
  const ext = path.extname(normalized).toLowerCase();

  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (DOWNLOAD_EXTS.has(ext)) {
    res.setHeader("Content-Disposition", "attachment");
  }

  if (PUBLIC_FOLDERS.has(folder)) {
    res.setHeader("Cache-Control", "public, max-age=86400");
    return next();
  }

  res.setHeader("Cache-Control", "private, no-store");
  return requireSessionCookieOrAuth(req, res, async () => {
    try {
      const role = String(req.user?.role || "").toLowerCase();
      if (role === "accounts" && ACCOUNTS_BLOCKED_FOLDERS.has(folder)) {
        return res.status(403).json({ error: "Forbidden." });
      }
      if (role === "library" && LIBRARY_BLOCKED_FOLDERS.has(folder)) {
        return res.status(403).json({ error: "Forbidden." });
      }
      if (folder === "timetables") {
        const fileUrl = "/uploads" + normalized;
        const tt = models.Timetable ? await models.Timetable.findOne({ where: { fileUrl } }) : null;
        if (!tt) return res.status(404).json({ error: "Timetable file not found." });
        if (role === "admin") return next();
        const dbUser = models.User ? await models.User.findByPk(req.user.sub, { attributes: ["id", "subRole"] }) : null;
        const isHod = role === "faculty" && String(dbUser?.subRole || "").toLowerCase() === "hod";
        if (isHod) return next();
        if (tt.publishStatus !== "published") return res.status(403).json({ error: "Timetable is not published." });
        if (role === "faculty") return next();
        const { extractBranchShortCode } = require("../utils/loginId");
        const ttCode = extractBranchShortCode(tt.branch);
        if (role === "student") {
          const st = models.Student ? await models.Student.findOne({ where: { userId: req.user.sub } }) : null;
          if (!st || extractBranchShortCode(st.branch) !== ttCode || Number(st.currentSemester) !== Number(tt.semester)) {
            return res.status(403).json({ error: "You do not have access to this timetable." });
          }
          return next();
        }
        if (role === "parent") {
          const children = await getParentChildren(models, req.user.sub);
          const ok = children.some((c) => extractBranchShortCode(c.branch) === ttCode && Number(c.currentSemester) === Number(tt.semester));
          if (!ok) return res.status(403).json({ error: "You do not have access to this timetable." });
          return next();
        }
        return res.status(403).json({ error: "Forbidden." });
      }
      if (folder === "complaints") {
        if (role !== "admin" && role !== "student" && role !== "parent") {
          return res.status(403).json({ error: "Forbidden." });
        }
        const fileUrl = "/uploads" + normalized;
        const cmp = models.Complaint ? await models.Complaint.findOne({ where: { attachmentUrl: fileUrl } }) : null;
        if (!cmp) return res.status(404).json({ error: "Complaint attachment not found." });
        if (role === "admin" || String(cmp.submittedById) === String(req.user.sub)) return next();
        return res.status(403).json({ error: "You do not have access to this attachment." });
      }
      if (folder === "results" || folder === "performance") {
        const fileUrl = "/uploads" + normalized;
        const allowed = await checkRecordOwnership(folder, fileUrl, req.user);
        if (!allowed) {
          return res.status(403).json({ error: "You do not have access to this file." });
        }
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });
}

module.exports = { uploadAccessGuard };
