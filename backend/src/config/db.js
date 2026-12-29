const fs = require("fs");
const path = require("path");
const { Sequelize } = require("sequelize");
require("dotenv").config();

const dataDir = path.resolve(__dirname, "..", "..", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const storagePath = process.env.DB_STORAGE_PATH
  ? path.resolve(process.env.DB_STORAGE_PATH)
  : path.join(dataDir, "asm_erp.sqlite");

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: storagePath,
  logging: process.env.DB_LOG_SQL === "true" ? (msg) => console.debug("[DB]", msg) : false,
  pool: {
    max: 1,
    min: 1,
    acquire: 30000,
    idle: 30000,
  },
  retry: {
    max: 5,
    match: [/SQLITE_BUSY/i, /database is locked/i],
  },
  define: {
    underscored: true,
    timestamps: true,
    freezeTableName: true,
  },
});

let isShuttingDown = false;

async function gracefulShutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log("Closing database connections...");
  await sequelize.close();
  console.log("Database connections closed.");
}

// Performance tuning for SQLite on removable drives (keeps reads in RAM)
sequelize.addHook("afterConnect", async (conn) => {
  if (!conn || typeof conn.exec !== "function") return;
  await new Promise((resolve) => {
    conn.exec(
      "PRAGMA journal_mode = WAL;" +
      "PRAGMA synchronous = NORMAL;" +
      "PRAGMA temp_store = MEMORY;" +
      "PRAGMA cache_size = -64000;" +
      "PRAGMA mmap_size = 268435456;" +
      "PRAGMA busy_timeout = 10000;",
      () => resolve()
    );
  });
});

module.exports = sequelize;