const { Student, Subject, Parent } = require("../models");

async function resolveFacultyAllotments(userId, models = {}) {
  const Allotment = models.SubjectAllotment || models.FacultySubjectAssignment;
  if (!Allotment) return [];
  const rows = await Allotment.findAll({
    where: { userId },
    raw: true,
  }).catch(() => []);
  return rows.map((r) => ({
    subjectId: r.subjectId || r.subject_id,
    subjectCode: r.subjectCode || r.subject_code,
    componentType: r.componentType || r.component_type || "theory",
    branch: r.branch,
    semester: r.semester,
  }));
}

async function resolveStudentAllotments(userId) {
  const student = await Student.findOne({ where: { userId }, raw: true });
  if (!student) return { student: null, subjects: [] };
  const subjects = Subject
    ? await Subject.findAll({
        where: { branch: student.branch, semester: student.currentSemester },
        raw: true,
      }).catch(() => [])
    : [];
  return { student, subjects };
}

async function resolveParentAllotments(userId) {
  if (!Parent) return { parent: null, students: [], subjects: [] };
  const parent = await Parent.findOne({ where: { userId }, raw: true }).catch(() => null);
  if (!parent) return { parent: null, students: [], subjects: [] };

  const students = await Student.findAll({
    where: { parentId: parent.id },
    raw: true,
  }).catch(() => []);

  if (!students.length || !Subject) {
    return { parent, students, subjects: [] };
  }

  const subjectSets = await Promise.all(
    students.map((st) =>
      Subject.findAll({
        where: { branch: st.branch, semester: st.currentSemester },
        raw: true,
      }).catch(() => [])
    )
  );

  const seen = new Set();
  const subjects = [];
  for (const list of subjectSets) {
    for (const sub of list) {
      const key = `${sub.branch}|${sub.semester}|${sub.subjectCode || sub.code || sub.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        subjects.push(sub);
      }
    }
  }

  return { parent, students, subjects };
}

module.exports = {
  resolveFacultyAllotments,
  resolveStudentAllotments,
  resolveParentAllotments,
};