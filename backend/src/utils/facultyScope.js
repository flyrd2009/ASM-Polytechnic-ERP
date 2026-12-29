const { User, FacultyAssignment } = require("../models");
const { extractBranchShortCode } = require("./loginId");

function resolveHodBranchCode(departmentName) {
  const raw = String(departmentName || "").trim();
  if (!raw) return null;
  if (/^(administration|general|all|accounts|library)/i.test(raw)) return null;
  const code = extractBranchShortCode(raw);
  return code && code !== "GN" ? code : null;
}

async function getFacultyScope(userId) {
  if (!userId) {
    return { role: "", subRole: "", isHod: false, department: null, hodBranchCode: null, assignments: [], subjectIds: [], classKeys: [] };
  }
  const dbUser = User
    ? await User.findByPk(userId, { attributes: ["id", "role", "subRole", "department", "fullName", "loginId"] })
    : null;
  const role = String(dbUser?.role || "").toLowerCase();
  const subRole = String(dbUser?.subRole || "").toLowerCase();
  const isHod = role === "faculty" && subRole === "hod";
  const hodBranchCode = isHod ? resolveHodBranchCode(dbUser?.department) : null;

  const assignments = FacultyAssignment
    ? await FacultyAssignment.findAll({
        where: { facultyUserId: userId, isActive: true },
        order: [["semester", "ASC"], ["subjectCode", "ASC"]],
      })
    : [];

  const subjectIds = Array.from(new Set(assignments.map((a) => String(a.subjectId))));
  const classKeys = Array.from(new Set(assignments.map((a) => `${a.branchCode}:${a.semester}`)));

  return {
    role,
    subRole,
    isHod,
    department: dbUser?.department || null,
    hodBranchCode,
    assignments,
    subjectIds,
    classKeys,
    user: dbUser,
  };
}

async function isFacultyAssignedToClass(userId, branch, semester) {
  const scope = await getFacultyScope(userId);
  if (scope.role === "admin") return true;
  const targetCode = extractBranchShortCode(branch);
  const sem = Number(semester);
  if (scope.isHod && (!scope.hodBranchCode || scope.hodBranchCode === targetCode)) return true;
  return scope.classKeys.includes(`${targetCode}:${sem}`);
}

async function isFacultyAssignedToSubject(userId, subjectId) {
  const scope = await getFacultyScope(userId);
  if (scope.role === "admin") return true;
  if (scope.isHod && !scope.hodBranchCode) return true;
  return scope.subjectIds.includes(String(subjectId));
}

module.exports = {
  resolveHodBranchCode,
  getFacultyScope,
  isFacultyAssignedToClass,
  isFacultyAssignedToSubject,
};