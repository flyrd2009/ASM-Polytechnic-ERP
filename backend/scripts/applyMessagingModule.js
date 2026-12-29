const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const bakDir = process.env.ASM_MSG_BAK_DIR;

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

for (const rel of ["backend/src/models/MessageThread.js", "backend/src/routes/messageRoutes.js"]) {
  const fp = path.join(root, rel);
  new vm.Script(readLf(fp), { filename: fp });
}
console.log("[OK] Syntax validated MessageThread.js & messageRoutes.js");

patchFile("backend/src/models/index.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("MessageThread")) {
    next = next.replace(
      'const sequelize = require("../config/db");',
      'const sequelize = require("../config/db");\nconst { MessageThread, DirectMessage } = require("./MessageThread");'
    );
    next = next.replace(
      /module\.exports\s*=\s*\{/,
      "module.exports = {\n  MessageThread,\n  DirectMessage,"
    );
    notes.push("registered MessageThread & DirectMessage");
  }
  return { next, notes };
});

patchFile("backend/src/server.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes("messageRoutes")) {
    next = next.replace(
      'const noticeRoutes = require("./routes/noticeRoutes");',
      'const noticeRoutes = require("./routes/noticeRoutes");\nconst messageRoutes = require("./routes/messageRoutes");'
    );
    next = next.replace(
      'app.use("/api", (req, res) => res.status(404)',
      'app.use("/api/messages", messageRoutes);\n\napp.use("/api", (req, res) => res.status(404)'
    );
    notes.push("mounted /api/messages");
  }
  return { next, notes };
});

patchFile("backend/src/middleware/rbac.js", true, (src) => {
  const notes = [];
  let next = src;
  const rules = {
    admin: '    messages: ["read", "write"],',
    faculty: '    messages: ["read", "write"], // Assigned classes/parents only',
    parent: '    messages: ["read", "write"], // Linked child faculty/admin only',
    student: "    messages: [],",
    library: "    messages: [],",
    accounts: "    messages: [],",
  };
  for (const [r, line] of Object.entries(rules)) {
    const re = new RegExp("(  " + r + ": \\{[\\s\\S]*?)(  \\},)");
    const m = next.match(re);
    if (m && !m[1].includes("messages:")) {
      const updated = m[1].replace(/(    notices:[^\n]*\n)/, "$1" + line + "\n");
      if (updated !== m[1]) {
        next = next.replace(m[0], updated + m[2]);
        notes.push(r);
      }
    }
  }
  return { next, notes };
});

patchFile("backend/src/utils/realtime.js", true, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('"MessageThread"')) {
    next = next.replace('  "Announcement",', '  "Announcement",\n  "MessageThread",');
    next = next.replace(
      /(\n\};\s*\n\s*function broadcastUpdate)/,
      '\n  messagethread: new Set(["admin", "faculty", "parent"]),$1'
    );
    notes.push("added MessageThread realtime topic");
  }
  return { next, notes };
});

patchFile("frontend/src/App.jsx", false, (src) => {
  const notes = [];
  let next = src;
  if (!next.includes('path="messages"')) {
    next = next.replace(
      'const Notices = lazy(() => import("./pages/Notices"));',
      'const Notices = lazy(() => import("./pages/Notices"));\nconst Messages = lazy(() => import("./pages/Messages"));'
    );
    const noticesRe = /(<Route\s+path="notices"[\s\S]*?<Notices \/>\s*<\/ProtectedRoute>\s*\}\s*\/>)/;
    const route = [
      "",
      '                    <Route',
      '                      path="messages"',
      '                      element={',
      '                        <ProtectedRoute allowedRoles={["admin", "faculty", "parent"]}>',
      '                          <Messages />',
      '                        </ProtectedRoute>',
      '                      }',
      '                    />',
    ].join("\n");
    if (noticesRe.test(next)) {
      next = next.replace(noticesRe, "$1\n" + route);
      notes.push("added /messages route");
    }
  }
  return { next, notes };
});

patchFile("frontend/src/components/ASMSidebar.jsx", false, (src) => {
  const notes = [];
  if (src.includes('to: "/messages"')) return { next: src, notes: ["already has /messages"] };
  const lines = src.split("\n");
  const out = [];
  let activeRole = "";
  const allowed = new Set(["admin", "faculty", "parent"]);
  const inserted = new Set();
  const added = [];

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const m = ln.match(/^  (admin|faculty|library|accounts|student|parent):\s*\[/);
    if (m) activeRole = m[1];
    out.push(ln);

    if (allowed.has(activeRole) && !inserted.has(activeRole) && ln.includes('to: "/notices"')) {
      const indent = (ln.match(/^(\s*)/) || ["", "        "])[1];
      out.push(indent + '{ to: "/messages", label: "Messages", icon: "notice" },');
      inserted.add(activeRole);
      added.push(activeRole);
    }
  }
  if (added.length > 0) notes.push("links added for: " + added.join(", "));
  return { next: out.join("\n"), notes };
});

(async () => {
  console.log("\n=== 1. SQLite MessageThread & DirectMessage Table Sync ===");
  const { sequelize, MessageThread, DirectMessage } = require(path.join(backend, "src", "models"));
  try {
    await sequelize.authenticate();
    await MessageThread.sync();
    await DirectMessage.sync();
    console.log("[PASS] message_threads & direct_messages tables ready.");
  } finally {
    await sequelize.close().catch(() => {});
  }

  console.log("\n=== 2. Frontend Production Build (vite build) ===");
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("\n[PASS] Phase 3 Faculty <-> Parent Messaging installed & built cleanly!");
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