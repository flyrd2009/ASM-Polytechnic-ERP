const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");

function exists(p) {
  return fs.existsSync(p);
}

function readUtf8(p) {
  return fs.readFileSync(p, "utf8");
}

function showSection(title, body) {
  console.log(`\n=== ${title} ===`);
  console.log(body);
}

// 1. Check & auto-fix missing Link import in AdminUsers.jsx
const auPath = path.join(frontend, "src", "pages", "admin", "AdminUsers.jsx");
if (exists(auPath)) {
  const au = readUtf8(auPath);
  const usesLink = /<Link[\s>]/.test(au);
  const importsLink = /import\s*\{[^}]*\bLink\b[^}]*\}\s*from\s*["']react-router-dom["']/.test(au);
  if (usesLink && !importsLink) {
    const bak = `${auPath}.pre-linkfix.bak`;
    if (!exists(bak)) fs.copyFileSync(auPath, bak);
    const rrRe = /import\s*\{([^}]*)\}\s*from\s*(["'])react-router-dom\2/;
    let next = au;
    if (rrRe.test(au)) {
      next = au.replace(rrRe, (_, inside, q) => {
        const clean = inside.trim().replace(/,\s*$/, "");
        return `import { Link, ${clean} } from ${q}react-router-dom${q}`;
      });
    } else {
      next = `import { Link } from "react-router-dom";\r\n${au}`;
    }
    fs.writeFileSync(auPath, next, "utf8");
    console.log(`[FIXED] Added missing Link import in AdminUsers.jsx (backup: ${path.basename(bak)})`);
  } else {
    console.log(`[OK] AdminUsers.jsx Link check -> usesLink=${usesLink}, importsLink=${importsLink}`);
  }
}

// 2. Check Phase 1 files status
const p1Files = [
  "frontend/src/components/ErrorBoundary.jsx",
  "backend/src/utils/logger.js",
  "backend/scripts/smokeTest.js",
  ".gitignore",
];
showSection(
  "Phase 1 Status",
  p1Files.map((rel) => `  ${exists(path.join(root, rel)) ? "[OK]" : "[MISSING]"} ${rel}`).join("\n")
);

// 3. List backend models & routes
const listDir = (rel) => {
  const d = path.join(root, rel);
  return exists(d) ? fs.readdirSync(d).sort().join(", ") : "[MISSING]";
};
showSection("backend/src/models", listDir("backend/src/models"));
showSection("backend/src/routes", listDir("backend/src/routes"));

// 4. Inspect backend/package.json dependencies
const pkgPath = path.join(backend, "package.json");
if (exists(pkgPath)) {
  const pkg = JSON.parse(readUtf8(pkgPath));
  showSection("backend/package.json deps", JSON.stringify({ scripts: pkg.scripts, dependencies: pkg.dependencies }, null, 2));
}

// 5. Inspect key files for Fee/Student/Staff/CSRF/Migrations (NO .env or secrets)
const filesToInspect = [
  "backend/src/controllers/feeController.js",
  "frontend/src/pages/Fees.jsx",
  "backend/src/models/index.js",
  "backend/src/models/Student.js",
  "backend/src/models/User.js",
  "backend/src/middleware/csrf.js",
  "backend/src/config/db.js",
  "backend/src/utils/realtime.js",
  "frontend/src/constants/branches.js",
  "frontend/src/hooks/useRealtimeSync.js",
];

for (const rel of filesToInspect) {
  const fp = path.join(root, rel);
  if (exists(fp)) {
    const content = readUtf8(fp);
    const lines = content.split(/\r?\n/);
    const numbered = lines.slice(0, 140).map((l, i) => `${String(i + 1).padStart(3, " ")}: ${l}`).join("\n");
    const extra = lines.length > 140 ? `\n... (${lines.length - 140} more lines truncated)` : "";
    showSection(`${rel} (${lines.length} lines)`, numbered + extra);
  } else {
    showSection(rel, "[MISSING]");
  }
}

// 6. Inspect server.js middleware & route mounting order
const srvPath = path.join(backend, "src", "server.js");
if (exists(srvPath)) {
  const lines = readUtf8(srvPath).split(/\r?\n/);
  const numbered = lines.map((l, i) => `${String(i + 1).padStart(3, " ")}: ${l}`).join("\n");
  showSection(`backend/src/server.js (${lines.length} lines)`, numbered);
}