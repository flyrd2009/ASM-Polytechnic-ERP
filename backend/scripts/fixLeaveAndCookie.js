const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");

function readUtf8(p) {
  return fs.readFileSync(p, "utf8");
}

function safeWrite(p, nextContent, label) {
  new vm.Script(nextContent, { filename: p });
  const bak = `${p}.pre-fix.bak`;
  if (!fs.existsSync(bak)) fs.copyFileSync(p, bak);
  fs.writeFileSync(p, nextContent, "utf8");
  console.log(`[FIXED] ${label} (backup: ${path.basename(bak)})`);
}

function printLines(filePath, start, end, title) {
  console.log(`\n=== ${title} ===`);
  if (!fs.existsSync(filePath)) {
    console.log(`[MISSING] ${filePath}`);
    return;
  }
  const lines = readUtf8(filePath).split(/\r?\n/);
  const s = Math.max(1, start);
  const e = Math.min(lines.length, end);
  for (let i = s; i <= e; i++) {
    console.log(`${String(i).padStart(4, " ")}: ${lines[i - 1]}`);
  }
}

function findMatchingBrace(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function hasTopLevelAs(objBody) {
  let depth = 0;
  let token = "";
  for (let i = 0; i < objBody.length; i++) {
    const ch = objBody[i];
    if (ch === "{" || ch === "[" || ch === "(") depth++;
    else if (ch === "}" || ch === "]" || ch === ")") depth--;
    if (depth === 0) {
      if (/[a-zA-Z0-9_$]/.test(ch)) {
        token += ch;
      } else {
        if (token === "as") {
          const rest = objBody.slice(i);
          if (/^\s*:/.test(rest)) return true;
        }
        token = "";
      }
    }
  }
  return false;
}

(async () => {
  // 1. Inspect real Sequelize associations on LeaveApplication
  const models = require(path.join(backend, "src", "models"));
  const LeaveApplication = models.LeaveApplication;
  const User = models.User;
  const sequelize = models.sequelize;

  console.log("=== 1. LeaveApplication Associations ===");
  const userAssocs = [];
  if (LeaveApplication && LeaveApplication.associations) {
    for (const [key, assoc] of Object.entries(LeaveApplication.associations)) {
      const targetName = assoc.target ? assoc.target.name : "unknown";
      console.log(`  as="${assoc.as}" | type=${assoc.associationType} | target=${targetName} | fk=${assoc.foreignKey}`);
      if (assoc.target === User || targetName === "User") {
        userAssocs.push({ as: assoc.as, fk: assoc.foreignKey, type: assoc.associationType });
      }
    }
  } else {
    console.log("  LeaveApplication model or associations not found in src/models.");
  }

  // Pick unambiguous primary applicant User association
  let primaryAlias = null;
  if (userAssocs.length === 1) {
    primaryAlias = userAssocs[0].as;
  } else if (userAssocs.length > 1) {
    const nonReviewer = userAssocs.filter(
      (a) => !/review|approv|reject|decide|handl|action/i.test(`${a.as} ${a.fk}`)
    );
    if (nonReviewer.length === 1) {
      primaryAlias = nonReviewer[0].as;
    } else {
      const exactApplicant = userAssocs.filter((a) =>
        /^(user|applicant|requester|requestedBy|student)$/i.test(a.as) ||
        /^(userId|applicantId|requesterId)$/i.test(a.fk)
      );
      if (exactApplicant.length === 1) primaryAlias = exactApplicant[0].as;
    }
  }

  // 2. Patch leaveRoutes.js safely
  const leaveRoutePath = path.join(backend, "src", "routes", "leaveRoutes.js");
  if (fs.existsSync(leaveRoutePath)) {
    const orig = readUtf8(leaveRoutePath);
    let next = orig;
    let patchedCount = 0;

    if (primaryAlias) {
      // Case A: { model: User, ... } missing top-level as:
      const re = /\{\s*model\s*:\s*User\b/g;
      const replacements = [];
      let m;
      while ((m = re.exec(next)) !== null) {
        const openIdx = m.index;
        const closeIdx = findMatchingBrace(next, openIdx);
        if (closeIdx === -1) continue;
        const inner = next.slice(openIdx + 1, closeIdx);
        if (!hasTopLevelAs(inner)) {
          replacements.push({
            start: openIdx,
            end: openIdx + m[0].length,
            text: `${m[0]}, as: "${primaryAlias}"`,
          });
        }
      }
      for (let i = replacements.length - 1; i >= 0; i--) {
        const r = replacements[i];
        next = next.slice(0, r.start) + r.text + next.slice(r.end);
        patchedCount++;
      }

      // Case B: include: [User]
      const bareArr = /include\s*:\s*\[\s*User\s*\]/g;
      if (bareArr.test(next)) {
        next = next.replace(bareArr, `include: [{ model: User, as: "${primaryAlias}" }]`);
        patchedCount++;
      }

      // Case C: include: User
      const bareSingle = /include\s*:\s*User\b/g;
      if (bareSingle.test(next)) {
        next = next.replace(bareSingle, `include: [{ model: User, as: "${primaryAlias}" }]`);
        patchedCount++;
      }
    }

    if (patchedCount > 0 && next !== orig) {
      safeWrite(leaveRoutePath, next, `leaveRoutes.js (added as: "${primaryAlias}", ${patchedCount} place(s))`);
    } else if (!primaryAlias) {
      console.log("[SKIP] Multiple/ambiguous User aliases found — paste output below for exact manual fix.");
    } else {
      console.log("[SKIP] leaveRoutes.js already has 'as:' or uses a different include shape.");
    }
  }

  // 3. Patch res.clearCookie deprecation warning in authController.js
  const authPath = path.join(backend, "src", "controllers", "authController.js");
  if (fs.existsSync(authPath)) {
    const orig = readUtf8(authPath);
    const reClear = /res\.clearCookie\(\s*REFRESH_COOKIE\s*,\s*REFRESH_COOKIE_OPTS\s*\)/g;
    if (reClear.test(orig)) {
      const next = orig.replace(
        reClear,
        'res.clearCookie(REFRESH_COOKIE, Object.fromEntries(Object.entries(REFRESH_COOKIE_OPTS).filter(([k]) => k !== "maxAge")))'
      );
      safeWrite(authPath, next, "authController.js (omitted maxAge from res.clearCookie)");
    } else {
      console.log("[SKIP] authController.js clearCookie line did not match REFRESH_COOKIE_OPTS pattern.");
      printLines(authPath, 402, 418, "authController.js lines 402-418");
    }
  }

  // 4. Print relevant context for verification & /api/fees 403
  printLines(leaveRoutePath, 1, 65, "leaveRoutes.js (lines 1-65)");

  const leavesUiPath = path.join(frontend, "src", "pages", "Leaves.jsx");
  console.log("\n=== Leaves.jsx user/alias references ===");
  if (fs.existsSync(leavesUiPath)) {
    readUtf8(leavesUiPath).split(/\r?\n/).forEach((line, idx) => {
      if (/\.User\b|applicant|requester|reviewer|reviewedBy|approvedBy|requestedBy/i.test(line)) {
        console.log(`${String(idx + 1).padStart(4, " ")}: ${line}`);
      }
    });
  } else {
    console.log("[MISSING] Leaves.jsx");
  }

  const feeRoutePath = path.join(backend, "src", "routes", "feeRoutes.js");
  console.log("\n=== feeRoutes.js (requireRole / router.get lines) ===");
  if (fs.existsSync(feeRoutePath)) {
    readUtf8(feeRoutePath).split(/\r?\n/).forEach((line, idx) => {
      if (/requireRole|router\.(get|post|patch|put|delete|use)/i.test(line)) {
        console.log(`${String(idx + 1).padStart(4, " ")}: ${line}`);
      }
    });
  } else {
    console.log("[MISSING] feeRoutes.js");
  }

  const dashPath = path.join(frontend, "src", "pages", "Dashboard.jsx");
  console.log("\n=== Dashboard.jsx (/fees & /leaves calls) ===");
  if (fs.existsSync(dashPath)) {
    readUtf8(dashPath).split(/\r?\n/).forEach((line, idx) => {
      if (/\/fees|\/leaves/i.test(line)) {
        console.log(`${String(idx + 1).padStart(4, " ")}: ${line}`);
      }
    });
  }

  if (sequelize && typeof sequelize.close === "function") {
    await sequelize.close().catch(() => {});
  }
})();