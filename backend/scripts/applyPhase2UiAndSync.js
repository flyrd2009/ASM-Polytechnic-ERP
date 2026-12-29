const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_P2UI_BAK_DIR;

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

// A. App.jsx routes
patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("AdminAuditLogs")) {
    next = next.replace(
      'const AdminSecuritySettings = lazy(() => import("./pages/admin/AdminSecuritySettings"));',
      'const AdminSecuritySettings = lazy(() => import("./pages/admin/AdminSecuritySettings"));\nconst AdminApprovals = lazy(() => import("./pages/admin/AdminApprovals"));\nconst AdminAuditLogs = lazy(() => import("./pages/admin/AdminAuditLogs"));\nconst MyApprovals = lazy(() => import("./pages/MyApprovals"));'
    );
    notes.push("lazy imports");
  }
  if (!next.includes('path="approvals"')) {
    next = next.replace(
      '<Route path="profile" element={<MyProfile />} />',
      '<Route path="profile" element={<MyProfile />} />\n                    <Route path="approvals" element={<MyApprovals />} />'
    );
    notes.push("/approvals route");
  }
  if (!next.includes('path="admin/audit-logs"')) {
    const secAnchor = [
      '                    <Route',
      '                      path="admin/security"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin"]}>',
      '                          <AdminSecuritySettings />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    const extraAdmin = [
      secAnchor,
      '                    <Route',
      '                      path="admin/approvals"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin"]}>',
      '                          <AdminApprovals />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
      '                    <Route',
      '                      path="admin/audit-logs"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin"]}>',
      '                          <AdminAuditLogs />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (next.includes(secAnchor)) {
      next = next.replace(secAnchor, extraAdmin);
      notes.push("/admin/approvals & /admin/audit-logs routes");
    }
  }
  return { next, notes };
});

// B. ASMSidebar.jsx navigation entries (uses confirmed icons: checkSquare, shield)
patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  let addedAdmin = false;
  let addedNonAdminCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const roleMatch = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (roleMatch) activeRole = roleMatch[1];

    if (
      activeRole !== "admin" &&
      activeRole !== "" &&
      ln.includes('to: "/profile"') &&
      !src.includes('to: "/approvals"')
    ) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/approvals", label: "Requests", icon: "checkSquare" },');
      addedNonAdminCount += 1;
    }

    out.push(ln);

    if (
      activeRole === "admin" &&
      ln.includes('to: "/admin/security"') &&
      !src.includes('to: "/admin/audit-logs"')
    ) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/admin/approvals", label: "Approvals Queue", icon: "checkSquare" },');
      out.push(indent + '{ to: "/admin/audit-logs", label: "Audit Logs", icon: "shield" },');
      addedAdmin = true;
    }
  }

  if (addedAdmin) notes.push("admin approvals + audit-logs links");
  if (addedNonAdminCount > 0) notes.push("requests link x" + addedNonAdminCount);
  return { next: out.join("\n"), notes };
});

// C. Fix LeaveApplication model vs leaveRoutes.js field mismatch (startDate/endDate vs fromDate/toDate)
const leaveRoutesClean = [
  'const express = require("express");',
  'const router = express.Router();',
  '',
  'const { LeaveApplication, User, Student, Parent } = require("../models");',
  'const { requireAuth } = require("../middleware/auth");',
  'const { requireRole } = require("../middleware/rbac");',
  'const { broadcastUpdate } = require("../utils/realtime");',
  'const { logAudit, auditMiddleware } = require("../utils/audit");',
  '',
  'router.use(requireAuth);',
  '',
  'function normalizeLeave(row) {',
  '  const p = typeof row?.toJSON === "function" ? row.toJSON() : { ...row };',
  '  const start = p.startDate || p.fromDate || null;',
  '  const end = p.endDate || p.toDate || null;',
  '  const remark = p.adminRemarks ?? p.reviewRemark ?? null;',
  '  return {',
  '    ...p,',
  '    startDate: start,',
  '    endDate: end,',
  '    fromDate: start,',
  '    toDate: end,',
  '    adminRemarks: remark,',
  '    reviewRemark: remark,',
  '  };',
  '}',
  '',
  'function isDateStr(v) {',
  '  return /^\\d{4}-\\d{2}-\\d{2}$/.test(String(v || "").trim());',
  '}',
  '',
  '// GET /api/leaves — Admin sees all requests; Parent sees child requests; others see their own',
  'router.get("/", async (req, res) => {',
  '  const role = String(req.user.role || "").toLowerCase();',
  '  let where = {};',
  '',
  '  if (role === "admin") {',
  '    where = {};',
  '  } else if (role === "parent") {',
  '    const parent = await Parent.findOne({ where: { userId: req.user.sub } });',
  '    const children = parent ? await Student.findAll({ where: { parentId: parent.id } }) : [];',
  '    const childUserIds = children.map((c) => c.userId).filter(Boolean);',
  '    where = childUserIds.length > 0 ? { userId: childUserIds } : { userId: req.user.sub };',
  '  } else {',
  '    where = { userId: req.user.sub };',
  '  }',
  '',
  '  const leaves = await LeaveApplication.findAll({',
  '    where,',
  '    include: [{ model: User, as: "user", attributes: ["id", "fullName", "loginId", "role"], required: false }],',
  '    order: [["createdAt", "DESC"]],',
  '  });',
  '',
  '  return res.status(200).json({ leaves: leaves.map(normalizeLeave) });',
  '});',
  '',
  '// POST /api/leaves — Non-admin roles only (Admin does NOT apply for leave)',
  'router.post("/", async (req, res) => {',
  '  if (String(req.user.role || "").toLowerCase() === "admin") {',
  '    return res.status(403).json({ error: "Admin accounts do not apply for leave." });',
  '  }',
  '',
  '  const rawStart = String(req.body?.fromDate || req.body?.startDate || "").trim();',
  '  const rawEnd = String(req.body?.toDate || req.body?.endDate || "").trim();',
  '  const rawType = String(req.body?.leaveType || "").trim();',
  '  const rawReason = String(req.body?.reason || "").trim();',
  '',
  '  if (!rawStart || !rawEnd || !rawReason) {',
  '    return res.status(400).json({ error: "From date, to date, and reason are required." });',
  '  }',
  '  if (!isDateStr(rawStart) || !isDateStr(rawEnd)) {',
  '    return res.status(400).json({ error: "Dates must use YYYY-MM-DD format." });',
  '  }',
  '  if (rawStart > rawEnd) {',
  '    return res.status(400).json({ error: "End date cannot be earlier than start date." });',
  '  }',
  '',
  '  const attrs = LeaveApplication.rawAttributes || {};',
  '  const payload = { userId: req.user.sub, status: "pending" };',
  '  if (attrs.startDate) payload.startDate = rawStart;',
  '  else payload.fromDate = rawStart;',
  '  if (attrs.endDate) payload.endDate = rawEnd;',
  '  else payload.toDate = rawEnd;',
  '  if (attrs.leaveType) {',
  '    payload.leaveType = rawType || "Casual / Medical Leave";',
  '    payload.reason = rawReason;',
  '  } else {',
  '    payload.reason = rawType && !rawReason.startsWith("[") ? "[" + rawType + "] " + rawReason : rawReason;',
  '  }',
  '',
  '  const leave = await LeaveApplication.create(payload);',
  '  await logAudit(req, { action: "leave.applied", resource: "LeaveApplication", resourceId: leave.id, details: { startDate: rawStart, endDate: rawEnd, leaveType: rawType || null } });',
  '  broadcastUpdate("LeaveApplication", { action: "created", id: leave.id });',
  '  return res.status(201).json({ message: "Leave request submitted.", leave: normalizeLeave(leave) });',
  '});',
  '',
  '// PATCH /api/leaves/:id/status — Admin Approve / Reject in real time',
  'router.patch("/:id/status", requireRole("admin"), auditMiddleware("leave.decision", "LeaveApplication"), async (req, res) => {',
  '  const status = String(req.body?.status || "").toLowerCase();',
  '  const remark = String(req.body?.remark || req.body?.adminRemarks || "").trim() || null;',
  '',
  '  if (!["approved", "rejected"].includes(status)) {',
  '    return res.status(400).json({ error: "Status must be \'approved\' or \'rejected\'." });',
  '  }',
  '',
  '  const leave = await LeaveApplication.findByPk(req.params.id);',
  '  if (!leave) return res.status(404).json({ error: "Leave request not found." });',
  '',
  '  const attrs = LeaveApplication.rawAttributes || {};',
  '  leave.status = status;',
  '  if (attrs.processedById) leave.processedById = req.user.sub;',
  '  if (attrs.adminRemarks) leave.adminRemarks = remark;',
  '  if (attrs.reviewedBy) leave.reviewedBy = req.user.sub;',
  '  if (attrs.reviewRemark) leave.reviewRemark = remark;',
  '  if (attrs.reviewedAt) leave.reviewedAt = new Date();',
  '  await leave.save();',
  '',
  '  broadcastUpdate("LeaveApplication", { action: "updated", id: leave.id, status });',
  '  return res.status(200).json({',
  '    message: "Leave request " + status + ".",',
  '    leave: normalizeLeave(leave),',
  '  });',
  '});',
  '',
  '// DELETE /api/leaves/:id — Applicant can withdraw ONLY their own pending leave',
  'router.delete("/:id", async (req, res) => {',
  '  const leave = await LeaveApplication.findByPk(req.params.id);',
  '  if (!leave) return res.status(404).json({ error: "Leave request not found." });',
  '  if (String(leave.userId) !== String(req.user.sub)) {',
  '    return res.status(403).json({ error: "You can only withdraw your own leave application." });',
  '  }',
  '  if (String(leave.status || "").toLowerCase() !== "pending") {',
  '    return res.status(403).json({ error: "Processed leave applications cannot be deleted." });',
  '  }',
  '  await leave.destroy();',
  '  await logAudit(req, { action: "leave.withdrawn", resource: "LeaveApplication", resourceId: req.params.id });',
  '  broadcastUpdate("LeaveApplication", { action: "deleted", id: req.params.id });',
  '  return res.status(200).json({ message: "Pending leave application withdrawn." });',
  '});',
  '',
  'module.exports = router;',
  '',
].join("\n");
saveChecked(path.join(backend, "src", "routes", "leaveRoutes.js"), leaveRoutesClean, true, "backend/src/routes/leaveRoutes.js (synced startDate/endDate + fromDate/toDate aliases + audit)");

// D. Allow subRole update inside adminController.updateUser
patchFile("backend/src/controllers/adminController.js", true, (src) => {
  const notes = [];
  let next = src;
  const oldDestr = "const { loginId, email, fullName, phone, designation, department, qualification, employmentType, category, joiningDate, address } = req.body;";
  const newDestr = [
    "const { loginId, email, fullName, phone, designation, department, qualification, employmentType, category, joiningDate, address, subRole } = req.body;",
    "  if (subRole !== undefined) {",
    "    const cleanSub = subRole === null || String(subRole).trim() === '' ? null : String(subRole).trim().toLowerCase();",
    "    if (cleanSub && !isValidSubRole(user.role, cleanSub)) {",
    "      return res.status(400).json({ error: 'Invalid subRole ' + cleanSub + ' for role ' + user.role + '.' });",
    "    }",
    "    user.subRole = cleanSub;",
    "  }",
  ].join("\n");
  if (next.includes(oldDestr) && next.includes("isValidSubRole")) {
    next = next.replace(oldDestr, newDestr);
    notes.push("updateUser subRole support");
  }
  return { next, notes };
});

// E. Include subRole in authController.completeLogin response payload
patchFile("backend/src/controllers/authController.js", true, (src) => {
  const notes = [];
  let next = src;
  const target = "      role: user.role,\n      loginId: user.loginId,";
  const rep = "      role: user.role,\n      subRole: user.subRole || null,\n      loginId: user.loginId,";
  if (next.includes(target) && !next.includes("subRole: user.subRole")) {
    next = next.replace(target, rep);
    notes.push("subRole in login payload");
  }
  return { next, notes };
});

// F. Verify frontend production build cleanly
console.log("\n=== Running Frontend Production Build (vite build) ===");
try {
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 2 UI (Audit Logs + Approvals Queue + My Requests) & Leave Sync built cleanly!");
  console.log("Backups saved in: " + bakDir);
} catch {
  console.log("\n[ROLLBACK] vite build failed — restoring patched files...");
  for (let i = modified.length - 1; i >= 0; i -= 1) {
    const m = modified[i];
    if (fs.existsSync(m.bak)) {
      fs.copyFileSync(m.bak, m.fp);
      console.log("[RESTORED] " + path.relative(root, m.fp));
    }
  }
  process.exit(1);
}