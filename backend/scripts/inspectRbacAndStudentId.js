const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const out = [];

function log(line) {
  out.push(line);
  console.log(line);
}

function readClean(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "");
}

function showLines(rel, start, end) {
  const fp = path.join(root, rel);
  log("\n=== " + rel + " (" + start + "-" + end + ") ===");
  if (!fs.existsSync(fp)) {
    log("[MISSING]");
    return;
  }
  const lines = readClean(fp).split(/\r?\n/);
  const s = Math.max(1, start);
  const e = Math.min(lines.length, end);
  for (let i = s; i <= e; i++) {
    log(String(i).padStart(4, " ") + ": " + lines[i - 1]);
  }
  if (lines.length > e) log("... (" + (lines.length - e) + " more lines)");
}

function grepFile(rel, regex, maxHits) {
  const fp = path.join(root, rel);
  log("\n=== Match in " + rel + " ===");
  if (!fs.existsSync(fp)) {
    log("[MISSING]");
    return;
  }
  const lines = readClean(fp).split(/\r?\n/);
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > 260) continue;
    if (regex.test(lines[i])) {
      log(String(i + 1).padStart(4, " ") + ": " + lines[i]);
      count += 1;
      if (maxHits && count >= maxHits) {
        log("... (truncated at " + maxHits + " hits)");
        break;
      }
    }
  }
  if (count === 0) log("(no matches)");
}

// 1. Core RBAC, upload access & branch helpers
showLines("backend/src/middleware/rbac.js", 1, 120);
showLines("backend/src/middleware/uploadAccess.js", 1, 140);
showLines("backend/src/utils/erpHelpers.js", 1, 120);
showLines("backend/src/utils/realtime.js", 1, 60);

// 2. Models tail & key financial / academic models
showLines("backend/src/models/User.js", 90, 120);
showLines("backend/src/models/Student.js", 1, 100);
showLines("backend/src/models/FeeRecord.js", 1, 90);
showLines("backend/src/models/LeaveApplication.js", 1, 90);

// 3. Route-level authorization audit
showLines("backend/src/routes/feeRoutes.js", 1, 80);
showLines("backend/src/routes/leaveRoutes.js", 1, 120);
grepFile("backend/src/routes/attendanceRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|library|accounts|delete/i, 30);
grepFile("backend/src/routes/homeworkRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|delete/i, 30);
grepFile("backend/src/routes/syllabusRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|delete/i, 30);
grepFile("backend/src/routes/resultRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|lock|delete/i, 30);
grepFile("backend/src/routes/performanceRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|delete/i, 30);
grepFile("backend/src/routes/parentRoutes.js", /router\.|requireRole|role|admin|faculty|student|parent|delete/i, 30);
grepFile("backend/src/routes/adminRoutes.js", /router\.|requireRole|role|audit|log|delete|user/i, 35);

// 4. Student Login ID generation points
showLines("backend/src/routes/importRoutes.js", 205, 360);
grepFile("backend/src/controllers/adminController.js", /loginId|studentCode|enrollmentNo|rollNo|deleteUser|updateUser|role/i, 35);
grepFile("backend/src/controllers/feeController.js", /delete|remove|destroy|refund|reverse|waive|status|role|export/i, 30);
grepFile("backend/src/controllers/studentController.js", /role|accounts|library|faculty|studentId|delete|attributes|exclude/i, 35);

// 5. Frontend forms & modals
grepFile("frontend/src/components/EnrollStudentForm.jsx", /loginId|studentCode|enrollment|roll|branch|batch|year|ASM|generate/i, 35);
grepFile("frontend/src/components/admin/ImportStudentsModal.jsx", /loginId|studentCode|enrollment|roll|branch|batch|year|ASM|student/i, 30);
grepFile("frontend/src/components/admin/AddStaffModal.jsx", /generateEmployeeId|return `|role ===/i, 20);
grepFile("frontend/src/components/admin/EditUserModal.jsx", /ROLES|role|designation|department|subRole/i, 25);

const outPath = path.join(process.env.USERPROFILE || root, "Desktop", "asm_rbac_inspect.txt");
fs.writeFileSync(outPath, out.join("\n"), "utf8");
console.log("\nSaved to: " + outPath + " (NO .env or secrets included)");