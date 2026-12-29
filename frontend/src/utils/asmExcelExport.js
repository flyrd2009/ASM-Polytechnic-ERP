import * as XLSX from "xlsx";
import { mergeStudentRegistrationMeta } from "../components/EnrollStudentForm";
import { getBranchExcelTabName } from "../constants/branches";

const INSTITUTION_HEADER = [
  "ASM POLYTECHNIC, MATHURA (1695)",
  "A UNIT OF B.S.A. COLLEGE OF ENGG. & TECH., MATHURA",
  "(Estd. & Governed by : Shri Agrawal Shiksha Mandal (Regd.), Mathura)",
];

function sanitizeSheetName(name, fallback = "Sheet") {
  const shortName = getBranchExcelTabName(name);
  const cleaned = String(shortName || fallback)
    .replace(/[:\\/?*[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 31);
}

function buildHeaderSheet({ sessionTitle, subHeading, columns, rows }) {
  const colCount = Math.max(columns.length - 1, 0);
  const generatedOn = `Generated Date: ${new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}   |   Total Records: ${rows.length}`;

  const aoa = [
    [INSTITUTION_HEADER[0]],
    [INSTITUTION_HEADER[1]],
    [INSTITUTION_HEADER[2]],
    [sessionTitle],
    [subHeading],
    [generatedOn],
    [],
    columns,
    ...rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: colCount } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: colCount } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: colCount } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: colCount } },
  ];

  ws["!cols"] = columns.map((col, idx) => {
    const maxDataLen = rows.reduce((max, r) => {
      const val = r[idx] != null ? String(r[idx]) : "";
      return Math.max(max, val.length);
    }, col.length);
    return { wch: Math.min(Math.max(maxDataLen + 4, 14), 46) };
  });

  ws["!rows"] = [
    { hpt: 24 },
    { hpt: 18 },
    { hpt: 18 },
    { hpt: 22 },
    { hpt: 20 },
    { hpt: 18 },
    { hpt: 10 },
    { hpt: 24 },
  ];

  return ws;
}

export function exportBranchWiseStudentsExcel(students = [], selectedBranch = "ALL") {
  const wb = XLSX.utils.book_new();

  const columns = [
    "S.No.",
    "Student ID",
    "Enrollment No.",
    "Name of Student",
    "Father's Name",
    "Branch",
    "Year / Sem",
    "Category",
    "Permanent Address",
    "Permanent PIN",
    "Communication Address",
    "Comm. PIN",
    "Mobile No. (Self)",
    "Mobile No. (Parents)",
    "Parent Portal ID",
    "E-mail",
    "Hosteller / Day Scholar",
    "Batch",
    "Registration Date",
  ];

  const enriched = students.map(mergeStudentRegistrationMeta);

  const filtered =
    selectedBranch && selectedBranch !== "ALL"
      ? enriched.filter((s) => (s.branch || "General") === selectedBranch)
      : enriched;

  const grouped = new Map();
  filtered.forEach((student) => {
    const branchKey = (student.branch || "General").trim();
    if (!grouped.has(branchKey)) grouped.set(branchKey, []);
    grouped.get(branchKey).push(student);
  });

  if (grouped.size === 0) {
    grouped.set(selectedBranch !== "ALL" ? selectedBranch : "Students", []);
  }

  const usedSheetNames = new Set();

  grouped.forEach((branchStudents, branchName) => {
    const rows = branchStudents.map((s, idx) => {
      const userObj = s.User || s.user || {};
      const yearSem =
        s.yearSem ||
        (s.currentSemester
          ? `Year ${Math.ceil(Number(s.currentSemester) / 2)} / Sem ${s.currentSemester}`
          : "—");

      return [
        idx + 1,
        s.studentId || userObj.loginId || s.loginId || "—",
        s.enrollmentNo || "Provisional",
        userObj.fullName || s.fullName || "—",
        s.fatherName || s.guardianName || "—",
        branchName,
        yearSem,
        s.category || "GEN",
        s.permanentAddress || s.address || "—",
        s.permanentPin || "—",
        s.communicationAddress || s.permanentAddress || s.address || "—",
        s.communicationPin || s.permanentPin || "—",
        userObj.phone || s.phone || "—",
        s.guardianPhone || s.parentPhone || "—",
        s.parentLoginId || "—",
        userObj.email || s.email || "—",
        s.residenceType || "Day Scholar",
        s.batch || (s.batchYear ? `${s.batchYear}-${Number(s.batchYear) + 3}` : "2026-2029"),
        s.registrationDate || (s.createdAt ? String(s.createdAt).slice(0, 10) : "—"),
      ];
    });

    const ws = buildHeaderSheet({
      sessionTitle: "PROVISIONAL / REGISTRATION STUDENT REGISTER (SESSION-2026-27)",
      subHeading: `BRANCH: ${branchName.toUpperCase()}`,
      columns,
      rows,
    });

    let sheetName = sanitizeSheetName(branchName, "Branch");
    let counter = 2;
    while (usedSheetNames.has(sheetName)) {
      sheetName = sanitizeSheetName(`${branchName} ${counter++}`, "Branch");
    }
    usedSheetNames.add(sheetName);

    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const fileTag =
    selectedBranch && selectedBranch !== "ALL"
      ? getBranchExcelTabName(selectedBranch).replace(/\s+/g, "_")
      : "Branch_Wise";
  XLSX.writeFile(wb, `ASM_Polytechnic_Students_${fileTag}_2026-27.xlsx`);
}

export function exportBranchWiseTeachersExcel(teachers = [], selectedDepartment = "ALL") {
  const wb = XLSX.utils.book_new();

  const columns = [
    "S.No.",
    "Employee / Teacher ID",
    "Name of Faculty",
    "Department / Branch",
    "Designation",
    "Qualification",
    "Assigned Subjects",
    "Mobile No.",
    "E-mail",
    "Joining Date",
    "Account Status",
  ];

  const filtered =
    selectedDepartment && selectedDepartment !== "ALL"
      ? teachers.filter((t) => (t.department || t.branch || "General") === selectedDepartment)
      : teachers;

  const grouped = new Map();
  filtered.forEach((teacher) => {
    const deptKey = (teacher.department || teacher.branch || "General Faculty").trim();
    if (!grouped.has(deptKey)) grouped.set(deptKey, []);
    grouped.get(deptKey).push(teacher);
  });

  if (grouped.size === 0) {
    grouped.set(selectedDepartment !== "ALL" ? selectedDepartment : "Faculty", []);
  }

  const usedSheetNames = new Set();

  grouped.forEach((deptTeachers, deptName) => {
    const rows = deptTeachers.map((t, idx) => [
      idx + 1,
      t.loginId || t.employeeId || "—",
      t.fullName || "—",
      deptName,
      t.designation || "Lecturer",
      t.qualification || "—",
      Array.isArray(t.subjects) ? t.subjects.join(", ") : t.subjects || "—",
      t.phone || "—",
      t.email || "—",
      t.joiningDate || (t.createdAt ? String(t.createdAt).slice(0, 10) : "—"),
      (t.status || "active").toUpperCase(),
    ]);

    const ws = buildHeaderSheet({
      sessionTitle: "FACULTY / TEACHING STAFF REGISTER (SESSION-2026-27)",
      subHeading: `DEPARTMENT / BRANCH: ${deptName.toUpperCase()}`,
      columns,
      rows,
    });

    let sheetName = sanitizeSheetName(deptName, "Department");
    let counter = 2;
    while (usedSheetNames.has(sheetName)) {
      sheetName = sanitizeSheetName(`${deptName} ${counter++}`, "Department");
    }
    usedSheetNames.add(sheetName);

    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const fileTag =
    selectedDepartment && selectedDepartment !== "ALL"
      ? getBranchExcelTabName(selectedDepartment).replace(/\s+/g, "_")
      : "Department_Wise";
  XLSX.writeFile(wb, `ASM_Polytechnic_Faculty_${fileTag}_2026-27.xlsx`);
}