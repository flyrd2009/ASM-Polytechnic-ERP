const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");

function readUtf8(p) {
  return fs.readFileSync(p, "utf8");
}

function printLines(filePath, start, end, title) {
  console.log(`\n=== ${title} ===`);
  if (!fs.existsSync(filePath)) {
    console.log(`[MISSING] ${filePath}`);
    return;
  }
  const lines = readUtf8(filePath).split(/\r?\n/);
  for (let i = Math.max(1, start); i <= Math.min(lines.length, end); i++) {
    console.log(`${String(i).padStart(4, " ")}: ${lines[i - 1]}`);
  }
}

function backupAndWrite(filePath, content, isJs, label) {
  if (isJs) new vm.Script(content, { filename: filePath });
  const bak = `${filePath}.pre-fix2.bak`;
  if (!fs.existsSync(bak)) fs.copyFileSync(filePath, bak);
  fs.writeFileSync(filePath, content, "utf8");
  console.log(`[FIXED] ${label} (backup: ${path.basename(bak)})`);
}

function testMw(mw, role) {
  let calledNext = false;
  let statusCode = null;
  const req = { user: { role } };
  const res = {
    status(c) { statusCode = c; return this; },
    json() { return this; },
  };
  try {
    mw(req, res, () => { calledNext = true; });
  } catch (e) {
    return `ERROR:${e.message}`;
  }
  return calledNext ? "ALLOW" : `DENY:${statusCode}`;
}

// 1. Update Leaves.jsx: l.User?. -> l.user?.
const leavesUiPath = path.join(frontend, "src", "pages", "Leaves.jsx");
if (fs.existsSync(leavesUiPath)) {
  const orig = readUtf8(leavesUiPath);
  const matches = orig.match(/\bl\.User\?\./g) || [];
  if (matches.length > 0) {
    const next = orig.replace(/\bl\.User\?\./g, "l.user?.");
    backupAndWrite(leavesUiPath, next, false, `Leaves.jsx (l.User?. -> l.user?. in ${matches.length} place(s))`);
  } else {
    console.log("[SKIP] Leaves.jsx already updated (no l.User?. found).");
  }
}

// 2. Inspect & live-test rbac.js
const rbacPath = path.join(backend, "src", "middleware", "rbac.js");
printLines(rbacPath, 1, 60, "backend/src/middleware/rbac.js");

let shouldFixFeeArray = false;
if (fs.existsSync(rbacPath)) {
  const { requireRole } = require(rbacPath);
  if (typeof requireRole === "function") {
    const arrAdmin = testMw(requireRole(["admin", "accounts"]), "admin");
    const arrAcc = testMw(requireRole(["admin", "accounts"]), "accounts");
    const arrFac = testMw(requireRole(["admin", "accounts"]), "faculty");
    const sprAdmin = testMw(requireRole("admin", "accounts"), "admin");
    const sprAcc = testMw(requireRole("admin", "accounts"), "accounts");
    const sprFac = testMw(requireRole("admin", "accounts"), "faculty");

    console.log("\n=== rbac.js Live Test ===");
    console.log(`  Array  requireRole(["admin", "accounts"]): admin=${arrAdmin}, accounts=${arrAcc}, faculty=${arrFac}`);
    console.log(`  Spread requireRole("admin", "accounts"):   admin=${sprAdmin}, accounts=${sprAcc}, faculty=${sprFac}`);

    if ((arrAdmin !== "ALLOW" || arrAcc !== "ALLOW") && sprAdmin === "ALLOW" && sprAcc === "ALLOW") {
      shouldFixFeeArray = true;
    }
  }
}

// 3. Patch feeRoutes.js ONLY if test proved array syntax broke admin/accounts
const feeRoutePath = path.join(backend, "src", "routes", "feeRoutes.js");
if (shouldFixFeeArray && fs.existsSync(feeRoutePath)) {
  const orig = readUtf8(feeRoutePath);
  const reArr = /requireRole\(\s*\[([^\]]+)\]\s*\)/g;
  const count = (orig.match(reArr) || []).length;
  if (count > 0) {
    const next = orig.replace(reArr, (_, inner) => `requireRole(${inner.trim()})`);
    backupAndWrite(feeRoutePath, next, true, `feeRoutes.js (unwrapped array in ${count} requireRole call(s))`);
  }
} else if (!shouldFixFeeArray) {
  console.log("[INFO] feeRoutes.js not modified (array syntax was allowed or rbac differed).");
}

// 4. Scan ALL route files for any other requireRole([...]) calls
console.log("\n=== Other Route Files Using requireRole([...]) ===");
const routesDir = path.join(backend, "src", "routes");
let foundOtherArr = false;
for (const file of fs.readdirSync(routesDir).filter((f) => f.endsWith(".js"))) {
  const fp = path.join(routesDir, file);
  readUtf8(fp).split(/\r?\n/).forEach((line, idx) => {
    if (/requireRole\s*\(\s*\[/.test(line)) {
      foundOtherArr = true;
      console.log(`  ${file}:${idx + 1}: ${line.trim()}`);
    }
  });
}
if (!foundOtherArr) console.log("  None found.");

// 5. Quick read-only check on Dashboard.jsx, Fees.jsx, AdminUsers.jsx, and remaining leaveRoutes.js
printLines(path.join(frontend, "src", "pages", "Dashboard.jsx"), 20, 50, "Dashboard.jsx (lines 20-50)");

const feesUiPath = path.join(frontend, "src", "pages", "Fees.jsx");
console.log("\n=== Fees.jsx (/fees API calls) ===");
if (fs.existsSync(feesUiPath)) {
  readUtf8(feesUiPath).split(/\r?\n/).forEach((line, idx) => {
    if (/\/fees/.test(line)) console.log(`${String(idx + 1).padStart(4, " ")}: ${line}`);
  });
}

printLines(path.join(frontend, "src", "pages", "admin", "AdminUsers.jsx"), 1, 10, "AdminUsers.jsx (lines 1-10)");
printLines(path.join(backend, "src", "routes", "leaveRoutes.js"), 60, 120, "leaveRoutes.js (lines 60-120)");