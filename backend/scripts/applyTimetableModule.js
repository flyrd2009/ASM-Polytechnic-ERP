const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_TT_BAK_DIR;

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

// A. backend/src/models/index.js
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("Timetable")) {
    next = next.replace(
      'const AuditLog = require("./AuditLog");',
      'const AuditLog = require("./AuditLog");\nconst Timetable = require("./Timetable");'
    );
    next = next.replace(
      /  AuditLog,\s*\n/,
      "  AuditLog,\n  Timetable,\n"
    );
    notes.push("registered Timetable");
  }
  return { next, notes };
});

// B. backend/src/server.js
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("timetableRoutes")) {
    next = next.replace(
      'const approvalRoutes = require("./routes/approvalRoutes");',
      'const approvalRoutes = require("./routes/approvalRoutes");\nconst timetableRoutes = require("./routes/timetableRoutes");'
    );
    next = next.replace(
      'app.use("/api/approvals", approvalRoutes);',
      'app.use("/api/approvals", approvalRoutes);\napp.use("/api/timetables", timetableRoutes);'
    );
    notes.push("mounted /api/timetables");
  }
  return { next, notes };
});

// C. backend/src/middleware/rbac.js — add timetable permissions
patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("timetable:")) {
    next = next.replace(
      '    syllabus: ["read", "write", "delete"],',
      '    syllabus: ["read", "write", "delete"],\n    timetable: ["read", "write", "approve"],'
    );
    next = next.replace(
      '    syllabus: ["read"],\n    results: ["read", "write"],',
      '    syllabus: ["read"],\n    timetable: ["read"], // Write/publish requires HOD sub-role\n    results: ["read", "write"],'
    );
    next = next.replace(
      '    syllabus: [],\n    results: [],\n    library: ["read", "write"],',
      '    syllabus: [],\n    timetable: [],\n    results: [],\n    library: ["read", "write"],'
    );
    next = next.replace(
      '    syllabus: [],\n    results: [],\n    library: [],',
      '    syllabus: [],\n    timetable: [],\n    results: [],\n    library: [],'
    );
    next = next.replace(
      '    syllabus: ["read"],\n    results: ["read"], // Published linked child only',
      '    syllabus: ["read"],\n    timetable: ["read"], // Linked child published only\n    results: ["read"], // Published linked child only'
    );
    next = next.replace(
      '    syllabus: ["read"],\n    results: ["read"], // Published own results only',
      '    syllabus: ["read"],\n    timetable: ["read"], // Own branch+sem published only\n    results: ["read"], // Published own results only'
    );
    notes.push("added timetable permissions");
  }
  return { next, notes };
});

// D. backend/src/middleware/uploadAccess.js — block accounts/library & enforce scope on timetables
patchFile("backend/src/middleware/uploadAccess.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"timetables"')) {
    next = next.replace(
      'const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results"]);',
      'const ACCOUNTS_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "timetables"]);'
    );
    next = next.replace(
      'const LIBRARY_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "fees", "receipts"]);',
      'const LIBRARY_BLOCKED_FOLDERS = new Set(["syllabus", "homework", "performance", "results", "fees", "receipts", "timetables"]);'
    );
    const guardBlock = [
      '      if (folder === "timetables") {',
      '        const fileUrl = "/uploads" + normalized;',
      '        const tt = models.Timetable ? await models.Timetable.findOne({ where: { fileUrl } }) : null;',
      '        if (!tt) return res.status(404).json({ error: "Timetable file not found." });',
      '        if (role === "admin") return next();',
      '        const dbUser = models.User ? await models.User.findByPk(req.user.sub, { attributes: ["id", "subRole"] }) : null;',
      '        const isHod = role === "faculty" && String(dbUser?.subRole || "").toLowerCase() === "hod";',
      '        if (isHod) return next();',
      '        if (tt.publishStatus !== "published") return res.status(403).json({ error: "Timetable is not published." });',
      '        if (role === "faculty") return next();',
      '        const { extractBranchShortCode } = require("../utils/loginId");',
      '        const ttCode = extractBranchShortCode(tt.branch);',
      '        if (role === "student") {',
      '          const st = models.Student ? await models.Student.findOne({ where: { userId: req.user.sub } }) : null;',
      '          if (!st || extractBranchShortCode(st.branch) !== ttCode || Number(st.currentSemester) !== Number(tt.semester)) {',
      '            return res.status(403).json({ error: "You do not have access to this timetable." });',
      '          }',
      '          return next();',
      '        }',
      '        if (role === "parent") {',
      '          const children = await getParentChildren(models, req.user.sub);',
      '          const ok = children.some((c) => extractBranchShortCode(c.branch) === ttCode && Number(c.currentSemester) === Number(tt.semester));',
      '          if (!ok) return res.status(403).json({ error: "You do not have access to this timetable." });',
      '          return next();',
      '        }',
      '        return res.status(403).json({ error: "Forbidden." });',
      '      }',
      '      if (folder === "results" || folder === "performance") {',
    ].join("\n");
    next = next.replace('      if (folder === "results" || folder === "performance") {', guardBlock);
    notes.push("timetables folder access guard");
  }
  return { next, notes };
});

// E. backend/src/utils/realtime.js — track Timetable topic for allowed roles only
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"Timetable"')) {
    next = next.replace('  "LibraryIssue",\n]);', '  "LibraryIssue",\n  "Timetable",\n]);');
    next = next.replace(
      '  syllabusitem: new Set(["admin", "faculty", "student", "parent"]),',
      '  syllabusitem: new Set(["admin", "faculty", "student", "parent"]),\n  timetable: new Set(["admin", "faculty", "student", "parent"]),'
    );
    notes.push("added Timetable realtime topic");
  }
  return { next, notes };
});

// F. backend/src/controllers/authController.js — include subRole on refresh response too
patchFile("backend/src/controllers/authController.js", true, (src) => {
  const notes = [];
  let next = src;
  const target = "      role: user.role,\n      loginId: user.loginId,";
  const rep = "      role: user.role,\n      subRole: user.subRole || null,\n      loginId: user.loginId,";
  const count = next.split(target).length - 1;
  if (count > 0) {
    next = next.split(target).join(rep);
    notes.push("added subRole x" + count);
  }
  return { next, notes };
});

// G. frontend/src/App.jsx — add /timetable route (admin, faculty, student, parent)
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="timetable"')) {
    next = next.replace(
      'const Syllabus = lazy(() => import("./pages/Syllabus"));',
      'const Syllabus = lazy(() => import("./pages/Syllabus"));\nconst Timetable = lazy(() => import("./pages/Timetable"));'
    );
    const sylAnchor = [
      '                    <Route',
      '                      path="syllabus"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent"]}>',
      '                          <Syllabus />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    const ttRoute = [
      sylAnchor,
      '                    <Route',
      '                      path="timetable"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent"]}>',
      '                          <Timetable />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (next.includes(sylAnchor)) {
      next = next.replace(sylAnchor, ttRoute);
      notes.push("added /timetable route");
    }
  }
  return { next, notes };
});

// H. frontend/src/components/ASMSidebar.jsx — add Timetable link to admin, faculty, student, parent ONLY
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/timetable"')) return { next: src, notes: ["already has /timetable"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const addedRoles = [];
  const allowedSidebarRoles = new Set(["admin", "faculty", "student", "parent"]);
  const inserted = new Set();

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if (
      allowedSidebarRoles.has(activeRole) &&
      !inserted.has(activeRole) &&
      (ln.includes('to: "/syllabus"') || ln.includes('to: "/calendar"'))
    ) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/timetable", label: "Timetable", icon: "calendar" },');
      inserted.add(activeRole);
      addedRoles.push(activeRole);
    }
  }
  if (addedRoles.length > 0) notes.push("links added for: " + addedRoles.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite Timetable Table Sync ===");
  const { sequelize, Timetable } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await Timetable.sync();
    console.log("[PASS] Table timetables ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Check multer availability ===");
  require.resolve("multer", { paths: [backend] });
  console.log("[PASS] multer resolved.");

  console.log("\n=== 3. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Timetable Module installed & built cleanly!");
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