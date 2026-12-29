const { Student } = require("../models");

async function getStudentScope(req) {
  if (!req.user || req.user.role !== "student") return null;
  const student = await Student.findOne({
    where: { userId: req.user.sub },
    attributes: ["id", "branch", "currentSemester", "batchYear"],
  });
  return student;
}

module.exports = { getStudentScope };