const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_LIB_BAK_DIR;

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

function replaceOnce(src, find, rep, note, notes) {
  if (src.includes(find)) {
    notes.push(note);
    return src.replace(find, () => rep);
  }
  return src;
}

function replaceAllExact(src, find, rep, note, notes) {
  const count = src.split(find).length - 1;
  if (count > 0) {
    notes.push(note + " x" + count);
    return src.split(find).join(rep);
  }
  return src;
}

function showLines(rel, start, end) {
  const fp = path.join(root, rel);
  console.log("\n=== " + rel + " (" + start + "-" + end + ") ===");
  if (!fs.existsSync(fp)) {
    console.log("[MISSING]");
    return;
  }
  const lines = readLf(fp).split("\n");
  const s = Math.max(1, start);
  const e = Math.min(lines.length, end);
  for (let i = s; i <= e; i++) {
    console.log(String(i).padStart(4, " ") + ": " + lines[i - 1]);
  }
}

// -----------------------------------------------------------------------------
// BACKEND
// -----------------------------------------------------------------------------
// 1. User model ROLES
patchFile("backend/src/models/User.js", true, (src) => {
  const notes = [];
  if (src.includes('"library"')) return { next: src, notes: ["has library"] };
  const next = replaceOnce(
    src,
    'const ROLES = ["admin", "faculty", "student", "parent", "accounts"];',
    'const ROLES = ["admin", "faculty", "student", "parent", "accounts", "library"];',
    "ROLES",
    notes
  );
  return { next, notes };
});

// 2. Express validators
patchFile("backend/src/middleware/validators.js", true, (src) => {
  const notes = [];
  const next = replaceAllExact(
    src,
    '["admin", "faculty", "student", "parent", "accounts"]',
    '["admin", "faculty", "student", "parent", "accounts", "library"]',
    "isIn roles",
    notes
  );
  return { next, notes };
});

// 3. libraryRoutes.js — full management for admin + library, read for all roles
patchFile("backend/src/routes/libraryRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  next = replaceAllExact(
    next,
    'requireRole("admin")',
    'requireRole("admin", "library")',
    "manage routes",
    notes
  );
  next = replaceAllExact(
    next,
    'requireRole("admin", "faculty", "student", "parent")',
    'requireRole("admin", "library", "faculty", "student", "parent")',
    "read routes",
    notes
  );
  next = replaceOnce(
    next,
    '["student", "faculty", "admin", "accounts"].includes(borrowerRole)',
    '["student", "faculty", "admin", "accounts", "library"].includes(borrowerRole)',
    "borrowerRole",
    notes
  );
  return { next, notes };
});

// 4. studentRoutes.js — read-only student lookup for library desk
patchFile("backend/src/routes/studentRoutes.js", true, (src) => {
  const notes = [];
  const next = replaceAllExact(
    src,
    'requireRole("admin", "faculty", "accounts")',
    'requireRole("admin", "faculty", "accounts", "library")',
    "read-only students",
    notes
  );
  return { next, notes };
});

// 5. importRoutes.js — accept library / librarian / lib in Staff Excel import
patchFile("backend/src/routes/importRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  next = replaceOnce(
    next,
    'const ALLOWED_STAFF_ROLES = new Set(["faculty", "accounts", "admin"]);',
    'const ALLOWED_STAFF_ROLES = new Set(["faculty", "accounts", "library", "admin"]);',
    "ALLOWED_STAFF_ROLES",
    notes
  );
  next = replaceOnce(
    next,
    'if (["accounts", "accountant", "finance"].includes(r)) return "accounts";',
    'if (["accounts", "accountant", "finance"].includes(r)) return "accounts";\n  if (["library", "librarian", "lib"].includes(r)) return "library";',
    "normalizeStaffRole",
    notes
  );
  next = replaceOnce(
    next,
    'Invalid Role (use faculty/accounts/admin)',
    'Invalid Role (use faculty/accounts/library/admin)',
    "validation message",
    notes
  );
  return { next, notes };
});

// 6. realtime.js — add library to librarybook/libraryissue/student sets if present
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  for (const key of ["librarybook", "libraryissue"]) {
    const re = new RegExp("(" + key + ":\\s*new Set\\(\\[)([^\\]]+)(\\]\\))");
    const m = next.match(re);
    if (m && !m[2].includes('"library"')) {
      next = next.replace(re, (_, a, b, c) => a + b.trimEnd() + ', "library"' + c);
      notes.push(key);
    }
  }
  return { next, notes };
});

// -----------------------------------------------------------------------------
// FRONTEND
// -----------------------------------------------------------------------------
// 7. App.jsx — exact route guards (leaving homework/syllabus/performance/results untouched!)
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  next = replaceAllExact(
    next,
    'allowedRoles={["admin", "faculty", "accounts"]}',
    'allowedRoles={["admin", "faculty", "accounts", "library"]}',
    "students routes",
    notes
  );
  next = replaceAllExact(
    next,
    'allowedRoles={["admin", "faculty", "student", "parent", "accounts"]}',
    'allowedRoles={["admin", "faculty", "student", "parent", "accounts", "library"]}',
    "leaves/calendar/gallery/notices",
    notes
  );
  const libRouteRe = /(path="library"[\s\S]{0,120}allowedRoles=\{\[)"admin", "faculty", "student", "parent"(\]\})/;
  if (libRouteRe.test(next)) {
    next = next.replace(libRouteRe, '$1"admin", "library", "faculty", "student", "parent"$2');
    notes.push("library route");
  }
  return { next, notes };
});

// 8. Library.jsx — grant library role full management permissions
patchFile("frontend/src/pages/Library.jsx", false, (src) => {
  const notes = [];
  const next = replaceOnce(
    src,
    'const isAdmin = String(user?.role || "").toLowerCase() === "admin";',
    'const isAdmin = ["admin", "library"].includes(String(user?.role || "").toLowerCase());',
    "isAdmin includes library",
    notes
  );
  return { next, notes };
});

// 9. AdminUsers.jsx, AdminSecuritySettings.jsx, CreateUserModal.jsx — ROLES dropdown & table
for (const rel of [
  "frontend/src/pages/admin/AdminUsers.jsx",
  "frontend/src/pages/admin/AdminSecuritySettings.jsx",
  "frontend/src/components/admin/CreateUserModal.jsx",
]) {
  patchFile(rel, false, (src) => {
    const notes = [];
    if (src.includes('"library"')) return { next: src, notes: ["has library"] };
    const next = replaceOnce(
      src,
      'const ROLES = ["admin", "faculty", "student", "parent", "accounts"];',
      'const ROLES = ["admin", "faculty", "student", "parent", "accounts", "library"];',
      "ROLES",
      notes
    );
    return { next, notes };
  });
}

// 10. AddStaffModal.jsx
patchFile("frontend/src/components/admin/AddStaffModal.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"Library"')) {
    next = replaceOnce(
      next,
      '  "Accounts & Finance",',
      '  "Accounts & Finance",\n  "Library",',
      "STAFF_DEPARTMENTS",
      notes
    );
  }
  if (!next.includes('nextRole === "library"')) {
    next = replaceOnce(
      next,
      '      nextRole === "accounts"\n        ? "Accounts & Finance"\n        : nextRole === "admin"',
      '      nextRole === "accounts"\n        ? "Accounts & Finance"\n        : nextRole === "library"\n        ? "Library"\n        : nextRole === "admin"',
      "default department",
      notes
    );
    next = replaceOnce(
      next,
      '      nextRole === "accounts"\n        ? "Accountant"\n        : nextRole === "admin"',
      '      nextRole === "accounts"\n        ? "Accountant"\n        : nextRole === "library"\n        ? "Librarian"\n        : nextRole === "admin"',
      "default designation",
      notes
    );
  }
  next = replaceOnce(
    next,
    'Create Faculty, Accounts, or Admin portal account using Employee ID',
    'Create Faculty, Accounts, Library, or Admin portal account using Employee ID',
    "subtitle",
    notes
  );
  if (!next.includes('value="library"')) {
    next = replaceOnce(
      next,
      '<option value="accounts">Accounts Staff</option>',
      '<option value="accounts">Accounts Staff</option>\n                  <option value="library">Library Staff (Librarian)</option>',
      "role option",
      notes
    );
  }
  // Safely mirror generateEmployeeId accounts branch -> library (LIB) if pattern matches
  const genAccRe = /(if \(role === "accounts"\) \{\s*\n\s*return `[^`]+?)(ACC|FIN|ACCT)([^`]*`;\s*\n\s*\})/;
  if (!next.includes('role === "library"') && genAccRe.test(next)) {
    next = next.replace(genAccRe, (full, p1, codeTok, p3) => {
      const libBranch = full.replace('if (role === "accounts")', 'else if (role === "library")').replace(codeTok, "LIB");
      return full + " " + libBranch;
    });
    notes.push("generateEmployeeId LIB");
  }
  return { next, notes };
});

// 11. StaffDirectoryTab.jsx
patchFile("frontend/src/components/admin/StaffDirectoryTab.jsx", false, (src) => {
  const notes = [];
  let next = src;
  next = replaceOnce(
    next,
    'const STAFF_ROLES = new Set(["faculty", "teacher", "accounts", "admin"]);',
    'const STAFF_ROLES = new Set(["faculty", "teacher", "accounts", "library", "admin"]);',
    "STAFF_ROLES",
    notes
  );
  if (!next.includes("library:")) {
    next = replaceOnce(
      next,
      '  accounts: "erp-badge-warning",',
      '  accounts: "erp-badge-warning",\n  library: "erp-badge-info",',
      "badge color",
      notes
    );
  }
  if (!next.includes('value="library"')) {
    next = replaceOnce(
      next,
      '<option value="accounts">Accounts</option>',
      '<option value="accounts">Accounts</option>\n            <option value="library">Library</option>',
      "filter option",
      notes
    );
  }
  if (!next.includes('r === "library"')) {
    next = replaceOnce(
      next,
      '    let accounts = 0;',
      '    let accounts = 0;\n    let library = 0;',
      "stats init",
      notes
    );
    next = replaceOnce(
      next,
      '      else if (r === "accounts") accounts += 1;',
      '      else if (r === "accounts") accounts += 1;\n      else if (r === "library") library += 1;',
      "stats count",
      notes
    );
    next = replaceOnce(
      next,
      '    return { total: staff.length, faculty, accounts, admin };',
      '    return { total: staff.length, faculty, accounts, library, admin };',
      "stats return",
      notes
    );
  }
  return { next, notes };
});

// 12. ASMSidebar.jsx — dedicated Library portal sidebar
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes("\n  library: [")) return { next: src, notes: ["has library nav"] };
  const anchor = [
    '  accounts: [',
    '    {',
    '      id: "core",',
    '      title: "Core",',
    '      items: [',
    '        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },',
    '        { to: "/fees", label: "Fees & Ledger", icon: "wallet" },',
    '        { to: "/students", label: "Students", icon: "graduation" },',
    '        { to: "/leaves", label: "My Leaves", icon: "leave" },',
    '      ],',
    '    },',
    '    {',
    '      id: "campus",',
    '      title: "Campus",',
    '      items: [',
    '        { to: "/calendar", label: "Calendar", icon: "calendar" },',
    '        { to: "/gallery", label: "Gallery", icon: "gallery" },',
    '        { to: "/notices", label: "Notices", icon: "notice" },',
    '        { to: "/profile", label: "Profile", icon: "user" },',
    '      ],',
    '    },',
    '  ],',
  ].join("\n");

  const libraryNav = [
    '  library: [',
    '    {',
    '      id: "core",',
    '      title: "Core",',
    '      items: [',
    '        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },',
    '        { to: "/library", label: "Digital Library", icon: "library" },',
    '        { to: "/students", label: "Students", icon: "graduation" },',
    '        { to: "/leaves", label: "My Leaves", icon: "leave" },',
    '      ],',
    '    },',
    '    {',
    '      id: "campus",',
    '      title: "Campus",',
    '      items: [',
    '        { to: "/calendar", label: "Calendar", icon: "calendar" },',
    '        { to: "/gallery", label: "Gallery", icon: "gallery" },',
    '        { to: "/notices", label: "Notices", icon: "notice" },',
    '        { to: "/profile", label: "Profile", icon: "user" },',
    '      ],',
    '    },',
    '  ],',
  ].join("\n");

  const next = replaceOnce(src, anchor, anchor + "\n" + libraryNav, "library sidebar", notes);
  return { next, notes };
});

// 13. Legacy AppLayout.jsx sync
patchFile("frontend/src/components/AppLayout.jsx", false, (src) => {
  const notes = [];
  const next = replaceAllExact(
    src,
    "roles: ['admin', 'faculty', 'teacher', 'student', 'parent', 'accounts']",
    "roles: ['admin', 'faculty', 'teacher', 'student', 'parent', 'accounts', 'library']",
    "legacy nav roles",
    notes
  );
  return { next, notes };
});

// 14. Leaves.jsx — allow library staff to apply for leave
patchFile("frontend/src/pages/Leaves.jsx", false, (src) => {
  const notes = [];
  const next = replaceOnce(
    src,
    'const canApply = ["faculty", "student", "accounts"].includes(user?.role);',
    'const canApply = ["faculty", "student", "accounts", "library"].includes(user?.role);',
    "canApply",
    notes
  );
  return { next, notes };
});

// 15. Dashboard.jsx — library staff count + Librarian KPI/Donut/Quick Actions
patchFile("frontend/src/pages/Dashboard.jsx", false, (src) => {
  const notes = [];
  let next = src;

  next = replaceOnce(
    next,
    '["faculty", "teacher", "accounts", "admin"].includes(String(u.role || "").toLowerCase())',
    '["faculty", "teacher", "accounts", "library", "admin"].includes(String(u.role || "").toLowerCase())',
    "staffCount",
    notes
  );

  next = replaceOnce(
    next,
    '    users: [],\n  });',
    '    users: [],\n    books: [],\n    issues: [],\n  });',
    "state books/issues",
    notes
  );

  next = replaceOnce(
    next,
    '      const [stRes, hwRes, lvRes, ntRes, feeRes, usrRes] = await Promise.all([',
    '      const [stRes, hwRes, lvRes, ntRes, feeRes, usrRes, bkRes, issRes] = await Promise.all([',
    "fetch tuple",
    notes
  );

  next = replaceOnce(
    next,
    '        role === "admin"\n          ? api.get("/admin/users").catch(() => ({ data: { users: [] } }))\n          : Promise.resolve({ data: { users: [] } }),\n      ]);',
    '        role === "admin"\n          ? api.get("/admin/users").catch(() => ({ data: { users: [] } }))\n          : Promise.resolve({ data: { users: [] } }),\n        role === "library"\n          ? api.get("/library/books").catch(() => ({ data: { books: [] } }))\n          : Promise.resolve({ data: { books: [] } }),\n        role === "library"\n          ? api.get("/library/issues").catch(() => ({ data: { issues: [] } }))\n          : Promise.resolve({ data: { issues: [] } }),\n      ]);',
    "library fetch",
    notes
  );

  next = replaceOnce(
    next,
    '        users: usrRes.data?.users || [],\n      });',
    '        users: usrRes.data?.users || [],\n        books: Array.isArray(bkRes.data?.books) ? bkRes.data.books : (Array.isArray(bkRes.data) ? bkRes.data : []),\n        issues: Array.isArray(issRes.data?.issues) ? issRes.data.issues : (Array.isArray(issRes.data) ? issRes.data : []),\n      });',
    "setData books/issues",
    notes
  );

  next = replaceOnce(
    next,
    '    if (role === "faculty") {\n      return [\n        { label: "Total Students"',
    '    if (role === "library") {\n      const activeIssues = data.issues.filter((i) => String(i.status || "").toLowerCase() === "issued").length;\n      const overdueIssues = data.issues.filter((i) => Boolean(i.isOverdue)).length;\n      return [\n        { label: "Catalog Books", value: data.books.length.toLocaleString("en-IN"), cls: "glass-kpi-1" },\n        { label: "Issued Books", value: activeIssues.toLocaleString("en-IN"), cls: "glass-kpi-2" },\n        { label: "Overdue Returns", value: overdueIssues.toLocaleString("en-IN"), cls: "glass-kpi-3" },\n        { label: "Total Students", value: data.students.length.toLocaleString("en-IN"), cls: "glass-kpi-4" },\n      ];\n    }\n    if (role === "faculty") {\n      return [\n        { label: "Total Students"',
    "library KPIs",
    notes
  );

  next = replaceOnce(
    next,
    '    if (role === "faculty") {\n      return [\n        { label: "Attendance"',
    '    if (role === "library") {\n      return [\n        { label: "Digital Library", icon: "library", to: "/library", primary: true },\n        { label: "Students", icon: "graduation", to: "/students" },\n        { label: "My Leaves", icon: "leave", to: "/leaves" },\n        { label: "Export Report", icon: "download", onClick: handleExportCsv },\n      ];\n    }\n    if (role === "faculty") {\n      return [\n        { label: "Attendance"',
    "library quickActions",
    notes
  );

  next = replaceOnce(
    next,
    '  }, [role, data.fees, data.notices.length, metrics]);',
    '  }, [role, data.fees, data.issues, data.books, data.notices.length, metrics]);',
    "donut deps",
    notes
  );

  next = replaceOnce(
    next,
    '    return {\n      title: "Leave Breakdown",',
    '    if (role === "library" && data.issues.length > 0) {\n      const issuedCnt = data.issues.filter((i) => String(i.status || "").toLowerCase() === "issued" && !i.isOverdue).length;\n      const overdueCnt = data.issues.filter((i) => Boolean(i.isOverdue)).length;\n      const returnedCnt = data.issues.filter((i) => String(i.status || "").toLowerCase() === "returned").length;\n      return {\n        title: "Library Issue Status",\n        center: "Records",\n        segments: [\n          { label: "Issued", value: issuedCnt, color: "var(--glass-secondary)" },\n          { label: "Overdue", value: overdueCnt, color: "var(--glass-primary)" },\n          { label: "Returned", value: returnedCnt, color: "var(--glass-accent)" },\n        ],\n      };\n    }\n    return {\n      title: "Leave Breakdown",',
    "library donut",
    notes
  );

  next = replaceOnce(
    next,
    '  useRealtimeSync(["Student", "FeeRecord", "LeaveApplication", "Homework", "Announcement", "User"], loadDashboard);',
    '  useRealtimeSync(["Student", "FeeRecord", "LeaveApplication", "Homework", "Announcement", "User", "LibraryBook", "LibraryIssue"], loadDashboard);',
    "realtime sync",
    notes
  );

  return { next, notes };
});

// -----------------------------------------------------------------------------
// DATABASE: Seed SecuritySetting row for 'library' + inspect remaining checks
// -----------------------------------------------------------------------------
(async () => {
  console.log("\n=== 1. Syncing SecuritySetting row for 'library' ===");
  const { sequelize, SecuritySetting } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    const [row, created] = await SecuritySetting.findOrCreate({
      where: { role: "library" },
      defaults: {
        role: "library",
        sessionTimeoutMinutes: 20,
        maxFailedAttempts: 5,
        lockoutMinutes: 15,
        forcePasswordResetOnUnlock: true,
        singleSessionEnforced: false,
        twoFactorRequired: false,
      },
    });
    console.log("[PASS] SecuritySetting 'library' -> " + (created ? "CREATED" : "ALREADY EXISTS") + " (timeout=" + row.sessionTimeoutMinutes + "m)");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build Check (vite build) ===");
  try {
    execSync("npm run build", { cwd: frontend, stdio: "inherit" });
    console.log("\n[PASS] library role installed & vite build clean!");
    console.log("Backups saved in: " + bakDir);
  } catch {
    console.log("\n[ROLLBACK] vite build failed — restoring modified files...");
    for (let i = modified.length - 1; i >= 0; i--) {
      const m = modified[i];
      if (fs.existsSync(m.bak)) {
        fs.copyFileSync(m.bak, m.fp);
        console.log("[RESTORED] " + path.relative(root, m.fp));
      }
    }
    process.exitCode = 1;
  }

  // Read-only audit of files not blindly patched
  showLines("backend/src/middleware/rbac.js", 1, 60);
  showLines("backend/src/middleware/uploadAccess.js", 60, 100);
  showLines("backend/src/utils/realtime.js", 1, 45);
  showLines("frontend/src/components/admin/AddStaffModal.jsx", 62, 82);
  showLines("frontend/src/components/admin/EditUserModal.jsx", 1, 80);
})().catch((err) => {
  console.error("[ERR]", err);
  process.exit(1);
});