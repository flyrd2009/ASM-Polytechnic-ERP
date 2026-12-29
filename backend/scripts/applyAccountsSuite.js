const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_FIN_BAK_DIR;

function readLf(fp) {
  return fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

const modified = [];
function saveChecked(fp, next, isCjs, label) {
  if (isCjs) new vm.Script(next, { filename: fp });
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
for (const rel of ["backend/src/models/FinanceOps.js", "backend/src/routes/financeRoutes.js"]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated FinanceOps.js & financeRoutes.js");

// A. backend/src/models/ApprovalRequest.js — add expense_approval type
patchFile("backend/src/models/ApprovalRequest.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"expense_approval"')) {
    next = next.replace('"marks_unlock",', '"marks_unlock",\n  "expense_approval",');
    notes.push("added expense_approval");
  }
  return { next, notes };
});

// B. backend/src/models/index.js — register 4 FinanceOps models
patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("FinanceOps")) {
    const reqLine = 'const { ExpenseRecord, SalaryRecord, FeeAdjustment, BankReconciliation, EXPENSE_CATEGORIES, ADJUSTMENT_TYPES } = require("./FinanceOps");';
    next = next.replace(
      'const { FeeRecord } = require("./FeeRecord");',
      'const { FeeRecord } = require("./FeeRecord");\n' + reqLine
    );
    if (!next.includes("FinanceOps")) {
      next = next.replace(
        'const FeeRecord = require("./FeeRecord");',
        'const FeeRecord = require("./FeeRecord");\n' + reqLine
      );
    }
    next = next.replace(
      /module\.exports\s*=\s*\{/,
      "module.exports = {\n  ExpenseRecord,\n  SalaryRecord,\n  FeeAdjustment,\n  BankReconciliation,\n  EXPENSE_CATEGORIES,\n  ADJUSTMENT_TYPES,"
    );
    notes.push("registered FinanceOps models");
  }
  return { next, notes };
});

// C. backend/src/routes/approvalRoutes.js — auto-apply expense & fee adjustment decisions
patchFile("backend/src/routes/approvalRoutes.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("applyFinanceApprovalSideEffect")) {
    next = next.replace(
      'require("../models");',
      'require("../models");\nconst { ExpenseRecord, FeeAdjustment, FeeRecord: FinFeeRecord } = require("../models");'
    );
    const finHelper = [
      "",
      "async function applyFinanceApprovalSideEffect(item, status, req) {",
      "  try {",
      '    if (item.type === "expense_approval" && ExpenseRecord) {',
      "      const exp = (item.resourceId ? await ExpenseRecord.findByPk(item.resourceId) : null) ||",
      "        (await ExpenseRecord.findOne({ where: { approvalRequestId: item.id } }));",
      '      if (exp && exp.status === "pending_approval") {',
      "        await exp.update({",
      "          status,",
      "          approvedById: req?.user?.sub || null,",
      '          approvedByLoginId: req?.user?.loginId || "admin",',
      "          decisionRemark: item.decisionRemark || null,",
      "          approvedAt: new Date(),",
      "        });",
      "      }",
      '    } else if (["transaction_reversal", "fee_refund", "fee_concession", "scholarship"].includes(item.type) && FeeAdjustment) {',
      "      const typeMap = {",
      '        transaction_reversal: "reversal",',
      '        fee_refund: "refund",',
      '        fee_concession: "concession",',
      '        scholarship: "scholarship",',
      "      };",
      "      let adj = (item.resourceId && item.resource === 'FeeAdjustment' ? await FeeAdjustment.findByPk(item.resourceId) : null) ||",
      "        (await FeeAdjustment.findOne({ where: { approvalRequestId: item.id } }));",
      "      if (adj) {",
      "        await adj.update({",
      "          status,",
      "          approvedById: req?.user?.sub || null,",
      '          approvedByLoginId: req?.user?.loginId || "admin",',
      "          decisionRemark: item.decisionRemark || null,",
      "          decidedAt: new Date(),",
      "        });",
      '      } else if (status === "approved" && item.resource === "FeeRecord" && item.resourceId && FinFeeRecord) {',
      "        const fee = await FinFeeRecord.findByPk(item.resourceId);",
      "        if (fee) {",
      '          const ref = "ADJ-" + new Date().getFullYear() + "-" + require("crypto").randomBytes(3).toString("hex").toUpperCase();',
      "          await FeeAdjustment.create({",
      "            adjustmentRef: ref,",
      "            adjustmentType: typeMap[item.type],",
      "            feeId: fee.id,",
      "            studentId: fee.studentId,",
      "            originalTransactionId: fee.transactionId || null,",
      "            amount: Number(fee.amount || 0),",
      '            entryDirection: "debit_adjustment",',
      "            reason: item.reason,",
      '            status: "approved",',
      "            approvalRequestId: item.id,",
      "            requestedById: item.requesterId,",
      "            requestedByLoginId: item.requesterLoginId || null,",
      "            approvedById: req?.user?.sub || null,",
      '            approvedByLoginId: req?.user?.loginId || "admin",',
      "            decisionRemark: item.decisionRemark || null,",
      "            decidedAt: new Date(),",
      "          });",
      "        }",
      "      }",
      "    }",
      "  } catch (e) {",
      '    console.error("Finance approval side-effect error:", e.message || e);',
      "  }",
      "}",
      "",
    ].join("\n");
    next = next.replace("router.use(requireAuth);", finHelper + "router.use(requireAuth);");
    next = next.replace(
      '  await logAudit(req, {\n    action: "approval." + status,',
      '  await applyFinanceApprovalSideEffect(item, status, req);\n\n  await logAudit(req, {\n    action: "approval." + status,'
    );
    notes.push("wired expense & fee adjustment approval hooks");
  }
  return { next, notes };
});

// D. backend/src/middleware/rbac.js
patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  const rules = {
    admin: '    expenses: ["read", "write", "approve"],\n    salary: ["read", "write", "approve"],\n    reconciliation: ["read", "write", "approve"],',
    accounts: '    expenses: ["read", "write"], // Approval by Admin / Manager (no self-approve)\n    salary: ["read", "write"],\n    reconciliation: ["read", "write"], // Verify requires Manager / Admin',
    faculty: '    expenses: [],\n    salary: ["read"], // Own approved/paid slips only\n    reconciliation: [],',
    library: "    expenses: [],\n    salary: [],\n    reconciliation: [],",
    parent: "    expenses: [],\n    salary: [],\n    reconciliation: [],",
    student: "    expenses: [],\n    salary: [],\n    reconciliation: [],",
  };
  for (const [r, block] of Object.entries(rules)) {
    const re = new RegExp("(  " + r + ": \\{[\\s\\S]*?)(  \\},)");
    const m = next.match(re);
    if (m && !m[1].includes("reconciliation:")) {
      const updated = m[1].replace(/(    fees:[^\n]*\n)/, "$1" + block + "\n");
      if (updated !== m[1]) {
        next = next.replace(m[0], updated + m[2]);
        notes.push(r);
      }
    }
  }
  return { next, notes };
});

// E. backend/src/utils/realtime.js
patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"ExpenseRecord"')) {
    next = next.replace(
      '  "FeeRecord",',
      '  "FeeRecord",\n  "ExpenseRecord",\n  "SalaryRecord",\n  "FeeAdjustment",\n  "BankReconciliation",'
    );
    const addTopics = [
      '  expenserecord: new Set(["admin", "accounts"]),',
      '  salaryrecord: new Set(["admin", "accounts", "faculty"]),',
      '  feeadjustment: new Set(["admin", "accounts", "student", "parent"]),',
      '  bankreconciliation: new Set(["admin", "accounts"]),',
    ].join("\n");
    next = next.replace(/(\n\};\s*\n\s*function broadcastUpdate)/, "\n" + addTopics + "$1");
    notes.push("added FinanceOps realtime topics");
  }
  return { next, notes };
});

// F. backend/src/server.js
patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("financeRoutes")) {
    next = next.replace(
      'const feeRoutes = require("./routes/feeRoutes");',
      'const feeRoutes = require("./routes/feeRoutes");\nconst financeRoutes = require("./routes/financeRoutes");'
    );
    next = next.replace(
      'app.use("/api", (req, res) => res.status(404)',
      'app.use("/api/finance", financeRoutes);\n\napp.use("/api", (req, res) => res.status(404)'
    );
    notes.push("mounted /api/finance");
  }
  return { next, notes };
});

// G. frontend/src/pages/admin/AdminApprovals.jsx — label for expense_approval
patchFile("frontend/src/pages/admin/AdminApprovals.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("expense_approval:")) {
    next = next.replace(
      '  marks_unlock: "Marks Unlock",',
      '  marks_unlock: "Marks Unlock",\n  expense_approval: "Expense Approval",'
    );
    notes.push("added expense_approval label");
  }
  return { next, notes };
});

// H. frontend/src/App.jsx — add /finance route
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="finance"')) {
    next = next.replace(
      'const Fees = lazy(() => import("./pages/Fees"));',
      'const Fees = lazy(() => import("./pages/Fees"));\nconst FinanceSuite = lazy(() => import("./pages/FinanceSuite"));'
    );
    const feeRe = /(<Route\s+path="fees"[\s\S]*?<Fees \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const finRoute = [
      "",
      '                    <Route',
      '                      path="finance"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "accounts", "faculty"]}>',
      '                          <FinanceSuite />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (feeRe.test(next)) {
      next = next.replace(feeRe, "$1\n" + finRoute);
      notes.push("added /finance route");
    } else {
      throw new Error("Could not find /fees route anchor in App.jsx");
    }
  }
  return { next, notes };
});

// I. frontend/src/components/ASMSidebar.jsx (confirmed icon: "wallet")
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/finance"')) return { next: src, notes: ["already has /finance"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const inserted = new Set();
  const added = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if ((activeRole === "admin" || activeRole === "accounts") && !inserted.has(activeRole) && ln.includes('to: "/fees"')) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/finance", label: "Finance Suite", icon: "wallet" },');
      inserted.add(activeRole);
      added.push(activeRole);
    }
    if (activeRole === "faculty" && !inserted.has("faculty") && ln.includes('to: "/leaves"')) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/finance", label: "My Salary", icon: "wallet" },');
      inserted.add("faculty");
      added.push("faculty");
    }
  }
  if (added.length > 0) notes.push("links added for: " + added.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite Additive Finance Tables Sync ===");
  const { sequelize, ExpenseRecord, SalaryRecord, FeeAdjustment, BankReconciliation } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await ExpenseRecord.sync();
    await SalaryRecord.sync();
    await FeeAdjustment.sync();
    await BankReconciliation.sync();
    console.log("[PASS] expense_records, salary_records, fee_adjustments & bank_reconciliations ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Accounts Expanded Financial Suite installed & built cleanly!");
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