const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const fe = path.join(root, "frontend");
const bakDir = process.env.ASM_BG_BAK_DIR;

const modified = [];
function saveWithBackup(fp, next, label) {
  const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
  const bak = path.join(bakDir, rel);
  if (!fs.existsSync(bak)) fs.copyFileSync(fp, bak);
  fs.writeFileSync(fp, next, "utf8");
  modified.push({ fp, bak });
  console.log("[OK] " + label);
}

// Patch A: AuthLayout.jsx wrapper classes ONLY (lines 76, 84, 96, 98)
const alPath = path.join(fe, "src", "components", "AuthLayout.jsx");
if (fs.existsSync(alPath)) {
  const orig = fs.readFileSync(alPath, "utf8").replace(/^\uFEFF/, "");
  let next = orig;
  const done = [];

  if (!next.includes("asm-login-shell")) {
    const r1 = next.replace(
      "className={'min-h-screen w-full flex items-center justify-center font-sans ' + className}",
      "className={'asm-login-shell min-h-screen w-full flex items-center justify-center font-sans ' + className}"
    );
    if (r1 !== next) { next = r1; done.push("asm-login-shell (root)"); }
  }

  if (!next.includes("asm-login-backdrop-fix")) {
    const r2 = next.replace(
      'className="fixed inset-0 pointer-events-none"',
      'className="asm-login-backdrop-fix fixed inset-0 pointer-events-none"'
    );
    if (r2 !== next) { next = r2; done.push("asm-login-backdrop-fix (overlay)"); }
  }

  if (!next.includes("asm-login-stage")) {
    const r3 = next.replace(
      'className="relative z-10 w-full px-4 py-10 flex items-center justify-center min-h-screen"',
      'className="asm-login-stage relative z-10 w-full px-4 py-10 flex items-center justify-center min-h-screen"'
    );
    if (r3 !== next) { next = r3; done.push("asm-login-stage (padding)"); }
  }

  if (!next.includes("asm-login-card-wrap")) {
    const r4 = next.replace(
      'className="w-full max-w-md mx-auto"',
      'className="asm-login-card-wrap w-full max-w-md mx-auto"'
    );
    if (r4 !== next) { next = r4; done.push("asm-login-card-wrap (wider 560px)"); }
  }

  if (next !== orig) {
    saveWithBackup(alPath, next, "AuthLayout.jsx patched -> " + done.join(", "));
  } else {
    console.log("[SKIP] AuthLayout.jsx already patched.");
  }

  // Verify exact wrapper lines
  console.log("\n=== AuthLayout.jsx wrapper verification (lines 74-110) ===");
  const lines = next.split(/\r?\n/);
  for (let i = 73; i < Math.min(110, lines.length); i++) {
    console.log(String(i + 1).padStart(4, " ") + ": " + lines[i]);
  }
}

// Patch B: Update stale preload in index.html (/college-bg.jpg -> /background-asm.jpg)
const htmlPath = path.join(fe, "index.html");
if (fs.existsSync(htmlPath)) {
  const orig = fs.readFileSync(htmlPath, "utf8").replace(/^\uFEFF/, "");
  const next = orig.replace('href="/college-bg.jpg"', 'href="/background-asm.jpg"');
  if (next !== orig) {
    saveWithBackup(htmlPath, next, "frontend/index.html (updated preload -> /background-asm.jpg)");
  } else {
    console.log("[SKIP] index.html preload already updated.");
  }
}

// Verify frontend build cleanly
console.log("\n=== Running Frontend Build Check (vite build) ===");
try {
  execSync("npm run build", { cwd: fe, stdio: "inherit" });
  console.log("\n[PASS] Campus background + wide frosted glass login build clean!");
  console.log("Backups saved in: " + bakDir);
} catch {
  console.log("\n[ROLLBACK] Build failed — restoring modified files from backup...");
  for (const m of modified) {
    if (fs.existsSync(m.bak)) {
      fs.copyFileSync(m.bak, m.fp);
      console.log("[RESTORED] " + path.relative(root, m.fp));
    }
  }
  process.exit(1);
}