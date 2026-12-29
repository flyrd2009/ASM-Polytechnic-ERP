const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const fe = path.join(root, "frontend");
const srcDir = path.join(fe, "src");
const bakDir = process.env.ASM_LOGIN_BAK_DIR;

function readUtf8(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "");
}

const modified = [];
function backupAndSave(fp, next, label) {
  const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
  const bakPath = path.join(bakDir, rel);
  if (!fs.existsSync(bakPath)) fs.copyFileSync(fp, bakPath);
  fs.writeFileSync(fp, next, "utf8");
  modified.push({ fp, bakPath });
  console.log("[OK] " + label);
}

// Helper: append class token cleanly to a JSX className="..." or className={`...`} attribute
function addClassToTag(src, tagStartIdx, classToken) {
  const tagEndIdx = src.indexOf(">", tagStartIdx);
  if (tagEndIdx === -1) return null;
  const openTag = src.slice(tagStartIdx, tagEndIdx + 1);
  if (openTag.includes(classToken)) return { src, status: "already" };

  let updatedTag = null;
  if (/className\s*=\s*"([^"]*)"/.test(openTag)) {
    updatedTag = openTag.replace(/className\s*=\s*"([^"]*)"/, (_, val) => {
      return 'className="' + classToken + (val.trim() ? " " + val.trim() : "") + '"';
    });
  } else if (/className\s*=\s*'([^']*)'/.test(openTag)) {
    updatedTag = openTag.replace(/className\s*=\s*'([^']*)'/, (_, val) => {
      return "className='" + classToken + (val.trim() ? " " + val.trim() : "") + "'";
    });
  } else if (/className\s*=\s*\{\s*`([^`]*)`\s*\}/.test(openTag)) {
    updatedTag = openTag.replace(/className\s*=\s*\{\s*`([^`]*)`\s*\}/, (_, val) => {
      return "className={`" + classToken + (val.trim() ? " " + val.trim() : "") + "`}";
    });
  } else if (openTag.includes("className=")) {
    return { src, status: "dynamic-skip" };
  } else {
    updatedTag = openTag.replace(/^<div\b/, '<div className="' + classToken + '"');
  }

  if (!updatedTag || updatedTag === openTag) return null;
  return {
    src: src.slice(0, tagStartIdx) + updatedTag + src.slice(tagEndIdx + 1),
    status: "patched",
  };
}

// A. Wire login-glass.css in App.jsx
const appPath = path.join(srcDir, "App.jsx");
if (fs.existsSync(appPath)) {
  const orig = readUtf8(appPath);
  if (!orig.includes("styles/login-glass.css")) {
    let next = orig;
    if (/import\s*["']\.\/styles\/glass-contrast\.css["'];/.test(orig)) {
      next = orig.replace(/(import\s*["']\.\/styles\/glass-contrast\.css["'];)/, (m) => m + '\nimport "./styles/login-glass.css";');
    } else if (/import\s*["']\.\/styles\/glassmorphism\.css["'];/.test(orig)) {
      next = orig.replace(/(import\s*["']\.\/styles\/glassmorphism\.css["'];)/, (m) => m + '\nimport "./styles/login-glass.css";');
    } else {
      next = 'import "./styles/login-glass.css";\n' + orig;
    }
    backupAndSave(appPath, next, "frontend/src/App.jsx (imported login-glass.css)");
  } else {
    console.log("[SKIP] App.jsx already imports login-glass.css.");
  }
}

// B. Safely attach asm-login-shell & asm-login-card to AuthLayout.jsx (zero text/detail changes!)
const alPath = path.join(srcDir, "components", "AuthLayout.jsx");
const inspectLines = [];
if (fs.existsSync(alPath)) {
  let al = readUtf8(alPath);
  const alOrig = al;
  let shellStatus = "missing";
  let cardStatus = "missing";

  // Find root <div inside export default function AuthLayout's return (
  const exportIdx = al.search(/export\s+default\s+function\s+AuthLayout\b/);
  const searchStart = exportIdx !== -1 ? exportIdx : 0;
  const retIdx = al.indexOf("return (", searchStart);
  if (retIdx !== -1) {
    const firstDivIdx = al.indexOf("<div", retIdx);
    if (firstDivIdx !== -1) {
      const res = addClassToTag(al, firstDivIdx, "asm-login-shell");
      if (res) { al = res.src; shellStatus = res.status; }
    }
  }

  // Find enclosing card <div immediately before {children}
  const childIdx = al.indexOf("{children}", retIdx !== -1 ? retIdx : 0);
  if (childIdx !== -1) {
    const before = al.slice(0, childIdx);
    const reDiv = /<div\b[^>]*>/g;
    let m;
    const candidates = [];
    while ((m = reDiv.exec(before)) !== null) {
      if (!m[0].trim().endsWith("/>")) {
        candidates.push({ idx: m.index, tag: m[0] });
      }
    }
    // Prefer the closest enclosing div that looks like the card container (rounded / shadow / max-w / card / bg-)
    let picked = null;
    for (let i = candidates.length - 1; i >= 0; i--) {
      const t = candidates[i].tag;
      if (t.includes("asm-login-shell")) continue;
      if (/rounded|shadow|max-w|card|backdrop|bg-white|p-6|p-8|p-5/i.test(t)) {
        picked = candidates[i];
        break;
      }
    }
    if (picked) {
      const res = addClassToTag(al, picked.idx, "asm-login-card");
      if (res) { al = res.src; cardStatus = res.status; }
    }
  }

  console.log("[INFO] AuthLayout.jsx hook -> shell=" + shellStatus + ", card=" + cardStatus);
  if (al !== alOrig) {
    backupAndSave(alPath, al, "frontend/src/components/AuthLayout.jsx (added design hook classes only)");
  }

  // Save compact read-only inspect summary to Desktop (no secrets)
  inspectLines.push("=== AuthLayout.jsx (container lines) ===");
  readUtf8(alPath).split(/\r?\n/).forEach((l, i) => {
    if (/export default|return \(|<div|className=|logo|footer|\{children\}|max-w-|rounded-|bg-/i.test(l)) {
      inspectLines.push(String(i + 1).padStart(4, " ") + ": " + l);
    }
  });
} else {
  console.log("[WARN] AuthLayout.jsx not found at frontend/src/components/AuthLayout.jsx");
}

// Also record Login.jsx element structure
const loginPath = path.join(srcDir, "pages", "Login.jsx");
if (fs.existsSync(loginPath)) {
  inspectLines.push("\n=== Login.jsx (structure lines) ===");
  readUtf8(loginPath).split(/\r?\n/).forEach((l, i) => {
    if (/className=|<form|<input|<button|<PasswordInput|<Link/i.test(l)) {
      inspectLines.push(String(i + 1).padStart(4, " ") + ": " + l);
    }
  });
}

const outInspect = path.join(process.env.USERPROFILE || root, "Desktop", "asm_login_inspect.txt");
fs.writeFileSync(outInspect, inspectLines.join("\n"), "utf8");
console.log("[OK] Inspect summary saved: " + outInspect);

// C. Build verification with automatic rollback if anything fails
console.log("\n=== Running Frontend Production Build (vite build) ===");
try {
  execSync("npm run build", { cwd: fe, stdio: "inherit" });
  console.log("\n[PASS] Login glassmorphism campus design built cleanly!");
  console.log("Backups saved in: " + bakDir);
} catch {
  console.log("\n[ROLLBACK] vite build failed — restoring modified JSX files from backup...");
  for (const item of modified) {
    if (fs.existsSync(item.bakPath)) {
      fs.copyFileSync(item.bakPath, item.fp);
      console.log("[RESTORED] " + path.relative(root, item.fp));
    }
  }
  process.exit(1);
}