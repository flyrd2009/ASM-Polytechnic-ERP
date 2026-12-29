const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_CMP_BAK_DIR;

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

// Syntax check newly written backend files before wiring
for (const rel of ["backend/src/models/Complaint.js", "backend/src/routes/complaintRoutes.js"]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated Complaint.js & complaintRoutes.js");

// A. backend/src/models/index.js
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("require(\"./Complaint\")")) {
    const reqLine = 'const { Complaint, COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } = require("./Complaint");';
    if (next.includes('const Timetable = require("./Timetable");')) {
      next = next.replace('const Timetable = require("./Timetable");', 'const Timetable = require("./Timetable");\n' + reqLine);
    } else if (next.includes('const AuditLog = require("./AuditLog");')) {
      next = next.replace('const AuditLog = require("./AuditLog");', 'const AuditLog = require("./AuditLog");\n' + reqLine);
    } else {
      next = next.replace('const QrLoginSession = require("./QrLoginSession");', 'const QrLoginSession = require("./QrLoginSession");\n' + reqLine);
    }

    const expLines = "  Complaint,\n  COMPLAINT_CATEGORIES,\n  COMPLAINT_PRIORITIES,\n  COMPLAINT_STATUSES,";
    if (/  Timetable,\s*\n/.test(next)) {
      next = next.replace(/  Timetable,\s*\n/, "  Timetable,\n" + expLines + "\n");
    } else if (/  AuditLog,\s*\n/.test(next)) {
      next = next.replace(/  AuditLog,\s*\n/, "  AuditLog,\n" + expLines + "\n");
    } else {
      next = next.replace(/  QrLoginSession,\s*\n/, "  QrLoginSession,\n" + expLines + "\n");
    }
    notes.push("registered Complaint model & constants");
  }
  return { next, notes };
});

// B. backend/src/server.js
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("complaintRoutes")) {
    if (next.includes('const timetableRoutes = require("./routes/timetableRoutes");')) {
      next = next.replace(
        'const timetableRoutes = require("./routes/timetableRoutes");',
        'const timetableRoutes = require("./routes/timetableRoutes");\nconst complaintRoutes = require("./routes/complaintRoutes");'
      );
      next = next.replace(
        'app.use("/api/timetables", timetableRoutes);',
        'app.use("/api/timetables", timetableRoutes);\napp.use("/api/complaints", complaintRoutes);'
      );
    } else if (next.includes('const approvalRoutes = require("./routes/approvalRoutes");')) {
      next = next.replace(
        'const approvalRoutes = require("./routes/approvalRoutes");',
        'const approvalRoutes = require("./routes/approvalRoutes");\nconst complaintRoutes = require("./routes/complaintRoutes");'
      );
      next = next.replace(
        'app.use("/api/approvals", approvalRoutes);',
        'app.use("/api/approvals", approvalRoutes);\napp.use("/api/complaints", complaintRoutes);'
      );
    } else {
      next = next.replace(
        'const libraryRoutes = require("./routes/libraryRoutes");',
        'const libraryRoutes = require("./routes/libraryRoutes");\nconst complaintRoutes = require("./routes/complaintRoutes");'
      );
      next = next.replace(
        'app.use("/api/library", libraryRoutes);',
        'app.use("/api/library", libraryRoutes);\napp.use("/api/complaints", complaintRoutes);'
      );
    }
    notes.push("mounted /api/complaints");
  }
  return { next, notes };
});

// C. backend/src/middleware/rbac.js — scoped per-role replacement
patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  const roleRules = {
    admin: '    complaints: ["read", "write", "approve"], // Review/resolve; no hard delete',
    faculty: "    complaints: [],",
    library: "    complaints: [],",
    accounts: "    complaints: [],",
    parent: '    complaints: ["read", "write"], // Own complaints only; no delete after processing',
    student: '    complaints: ["read", "write"], // Own complaints only; no delete after processing',
  };
  for (const [r, line] of Object.entries(roleRules)) {
    const re = new RegExp("(  " + r + ": \\{[\\s\\S]*?)(  \\},)");
    const m = next.match(re);
    if (m && !m[1].includes("complaints:")) {
      const updatedBody = m[1].replace(/(    notices:[^\n]*\n)/, "$1" + line + "\n");
      if (updatedBody !== m[1]) {
        next = next.replace(m[0], updatedBody + m[2]);
        notes.push(r);
      }
    }
  }
  return { next, notes };
});

// D. backend/src/middleware/uploadAccess.js — strict complaint attachment privacy
patchFile("backend/src/middleware/uploadAccess.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"complaints"')) {
    next = next.replace(/const ACCOUNTS_BLOCKED_FOLDERS = new Set\(\[([^\]]+)\]\);/, (m, inner) => {
      return inner.includes('"complaints"')
        ? m
        : 'const ACCOUNTS_BLOCKED_FOLDERS = new Set([' + inner.trimEnd() + ', "complaints"]);';
    });
    next = next.replace(/const LIBRARY_BLOCKED_FOLDERS = new Set\(\[([^\]]+)\]\);/, (m, inner) => {
      return inner.includes('"complaints"')
        ? m
        : 'const LIBRARY_BLOCKED_FOLDERS = new Set([' + inner.trimEnd() + ', "complaints"]);';
    });
    const guardBlock = [
      '      if (folder === "complaints") {',
      '        if (role !== "admin" && role !== "student" && role !== "parent") {',
      '          return res.status(403).json({ error: "Forbidden." });',
      '        }',
      '        const fileUrl = "/uploads" + normalized;',
      '        const cmp = models.Complaint ? await models.Complaint.findOne({ where: { attachmentUrl: fileUrl } }) : null;',
      '        if (!cmp) return res.status(404).json({ error: "Complaint attachment not found." });',
      '        if (role === "admin" || String(cmp.submittedById) === String(req.user.sub)) return next();',
      '        return res.status(403).json({ error: "You do not have access to this attachment." });',
      '      }',
      '      if (folder === "results" || folder === "performance") {',
    ].join("\n");
    next = next.replace('      if (folder === "results" || folder === "performance") {', guardBlock);
    notes.push("complaints attachment owner/admin guard");
  }
  return { next, notes };
});

// E. backend/src/utils/realtime.js — track Complaint only for admin, student, parent
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"Complaint"')) {
    if (next.includes('  "Timetable",\n]);')) {
      next = next.replace('  "Timetable",\n]);', '  "Timetable",\n  "Complaint",\n]);');
    } else {
      next = next.replace('  "LibraryIssue",\n]);', '  "LibraryIssue",\n  "Complaint",\n]);');
    }
    next = next.replace(
      /(\n\};\s*\n\s*function broadcastUpdate)/,
      '\n  complaint: new Set(["admin", "student", "parent"]),$1'
    );
    notes.push("added Complaint realtime topic");
  }
  return { next, notes };
});

// F. frontend/src/App.jsx — add /complaints route (admin, student, parent ONLY)
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="complaints"')) {
    if (next.includes('import("./pages/Timetable")')) {
      next = next.replace(
        'const Timetable = lazy(() => import("./pages/Timetable"));',
        'const Timetable = lazy(() => import("./pages/Timetable"));\nconst Complaints = lazy(() => import("./pages/Complaints"));'
      );
    } else {
      next = next.replace(
        'const Syllabus = lazy(() => import("./pages/Syllabus"));',
        'const Syllabus = lazy(() => import("./pages/Syllabus"));\nconst Complaints = lazy(() => import("./pages/Complaints"));'
      );
    }
    const noticesRe = /(<Route\s+path="notices"[\s\S]*?<Notices \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const cmpRoute = [
      '',
      '                    <Route',
      '                      path="complaints"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "student", "parent"]}>',
      '                          <Complaints />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (noticesRe.test(next)) {
      next = next.replace(noticesRe, "$1\n" + cmpRoute);
      notes.push("added /complaints route");
    } else {
      throw new Error("Could not find /notices route anchor in App.jsx");
    }
  }
  return { next, notes };
});

// G. frontend/src/components/ASMSidebar.jsx — add Complaints link for admin, student, parent ONLY
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/complaints"')) return { next: src, notes: ["already has /complaints"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const allowedRoles = new Set(["admin", "student", "parent"]);
  const inserted = new Set();
  const addedRoles = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if (
      allowedRoles.has(activeRole) &&
      !inserted.has(activeRole) &&
      ln.includes('to: "/notices"')
    ) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/complaints", label: "Complaints", icon: "notice" },');
      inserted.add(activeRole);
      addedRoles.push(activeRole);
    }
  }
  if (addedRoles.length > 0) notes.push("links added for: " + addedRoles.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite Complaint Table Sync ===");
  const { sequelize, Complaint } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await Complaint.sync();
    console.log("[PASS] Table complaints ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Complaints & Grievance Module installed & built cleanly!");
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