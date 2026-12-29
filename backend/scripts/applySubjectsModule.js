const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_SUB_BAK_DIR;

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

const modified = [];
function saveChecked(fp, next, isCjs, label) {
  if (isCjs) {
    new vm.Script(next, { filename: fp });
  }
  const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
  const bak = path.join(bakDir, rel);
  if (!fs.existsSync(bak)) fs.copyFileSync(fp, bak);
  fs.writeFileSync(fp, next, "utf8");
  modified.push({ fp, bak });
  console.log("[OK] " + label);
}

function patchFile(rel, isCjs, transform) {
  const fp = path.join(root, rel);
  if (!fs.existsSync(fp)) {
    console.log("[MISSING] " + rel);
    return;
  }
  const orig = readLf(fp);
  const { next, notes } = transform(orig);
  if (next !== orig) {
    saveChecked(fp, next, isCjs, rel + (notes.length ? " (" + notes.join(", ") + ")" : ""));
  } else {
    console.log("[SKIP] " + rel + (notes.length ? " (" + notes.join(", ") + ")" : " (already updated)"));
  }
}

// Syntax validate newly written CJS files
for (const rel of [
  "backend/src/models/SubjectOps.js",
  "backend/src/utils/facultyScope.js",
  "backend/src/routes/subjectRoutes.js",
]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated SubjectOps.js, facultyScope.js & subjectRoutes.js");

// A. backend/src/models/index.js
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("SubjectOps")) {
    const reqLine = 'const { Department, Subject, FacultyAssignment, SUBJECT_TYPES } = require("./SubjectOps");';
    next = next.replace(
      'const LibraryIssue = require("./LibraryIssue");',
      'const LibraryIssue = require("./LibraryIssue");\n' + reqLine
    );
    next = next.replace(
      /module\.exports\s*=\s*\{/,
      "module.exports = {\n  Department,\n  Subject,\n  FacultyAssignment,\n  SUBJECT_TYPES,"
    );
    notes.push("registered Department, Subject & FacultyAssignment");
  }
  return { next, notes };
});

// B. backend/src/server.js
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("subjectRoutes")) {
    next = next.replace(
      'const libraryRoutes = require("./routes/libraryRoutes");',
      'const libraryRoutes = require("./routes/libraryRoutes");\nconst subjectRoutes = require("./routes/subjectRoutes");'
    );
    next = next.replace(
      'app.use("/api", (req, res) => res.status(404)',
      'app.use("/api/subjects", subjectRoutes);\n\napp.use("/api", (req, res) => res.status(404)'
    );
    notes.push("mounted /api/subjects");
  }
  return { next, notes };
});

// C. backend/src/middleware/rbac.js
patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  const roleRules = {
    admin: '    departments: ["read", "write", "approve"],\n    subjects: ["read", "write", "approve"],\n    assignments: ["read", "write", "approve"],',
    faculty: '    departments: ["read"],\n    subjects: ["read"], // HOD manages branch subjects & assignments\n    assignments: ["read"],',
    library: "    departments: [],\n    subjects: [],\n    assignments: [],",
    accounts: "    departments: [],\n    subjects: [],\n    assignments: [],",
    parent: '    departments: ["read"],\n    subjects: ["read"], // Linked child semester only\n    assignments: ["read"],',
    student: '    departments: ["read"],\n    subjects: ["read"], // Own semester only\n    assignments: ["read"],',
  };
  for (const [r, block] of Object.entries(roleRules)) {
    const re = new RegExp("(  " + r + ": \\{[\\s\\S]*?)(  \\},)");
    const m = next.match(re);
    if (m && !m[1].includes("subjects:")) {
      const updated = m[1].replace(/(    syllabus:[^\n]*\n)/, "$1" + block + "\n");
      if (updated !== m[1]) {
        next = next.replace(m[0], updated + m[2]);
        notes.push(r);
      }
    }
  }
  return { next, notes };
});

// D. backend/src/utils/realtime.js
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"Subject"')) {
    next = next.replace(
      '  "LibraryIssue",',
      '  "LibraryIssue",\n  "Department",\n  "Subject",\n  "FacultyAssignment",'
    );
    const addTopics = [
      '  department: new Set(["admin", "faculty", "student", "parent"]),',
      '  subject: new Set(["admin", "faculty", "student", "parent"]),',
      '  facultyassignment: new Set(["admin", "faculty", "student", "parent"]),',
    ].join("\n");
    next = next.replace(
      /(\n\};\s*\n\s*function broadcastUpdate)/,
      "\n" + addTopics + "$1"
    );
    notes.push("added Department/Subject/FacultyAssignment realtime topics");
  }
  return { next, notes };
});

// E. frontend/src/App.jsx
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="subjects"')) {
    next = next.replace(
      'const Syllabus = lazy(() => import("./pages/Syllabus"));',
      'const Syllabus = lazy(() => import("./pages/Syllabus"));\nconst Subjects = lazy(() => import("./pages/Subjects"));'
    );
    const sylRe = /(<Route\s+path="syllabus"[\s\S]*?<Syllabus \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const subRoute = [
      "",
      '                    <Route',
      '                      path="subjects"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent"]}>',
      '                          <Subjects />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (sylRe.test(next)) {
      next = next.replace(sylRe, "$1\n" + subRoute);
      notes.push("added /subjects route");
    } else {
      throw new Error("Could not find /syllabus route anchor in App.jsx");
    }
  }
  return { next, notes };
});

// F. frontend/src/components/ASMSidebar.jsx (confirmed icon: "graduation")
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/subjects"')) return { next: src, notes: ["already has /subjects"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const allowed = new Set(["admin", "faculty", "student", "parent"]);
  const inserted = new Set();
  const addedRoles = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if (
      allowed.has(activeRole) &&
      !inserted.has(activeRole) &&
      (ln.includes('to: "/syllabus"') || ln.includes('to: "/timetable"'))
    ) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/subjects", label: "Subjects", icon: "graduation" },');
      inserted.add(activeRole);
      addedRoles.push(activeRole);
    }
  }
  if (addedRoles.length > 0) notes.push("links added for: " + addedRoles.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite Additive Table Sync & Default Departments Seed ===");
  const { sequelize, Department, Subject, FacultyAssignment } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await Department.sync();
    await Subject.sync();
    await FacultyAssignment.sync();

    const deptCount = await Department.count();
    if (deptCount === 0) {
      const defaults = [
        ["Computer Science & Engineering", "CS", "Diploma in Computer Science & Engineering"],
        ["Information Technology", "IT", "Diploma in Information Technology"],
        ["Electrical Engineering", "EE", "Diploma in Electrical Engineering"],
        ["Electronics Engineering", "EC", "Diploma in Electronics Engineering"],
        ["Mechanical Engineering", "ME", "Diploma in Mechanical Engineering"],
        ["Civil Engineering", "CE", "Diploma in Civil Engineering"],
      ];
      for (const [name, code, description] of defaults) {
        await Department.create({ name, code, description, isActive: true, createdByLoginId: "system" });
      }
      console.log("[PASS] departments seeded (" + defaults.length + " rows).");
    } else {
      console.log("[PASS] departments ready (" + deptCount + " rows).");
    }
    console.log("[PASS] subjects & faculty_assignments ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Subjects, Departments & Faculty Assignment Module built cleanly!");
  console.log("Backups saved in: " + bakDir);
})().catch((err) => {
  console.error("\n[ROLLBACK] Error:", err.message || err);
  for (let i = modified.length - 1; i >= 0; i -= 1) {
    const m = modified[i];
    if (fs.existsSync(m.bak)) {
      fs.copyFileSync(m.bak, m.fp);
      console.log("[RESTORED] " + path.relative(root, m.fp));
    }
  }
  process.exit(1);
});