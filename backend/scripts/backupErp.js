const fs = require("fs");
const path = require("path");
const { sequelize } = require("../src/models");

const backendDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(backendDir, "..");
const backupRoot = path.join(rootDir, "backups");
const uploadsDir = path.join(backendDir, "uploads");
const RETENTION_DAYS = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS || 14));

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, ent.name);
    const to = path.join(dest, ent.name);
    if (ent.isDirectory()) count += copyDirRecursive(from, to);
    else { fs.copyFileSync(from, to); count += 1; }
  }
  return count;
}

function pruneOldBackups() {
  if (!fs.existsSync(backupRoot)) return;
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  for (const ent of fs.readdirSync(backupRoot, { withFileTypes: true })) {
    if (!ent.isDirectory() || !ent.name.startsWith("asm-erp-")) continue;
    const full = path.join(backupRoot, ent.name);
    const stat = fs.statSync(full);
    if (stat.mtimeMs < cutoff) {
      fs.rmSync(full, { recursive: true, force: true });
      console.log("[BACKUP] Pruned expired backup:", ent.name);
    }
  }
}

(async () => {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const targetDir = path.join(backupRoot, "asm-erp-" + stamp);
  fs.mkdirSync(targetDir, { recursive: true });

  await sequelize.authenticate();
  if (sequelize.getDialect() === "sqlite") {
    const dbDest = path.join(targetDir, "asm_erp.sqlite").replace(/\\/g, "/").replace(/'/g, "''");
    await sequelize.query("VACUUM INTO '" + dbDest + "'");
    console.log("[BACKUP] SQLite snapshot created cleanly via VACUUM INTO.");
  } else {
    console.log("[BACKUP] Non-SQLite dialect detected (" + sequelize.getDialect() + "). Use pg_dump for DB backups.");
  }

  const filesCopied = copyDirRecursive(uploadsDir, path.join(targetDir, "uploads"));
  console.log("[BACKUP] Uploads copied:", filesCopied, "file(s).");
  pruneOldBackups();
  console.log("[BACKUP] Done ->", targetDir);
  await sequelize.close();
})().catch(async (err) => {
  console.error("[BACKUP] Failed:", err);
  try { await sequelize.close(); } catch {}
  process.exit(1);
});
