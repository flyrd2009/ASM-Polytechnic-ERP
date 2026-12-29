const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const out = [];

function log(line) {
  out.push(line);
  console.log(line);
}

function readClean(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "");
}

function listDirNames(rel) {
  const d = path.join(root, rel);
  if (!fs.existsSync(d)) return "[MISSING]";
  return fs.readdirSync(d).sort().join(", ");
}

function listFiles(dir, exts, skipDirs, acc) {
  if (!fs.existsSync(dir)) return acc;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (let i = 0; i < entries.length; i++) {
    const ent = entries[i];
    if (ent.isDirectory()) {
      if (!skipDirs.has(ent.name)) {
        listFiles(path.join(dir, ent.name), exts, skipDirs, acc);
      }
    } else {
      const lower = ent.name.toLowerCase();
      if (lower.startsWith(".env")) continue;
      if (exts.has(path.extname(lower))) {
        acc.push(path.join(dir, ent.name));
      }
    }
  }
  return acc;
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

(async () => {
  const skipDirs = new Set(["node_modules", "dist", ".git", "_backups", "backups", "uploads", "logs"]);
  const codeExts = new Set([".js", ".jsx", ".ts", ".tsx"]);

  log("=== 1. Key Directory Listings ===");
  log("backend/src/models: " + listDirNames("backend/src/models"));
  log("backend/src/routes: " + listDirNames("backend/src/routes"));
  log("backend/src/middleware: " + listDirNames("backend/src/middleware"));
  log("backend/src/validators: " + listDirNames("backend/src/validators"));
  log("frontend/src/components/admin: " + listDirNames("frontend/src/components/admin"));
  log("frontend/src/pages/admin: " + listDirNames("frontend/src/pages/admin"));

  log("\n=== 2. All Files Mentioning 'accounts' / 'accountant' / 'librarian' ===");
  const files = []
    .concat(listFiles(path.join(backend, "src"), codeExts, skipDirs, []))
    .concat(listFiles(path.join(frontend, "src"), codeExts, skipDirs, []));

  let hitFiles = 0;
  for (let f = 0; f < files.length; f++) {
    const fp = files[f];
    const rel = path.relative(root, fp);
    const lines = readClean(fp).split(/\r?\n/);
    const hits = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].length > 260) continue;
      if (/\baccounts\b|\baccountant\b|\blibrarian\b/i.test(lines[i])) {
        hits.push("  " + String(i + 1).padStart(4, " ") + ": " + lines[i].trim());
      }
    }
    if (hits.length > 0) {
      hitFiles += 1;
      log(rel + " (" + hits.length + ")");
      hits.slice(0, 12).forEach(function (h) { log(h); });
      if (hits.length > 12) log("  ... (" + (hits.length - 12) + " more lines)");
    }
  }
  log("Total files matching accounts/accountant/librarian: " + hitFiles);

  showLines("backend/src/models/User.js", 1, 100);
  showLines("backend/src/routes/libraryRoutes.js", 1, 120);
  grepFile("backend/src/routes/libraryRoutes.js", /router\.|requireRole|requireAuth|role|admin|faculty/i, 45);
  showLines("frontend/src/App.jsx", 125, 310);

  grepFile("backend/src/controllers/adminController.js", /role|VALID|ALLOWED|STAFF|faculty|student|accounts|enum/i, 45);
  grepFile("backend/src/routes/importRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 30);
  grepFile("backend/src/routes/leaveRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/routes/noticeRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/routes/calendarRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/routes/galleryRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/routes/studentRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/routes/availabilityRoutes.js", /role|faculty|accounts|admin|student|requireRole/i, 20);
  grepFile("backend/src/controllers/authController.js", /role|security|accounts|faculty|DEFAULT/i, 25);

  grepFile("frontend/src/pages/Library.jsx", /role|admin|faculty|accounts|librarian|canManage|isStaff|isAdmin|manage/i, 35);
  grepFile("frontend/src/pages/admin/AdminUsers.jsx", /role|accounts|faculty|staff|ROLE_|librarian/i, 40);
  grepFile("frontend/src/components/admin/AddStaffModal.jsx", /role|accounts|faculty|admin|ROLE|librarian|department|designation/i, 40);
  grepFile("frontend/src/components/admin/ImportStaffModal.jsx", /role|accounts|faculty|admin|librarian/i, 30);
  grepFile("frontend/src/pages/admin/AdminSecuritySettings.jsx", /role|accounts|faculty|admin|label|librarian/i, 35);

  log("\n=== 3. DB Schema & Role Security Rows (Read-Only) ===");
  const models = require(path.join(backend, "src", "models"));
  const sequelize = models.sequelize;
  try {
    await sequelize.authenticate();
    log("Dialect: " + sequelize.getDialect());
    log("Loaded models: " + Object.keys(models).filter(function (k) { return k !== "sequelize" && k !== "Sequelize"; }).sort().join(", "));

    if (sequelize.getDialect() === "sqlite") {
      const [tbls] = await sequelize.query("SELECT name, sql FROM sqlite_master WHERE type='table' ORDER BY name;");
      for (let t = 0; t < tbls.length; t++) {
        const name = tbls[t].name;
        const sql = String(tbls[t].sql || "");
        if (/user|security|role/i.test(name) || /CHECK.*role/i.test(sql)) {
          log("TABLE " + name + ": " + sql.replace(/\s+/g, " "));
        }
      }
    }

    const secModelKey = Object.keys(models).find(function (k) { return /security/i.test(k); });
    if (secModelKey && models[secModelKey]) {
      const rows = await models[secModelKey].findAll({ raw: true });
      log(secModelKey + " rows (" + rows.length + "):");
      rows.forEach(function (r) {
        log("  " + JSON.stringify({
          id: r.id,
          role: r.role,
          maxFailedAttempts: r.maxFailedAttempts,
          lockoutMinutes: r.lockoutMinutes,
          sessionTimeoutMinutes: r.sessionTimeoutMinutes,
          singleSessionOnly: r.singleSessionOnly,
        }));
      });
    }
  } finally {
    await sequelize.close().catch(function () {});
  }

  const outPath = path.join(process.env.USERPROFILE || root, "Desktop", "asm_library_role_inspect.txt");
  fs.writeFileSync(outPath, out.join("\n"), "utf8");
  console.log("\nSaved to: " + outPath + " (NO .env or secrets included)");
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});