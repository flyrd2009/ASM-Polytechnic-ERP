const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_ADM_BAK_DIR;

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

const modified = [];
function saveChecked(fp, next, isCjs, label) {
  if (isCjs) new vm.Script(next, { filename: fp });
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

for (const rel of ["backend/src/models/AdmissionApplication.js", "backend/src/routes/admissionRoutes.js"]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated AdmissionApplication.js & admissionRoutes.js");

patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("AdmissionApplication")) {
    next = next.replace(
      'const Student = require("./Student");',
      'const Student = require("./Student");\nconst { AdmissionApplication, ADMISSION_STATUSES, ADMISSION_TYPES } = require("./AdmissionApplication");'
    );
    if (!next.includes("AdmissionApplication")) {
      next = next.replace(
        'const { Student } = require("./Student");',
        'const { Student } = require("./Student");\nconst { AdmissionApplication, ADMISSION_STATUSES, ADMISSION_TYPES } = require("./AdmissionApplication");'
      );
    }
    next = next.replace(
      /module\.exports\s*=\s*\{/,
      "module.exports = {\n  AdmissionApplication,\n  ADMISSION_STATUSES,\n  ADMISSION_TYPES,"
    );
    notes.push("registered AdmissionApplication");
  }
  return { next, notes };
});

patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("admissionRoutes")) {
    next = next.replace(
      'const studentRoutes = require("./routes/studentRoutes");',
      'const studentRoutes = require("./routes/studentRoutes");\nconst admissionRoutes = require("./routes/admissionRoutes");'
    );
    next = next.replace(
      'app.use("/api", (req, res) => res.status(404)',
      'app.use("/api/admissions", admissionRoutes);\n\napp.use("/api", (req, res) => res.status(404)'
    );
    notes.push("mounted /api/admissions");
  }
  return { next, notes };
});

patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("admissions:")) {
    next = next.replace(
      '    students: ["read", "write", "delete", "approve"],',
      '    students: ["read", "write", "delete", "approve"],\n    admissions: ["read", "write", "approve"],'
    );
    notes.push("added admin admissions permission");
  }
  return { next, notes };
});

patchFile("backend/src/middleware/uploadAccess.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"admissions"')) {
    const guard = [
      '      if (folder === "admissions" && role !== "admin") {',
      '        return res.status(403).json({ error: "Forbidden." });',
      '      }',
      '      if (folder === "results" || folder === "performance") {',
    ].join("\n");
    next = next.replace('      if (folder === "results" || folder === "performance") {', guard);
    notes.push("admissions folder admin-only");
  }
  return { next, notes };
});

patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"AdmissionApplication"')) {
    next = next.replace('  "Student",', '  "Student",\n  "AdmissionApplication",');
    next = next.replace(
      /(\n\};\s*\n\s*function broadcastUpdate)/,
      '\n  admissionapplication: new Set(["admin"]),$1'
    );
    notes.push("added AdmissionApplication topic");
  }
  return { next, notes };
});

patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="admissions"')) {
    next = next.replace(
      'const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));',
      'const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));\nconst Admissions = lazy(() => import("./pages/Admissions"));'
    );
    const adminRe = /(<Route\s+path="admin\/users"[\s\S]*?<AdminUsers \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const route = [
      "",
      '                    <Route',
      '                      path="admissions"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin"]}>',
      '                          <Admissions />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (adminRe.test(next)) {
      next = next.replace(adminRe, "$1\n" + route);
      notes.push("added /admissions route");
    }
  }
  return { next, notes };
});

patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/admissions"')) return { next: src, notes: ["already has /admissions"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  let done = false;
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);
    if (activeRole === "admin" && !done && ln.includes('to: "/students"')) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/admissions", label: "Admissions", icon: "checkSquare" },');
      done = true;
      notes.push("added admin Admissions link");
    }
  }
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite AdmissionApplication Table Sync ===");
  const { sequelize, AdmissionApplication } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await AdmissionApplication.sync();
    console.log("[PASS] admission_applications table ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Admission Verification Workflow installed & built cleanly!");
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