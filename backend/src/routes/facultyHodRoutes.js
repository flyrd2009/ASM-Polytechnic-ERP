const express = require("express");
const router = express.Router();

function normalizeBranch(v) {
  if (!v) return "";
  if (typeof v === "object") return String(v.name || v.code || v.shortTab || "").trim();
  return String(v).trim();
}

function getDb(req) {
  return req.app.get("db") || req.db || null;
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Authentication required" });
  return next();
}

function ensureUsersHodColumns(db) {
  if (!db || typeof db.prepare !== "function") return;
  try {
    const cols = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
    if (!cols.includes("is_hod")) {
      db.exec("ALTER TABLE users ADD COLUMN is_hod INTEGER DEFAULT 0");
    }
    if (!cols.includes("hod_id")) {
      db.exec("ALTER TABLE users ADD COLUMN hod_id INTEGER");
    }
  } catch (_) {}
}

// GET /api/faculty-hod/team -> Department HOD views assigned faculty in their branch only
router.get("/team", requireAuth, (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const isHod = Boolean(req.user.is_hod || req.user.isHod);
  const isReadOnlyOverseer = role === "admin" || role === "director";

  if (role !== "faculty" && !isReadOnlyOverseer) {
    return res.status(403).json({ error: "Faculty HOD access required" });
  }
  if (role === "faculty" && !isHod) {
    return res.status(403).json({ error: "Only Department HOD can view assigned faculty roster" });
  }

  const branch = isReadOnlyOverseer
    ? normalizeBranch(req.query.branch || req.user.branch)
    : normalizeBranch(req.user.branch);

  if (!branch) {
    return res.status(400).json({ error: "Branch scope is missing" });
  }

  const db = getDb(req);
  if (!db || typeof db.prepare !== "function") {
    return res.json({ branch, faculty: [], note: "Attach db on app.set('db', db) to query SQLite users" });
  }

  ensureUsersHodColumns(db);
  const rows = db.prepare(`
    SELECT id, name, email, phone, branch, role, is_hod, hod_id, status
    FROM users
    WHERE LOWER(role) = 'faculty'
      AND LOWER(TRIM(COALESCE(branch, ''))) = LOWER(TRIM(?))
    ORDER BY is_hod DESC, name ASC
  `).all(branch);

  return res.json({ branch, faculty: rows });
});

// POST /api/faculty-hod/message -> HOD messages a faculty member strictly inside the same branch
router.post("/message", requireAuth, (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const isHod = Boolean(req.user.is_hod || req.user.isHod);
  if (role !== "faculty" || !isHod) {
    return res.status(403).json({ error: "Only Department HOD can send department faculty messages" });
  }

  const senderBranch = normalizeBranch(req.user.branch);
  const recipientId = Number(req.body?.recipientId);
  const body = String(req.body?.body || req.body?.message || "").trim();

  if (!senderBranch || !recipientId || !body) {
    return res.status(400).json({ error: "recipientId and message body are required" });
  }

  const db = getDb(req);
  if (!db || typeof db.prepare !== "function") {
    return res.status(503).json({ error: "Database handle unavailable" });
  }

  const recipient = db.prepare("SELECT id, name, branch, role FROM users WHERE id = ?").get(recipientId);
  if (!recipient || String(recipient.role || "").toLowerCase() !== "faculty") {
    return res.status(404).json({ error: "Target faculty member not found" });
  }

  if (normalizeBranch(recipient.branch).toLowerCase() !== senderBranch.toLowerCase()) {
    return res.status(403).json({ error: "Cross-branch faculty messaging is not allowed" });
  }

  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS faculty_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER NOT NULL,
        recipient_id INTEGER NOT NULL,
        branch TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const info = db.prepare(
      "INSERT INTO faculty_messages (sender_id, recipient_id, branch, body) VALUES (?, ?, ?, ?)"
    ).run(req.user.id, recipientId, senderBranch, body);

    return res.status(201).json({
      id: info.lastInsertRowid,
      sender_id: req.user.id,
      recipient_id: recipientId,
      recipient_name: recipient.name,
      branch: senderBranch,
      body,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to store faculty message", detail: err.message });
  }
});

module.exports = router;
