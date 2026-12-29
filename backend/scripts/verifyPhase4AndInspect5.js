const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");

function readLines(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
}

function showRange(rel, start, end) {
  const fp = path.join(root, rel);
  console.log(`\n=== ${rel} (${start}-${end}) ===`);
  if (!fs.existsSync(fp)) {
    console.log("[MISSING]");
    return;
  }
  const lines = readLines(fp);
  const s = Math.max(1, start);
  const e = Math.min(lines.length, end);
  for (let i = s; i <= e; i++) {
    console.log(`${String(i).padStart(4, " ")}: ${lines[i - 1]}`);
  }
}

function findFiles(dir, re, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name);
    if (ent.isDirectory()) findFiles(fp, re, out);
    else if (re.test(ent.name)) out.push(path.relative(root, fp));
  }
  return out;
}

(async () => {
  const models = require(path.join(backend, "src", "models"));
  const {
    sequelize, User, Student, Parent, LeaveApplication, FeeRecord,
    CalendarEvent, GalleryPhoto, PerformanceRecord, ResultRecord,
    SyllabusItem, LibraryBook, LibraryIssue, Homework, AttendanceRecord,
  } = models;

  let failed = 0;
  async function check(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
    } catch (err) {
      failed += 1;
      console.log(`[FAIL] ${name} -> ${err.name}: ${err.message}`);
    }
  }

  try {
    await sequelize.authenticate();
    console.log("=== 1. Read-Only Sequelize Model & Association Check ===");
    await check("User (incl. 7 staff columns)", () =>
      User.findAll({ limit: 1, attributes: { exclude: ["passwordHash"] } })
    );
    await check("Student (incl. 15 reg columns)", () => Student.findAll({ limit: 1 }));
    await check("Parent", () => Parent.findAll({ limit: 1 }));
    await check("LeaveApplication + User (as: user)", () =>
      LeaveApplication.findAll({
        limit: 1,
        include: [{ model: User, as: "user", attributes: ["id", "fullName", "loginId", "role"] }],
      })
    );
    await check("FeeRecord + Student (as: student) + User", () =>
      FeeRecord.findAll({
        limit: 1,
        include: [{
          model: Student,
          as: "student",
          attributes: ["id", "enrollmentNo"],
          include: [{ model: User, attributes: ["id", "fullName"] }],
        }],
      })
    );
    await check("LibraryBook + LibraryIssue (as: issues)", () =>
      LibraryBook.findAll({ limit: 1, include: [{ model: LibraryIssue, as: "issues" }] })
    );
    await check("LibraryIssue + LibraryBook (as: book)", () =>
      LibraryIssue.findAll({ limit: 1, include: [{ model: LibraryBook, as: "book" }] })
    );
    await check("CalendarEvent", () => CalendarEvent.findAll({ limit: 1 }));
    await check("GalleryPhoto", () => GalleryPhoto.findAll({ limit: 1 }));
    await check("PerformanceRecord", () => PerformanceRecord.findAll({ limit: 1 }));
    await check("ResultRecord", () => ResultRecord.findAll({ limit: 1 }));
    await check("SyllabusItem", () => SyllabusItem.findAll({ limit: 1 }));
    await check("Homework", () => Homework.findAll({ limit: 1 }));
    await check("AttendanceRecord", () => AttendanceRecord.findAll({ limit: 1 }));
    console.log(`Model checks done: ${failed === 0 ? "14/14 PASSED" : failed + " FAILED"}`);

    console.log("\n=== 2. ImportStudent Files in frontend/src ===");
    console.log(findFiles(path.join(frontend, "src"), /import.*student/i).join("\n") || "None");

    const auPath = path.join(frontend, "src", "pages", "admin", "AdminUsers.jsx");
    console.log("\n=== 3. AdminUsers.jsx (ImportStudent / showImport lines) ===");
    if (fs.existsSync(auPath)) {
      readLines(auPath).forEach((l, i) => {
        if (/importstudent|showimport/i.test(l)) {
          console.log(`${String(i + 1).padStart(4, " ")}: ${l}`);
        }
      });
    }

    showRange("frontend/src/components/EnrollStudentForm.jsx", 1, 60);
    showRange("backend/src/controllers/studentController.js", 1, 160);
  } finally {
    await sequelize.close().catch(() => {});
  }
  if (failed > 0) process.exit(1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});