const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_LIBOPS_BAK_DIR;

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
for (const rel of ["backend/src/models/LibraryOps.js", "backend/src/routes/libraryOpsRoutes.js"]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated LibraryOps.js & libraryOpsRoutes.js");

// A. backend/src/models/index.js
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("LibraryOps")) {
    const reqLine = 'const { LibraryPolicy, LibraryCategory, LibraryRenewalLog, LibraryFineRecord, LibraryLostBook } = require("./LibraryOps");';
    next = next.replace(
      'const LibraryIssue = require("./LibraryIssue");',
      'const LibraryIssue = require("./LibraryIssue");\n' + reqLine
    );
    next = next.replace(
      /  LibraryIssue,\s*\n/,
      "  LibraryIssue,\n  LibraryPolicy,\n  LibraryCategory,\n  LibraryRenewalLog,\n  LibraryFineRecord,\n  LibraryLostBook,\n"
    );
    notes.push("registered 5 LibraryOps models");
  }
  return { next, notes };
});

// B. backend/src/server.js
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("libraryOpsRoutes")) {
    next = next.replace(
      'const libraryRoutes = require("./routes/libraryRoutes");',
      'const libraryRoutes = require("./routes/libraryRoutes");\nconst libraryOpsRoutes = require("./routes/libraryOpsRoutes");'
    );
    next = next.replace(
      'app.use("/api/library", libraryRoutes);',
      'app.use("/api/library", libraryRoutes);\napp.use("/api/library-ops", libraryOpsRoutes);'
    );
    notes.push("mounted /api/library-ops");
  }
  return { next, notes };
});

// C. backend/src/routes/approvalRoutes.js — automatic Library approval side-effects
patchFile("backend/src/routes/approvalRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("applyLibraryApprovalSideEffect")) {
    next = next.replace(
      'const { ApprovalRequest, APPROVAL_TYPES } = require("../models");',
      'const { ApprovalRequest, APPROVAL_TYPES, LibraryFineRecord, LibraryLostBook, LibraryCategory } = require("../models");'
    );
    const helper = [
      "",
      "async function applyLibraryApprovalSideEffect(item, status) {",
      "  try {",
      '    if (item.type === "fine_waiver" && LibraryFineRecord) {',
      "      const fine = (item.resourceId ? await LibraryFineRecord.findByPk(item.resourceId) : null) ||",
      "        (await LibraryFineRecord.findOne({ where: { waiverApprovalId: item.id } }));",
      "      if (!fine) return;",
      '      if (status === "approved") {',
      "        const waived = Number(fine.calculatedAmount || fine.netAmount || 0);",
      '        await fine.update({ waivedAmount: waived, netAmount: 0, status: "waived" });',
      '      } else if (status === "rejected" && fine.status === "waiver_pending") {',
      '        await fine.update({ status: "unpaid" });',
      "      }",
      '    } else if (item.type === "lost_book_fine" && LibraryLostBook) {',
      "      const lost = (item.resourceId ? await LibraryLostBook.findByPk(item.resourceId) : null) ||",
      "        (await LibraryLostBook.findOne({ where: { approvalRequestId: item.id } }));",
      "      if (!lost) return;",
      "      const fine = lost.fineRecordId && LibraryFineRecord ? await LibraryFineRecord.findByPk(lost.fineRecordId) : null;",
      '      if (status === "approved") {',
      '        await lost.update({ status: "confirmed_lost" });',
      '        if (fine) await fine.update({ status: "unpaid" });',
      '      } else if (status === "rejected") {',
      '        await lost.update({ status: "reported" });',
      '        if (fine) await fine.update({ status: "waived", waivedAmount: Number(fine.calculatedAmount || 0), netAmount: 0 });',
      "      }",
      '    } else if (item.type === "book_category_delete" && LibraryCategory && status === "approved") {',
      "      const cat = item.resourceId ? await LibraryCategory.findByPk(item.resourceId) : null;",
      '      if (cat) await cat.update({ isActive: false, deletedAt: new Date(), deleteApprovalId: item.id });',
      "    }",
      "  } catch (e) {",
      '    console.error("Library approval side-effect error:", e.message || e);',
      "  }",
      "}",
      "",
    ].join("\n");
    next = next.replace("router.use(requireAuth);", helper + "router.use(requireAuth);");
    next = next.replace(
      '  await logAudit(req, {\n    action: "approval." + status,',
      '  await applyLibraryApprovalSideEffect(item, status);\n\n  await logAudit(req, {\n    action: "approval." + status,'
    );
    notes.push("wired fine_waiver, lost_book_fine & book_category_delete hooks");
  }
  return { next, notes };
});

// D. backend/src/utils/realtime.js — track LibraryOps topics for allowed roles only
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"LibraryFineRecord"')) {
    const addModels = [
      '  "LibraryPolicy",',
      '  "LibraryCategory",',
      '  "LibraryRenewalLog",',
      '  "LibraryFineRecord",',
      '  "LibraryLostBook",',
    ].join("\n");
    next = next.replace('  "LibraryIssue",', '  "LibraryIssue",\n' + addModels);
    const addTopics = [
      '  librarypolicy: new Set(["admin", "faculty", "student", "parent", "library"]),',
      '  librarycategory: new Set(["admin", "faculty", "student", "parent", "library"]),',
      '  libraryrenewallog: new Set(["admin", "faculty", "student", "parent", "library"]),',
      '  libraryfinerecord: new Set(["admin", "faculty", "student", "parent", "library"]),',
      '  librarylostbook: new Set(["admin", "faculty", "student", "parent", "library"]),',
    ].join("\n");
    next = next.replace(
      /(\n\};\s*\n\s*function broadcastUpdate)/,
      "\n" + addTopics + "$1"
    );
    notes.push("added LibraryOps realtime topics");
  }
  return { next, notes };
});

// E. frontend/src/App.jsx — add /library-operations route
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="library-operations"')) {
    next = next.replace(
      'const Library = lazy(() => import("./pages/Library"));',
      'const Library = lazy(() => import("./pages/Library"));\nconst LibraryOperations = lazy(() => import("./pages/LibraryOperations"));'
    );
    const libRouteRe = /(<Route\s+path="library"[\s\S]*?<Library \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const opsRoute = [
      "",
      '                    <Route',
      '                      path="library-operations"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "library", "faculty", "student", "parent"]}>',
      '                          <LibraryOperations />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (libRouteRe.test(next)) {
      next = next.replace(libRouteRe, "$1\n" + opsRoute);
      notes.push("added /library-operations route");
    } else {
      throw new Error("Could not match /library route anchor in App.jsx");
    }
  }
  return { next, notes };
});

// F. frontend/src/components/ASMSidebar.jsx — add Renewals & Fines link (accounts excluded!)
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/library-operations"')) return { next: src, notes: ["already has /library-operations"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const allowed = new Set(["admin", "library", "faculty", "student", "parent"]);
  const inserted = new Set();
  const addedRoles = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if (allowed.has(activeRole) && !inserted.has(activeRole) && ln.includes('to: "/library"')) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      const lbl = activeRole === "library" ? "Renewals & Fines" : "Library Fines";
      out.push(indent + '{ to: "/library-operations", label: "' + lbl + '", icon: "library" },');
      inserted.add(activeRole);
      addedRoles.push(activeRole);
    }
  }
  if (addedRoles.length > 0) notes.push("links added for: " + addedRoles.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. Existing LibraryBook / LibraryIssue Schema Check ===");
  const models = require(path.join(backend, "src", "models"));
  const {
    sequelize,
    LibraryBook,
    LibraryIssue,
    LibraryPolicy,
    LibraryCategory,
    LibraryRenewalLog,
    LibraryFineRecord,
    LibraryLostBook,
  } = models;
  try {
    await sequelize.authenticate();
    console.log("LibraryBook fields :", Object.keys(LibraryBook.rawAttributes || {}).join(", "));
    console.log("LibraryIssue fields:", Object.keys(LibraryIssue.rawAttributes || {}).join(", "));

    console.log("\n=== 2. SQLite Additive Table Sync & Default Seed ===");
    await LibraryPolicy.sync();
    await LibraryCategory.sync();
    await LibraryRenewalLog.sync();
    await LibraryFineRecord.sync();
    await LibraryLostBook.sync();

    const [, polCreated] = await LibraryPolicy.findOrCreate({
      where: { policyKey: "default" },
      defaults: { policyKey: "default" },
    });
    console.log("[PASS] library_policies ready (" + (polCreated ? "seeded defaults" : "existing") + ")");

    const catCount = await LibraryCategory.count();
    if (catCount === 0) {
      const defaults = [
        ["FICTION", "FIC"], ["REFERENCE", "REF"], ["SAMPLE PAPER", "SMP"], ["TEXT BOOK", "TXT"],
        ["NOVEL", "NVL"], ["QUESTION BANK", "QBK"], ["ENGLISH LANGUAGE", "ENG"], ["COMPETITIVE EXAM", "CMP"],
        ["LAB MANUAL", "LAB"], ["PROJECT REPORT", "PRJ"], ["JOURNAL / MAGAZINE", "JRN"], ["OTHER", "OTH"],
      ];
      for (const [name, code] of defaults) {
        await LibraryCategory.create({ name, code, isActive: true, createdByLoginId: "system" });
      }
      console.log("[PASS] library_categories seeded (" + defaults.length + " rows).");
    } else {
      console.log("[PASS] library_categories ready (" + catCount + " rows).");
    }
    console.log("[PASS] library_renewal_logs, library_fine_records, library_lost_books ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 3. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Library Renewals, Auto-Fine Calculator & Lost Books installed!");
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