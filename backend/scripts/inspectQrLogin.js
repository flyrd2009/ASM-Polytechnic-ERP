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

function listDirNames(rel) {
  const d = path.join(root, rel);
  if (!fs.existsSync(d)) return "[MISSING]";
  return fs.readdirSync(d).sort().join(", ");
}

function showFile(rel, start, end) {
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
  if (lines.length > e) {
    log("... (" + (lines.length - e) + " more lines)");
  }
}

const skipDirs = new Set(["node_modules", "dist", ".git", "_backups", "backups", "uploads", "logs"]);
const codeExts = new Set([".js", ".jsx", ".ts", ".tsx", ".html"]);

log("=== 1. QR / Scan References Across backend/src & frontend/src ===");
const filesToScan = []
  .concat(listFiles(path.join(backend, "src"), codeExts, skipDirs, []))
  .concat(listFiles(path.join(frontend, "src"), codeExts, skipDirs, []))
  .concat(fs.existsSync(path.join(frontend, "index.html")) ? [path.join(frontend, "index.html")] : []);

let hitCount = 0;
for (let f = 0; f < filesToScan.length; f++) {
  const fp = filesToScan[f];
  const lines = readClean(fp).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.length > 300) continue;
    if (/qr|scan/i.test(ln)) {
      log(path.relative(root, fp) + ":" + (i + 1) + ": " + ln.trim());
      hitCount += 1;
    }
  }
}
if (hitCount === 0) {
  log("No QR or scan references found in backend/src or frontend/src.");
} else {
  log("Total matching lines: " + hitCount);
}

log("\n=== 2. Directories ===");
log("backend/src/controllers: " + listDirNames("backend/src/controllers"));
log("backend/src/utils: " + listDirNames("backend/src/utils"));
log("frontend/src/pages: " + listDirNames("frontend/src/pages"));
log("frontend/src/components: " + listDirNames("frontend/src/components"));

log("\n=== 3. QR-related Packages Check ===");
["backend/package.json", "frontend/package.json"].forEach(function (rel) {
  const fp = path.join(root, rel);
  if (!fs.existsSync(fp)) {
    log(rel + ": [MISSING]");
    return;
  }
  const pkg = JSON.parse(readClean(fp));
  const deps = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {});
  const qrDeps = Object.keys(deps).filter(function (k) {
    return /qr|scan|zxing|bar/i.test(k);
  });
  log(rel + " QR/scan deps: " + (qrDeps.length ? qrDeps.map(function (k) { return k + "@" + deps[k]; }).join(", ") : "NONE"));
});

showFile("frontend/src/pages/Login.jsx", 1, 200);
showFile("frontend/src/App.jsx", 1, 140);
showFile("backend/src/models/Session.js", 1, 80);
showFile("backend/src/utils/token.js", 1, 80);

log("\n=== 4. authController.js function & export lines ===");
const acPath = path.join(backend, "src", "controllers", "authController.js");
if (fs.existsSync(acPath)) {
  const acLines = readClean(acPath).split(/\r?\n/);
  for (let i = 0; i < acLines.length; i++) {
    if (/async function |module\.exports|REFRESH_COOKIE|signAccessToken|signRefreshToken|issueSession|createSession|qr/i.test(acLines[i])) {
      log(String(i + 1).padStart(4, " ") + ": " + acLines[i]);
    }
  }
  showFile("backend/src/controllers/authController.js", 290, 340);
} else {
  log("[MISSING] authController.js");
}

const outPath = path.join(process.env.USERPROFILE || root, "Desktop", "asm_qr_inspect.txt");
fs.writeFileSync(outPath, out.join("\n"), "utf8");
console.log("\nSaved to: " + outPath + " (NO .env or secrets included)");