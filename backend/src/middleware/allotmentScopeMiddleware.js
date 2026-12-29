const {
  resolveFacultyAllotments,
  resolveStudentAllotments,
  resolveParentAllotments,
} = require("../utils/allotmentScope");
const models = require("../models");

async function enforceAllotmentScope(req, res, next) {
  try {
    const role = String(req.user?.role || "").toLowerCase();
    if (!role || ["admin", "director", "hod"].includes(role)) {
      return next();
    }

    if (role === "student") {
      const { student, subjects } = await resolveStudentAllotments(req.user.sub);
      req.allotmentScope = { role: "student", student, subjects, allowSwitch: false };
      if (student && req.method === "GET" && !/\/me(\/|$|\?)/i.test(req.originalUrl)) {
        req.query.branch = student.branch;
        req.query.semester = student.currentSemester;
        delete req.query.subjectCode;
      }
      return next();
    }

    if (role === "parent") {
      const { parent, students, subjects } = await resolveParentAllotments(req.user.sub);
      const primaryStudent = students[0] || null;
      req.allotmentScope = { role: "parent", parent, students, subjects, allowSwitch: false };
      if (primaryStudent && req.method === "GET" && !/\/me(\/|$|\?)/i.test(req.originalUrl)) {
        req.query.branch = primaryStudent.branch;
        req.query.semester = primaryStudent.currentSemester;
        delete req.query.subjectCode;
      }
      return next();
    }

    if (role === "faculty") {
      const allotments = await resolveFacultyAllotments(req.user.sub, models);
      const requestedCode = req.query.subjectCode || req.headers["x-subject-code"];
      const matched = requestedCode
        ? allotments.find((a) => String(a.subjectCode) === String(requestedCode))
        : allotments[0];

      if (requestedCode && allotments.length > 0 && !matched) {
        return res.status(403).json({ error: "Subject code is not allotted to this faculty." });
      }

      req.allotmentScope = {
        role: "faculty",
        allotments,
        active: matched || null,
        allowSwitch: allotments.length > 1,
      };
      if (matched && req.method === "GET") {
        req.query.branch = matched.branch;
        req.query.semester = matched.semester;
        req.query.subjectCode = matched.subjectCode;
      }
      return next();
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { enforceAllotmentScope };