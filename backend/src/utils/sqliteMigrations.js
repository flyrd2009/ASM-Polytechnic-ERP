async function getExistingColumns(sequelize, tableName) {
  const [rows] = await sequelize.query(`PRAGMA table_info("${tableName}")`);
  return new Set((rows || []).map((r) => String(r.name)));
}

async function tableExists(sequelize, tableName) {
  const [rows] = await sequelize.query(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    { replacements: [tableName] }
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function addColumnsIfMissing(sequelize, tableName, columns) {
  if (!(await tableExists(sequelize, tableName))) return;
  const existing = await getExistingColumns(sequelize, tableName);
  for (const col of columns) {
    if (existing.has(col.name)) continue;
    await sequelize.query(`ALTER TABLE "${tableName}" ADD COLUMN "${col.name}" ${col.def}`);
    console.log(`[MIGRATE] Added column ${tableName}.${col.name}`);
  }
}

async function addIndexIfPossible(sequelize, indexName, tableName, columnList) {
  if (!(await tableExists(sequelize, tableName))) return;
  const existing = await getExistingColumns(sequelize, tableName);
  if (!columnList.every((c) => existing.has(c))) return;
  const colsSql = columnList.map((c) => `"${c}"`).join(", ");
  await sequelize.query(`CREATE INDEX IF NOT EXISTS "${indexName}" ON "${tableName}" (${colsSql})`);
}

function resolveTableName(models, key, fallback) {
  const m = models[key];
  if (!m || typeof m.getTableName !== "function") return fallback;
  const t = m.getTableName();
  return typeof t === "string" ? t : (t && t.tableName) || fallback;
}

const MIGRATIONS = [
  {
    id: "20261218_001_user_staff_and_student_meta_columns",
    async up(sequelize, models) {
      const userTable = resolveTableName(models, "User", "User");
      await addColumnsIfMissing(sequelize, userTable, [
        { name: "designation", def: "TEXT" },
        { name: "department", def: "TEXT" },
        { name: "qualification", def: "TEXT" },
        { name: "employment_type", def: "TEXT" },
        { name: "category", def: "TEXT" },
        { name: "joining_date", def: "TEXT" },
        { name: "address", def: "TEXT" },
      ]);

      const studentTable = resolveTableName(models, "Student", "Student");
      await addColumnsIfMissing(sequelize, studentTable, [
        { name: "student_code", def: "TEXT" },
        { name: "father_name", def: "TEXT" },
        { name: "year_label", def: "TEXT" },
        { name: "year_sem", def: "TEXT" },
        { name: "category", def: "TEXT" },
        { name: "permanent_address", def: "TEXT" },
        { name: "permanent_pin", def: "TEXT" },
        { name: "communication_address", def: "TEXT" },
        { name: "communication_pin", def: "TEXT" },
        { name: "residence_type", def: "TEXT" },
        { name: "course", def: "TEXT" },
        { name: "batch", def: "TEXT" },
        { name: "promotion_sem", def: "TEXT" },
        { name: "registration_date", def: "TEXT" },
        { name: "parent_login_id", def: "TEXT" },
      ]);
    },
  },
  {
    id: "20261218_002_performance_indexes",
    async up(sequelize, models) {
      await addIndexIfPossible(sequelize, "idx_user_role", resolveTableName(models, "User", "User"), ["role"]);
      await addIndexIfPossible(sequelize, "idx_user_email", resolveTableName(models, "User", "User"), ["email"]);
      await addIndexIfPossible(sequelize, "idx_student_branch_sem", resolveTableName(models, "Student", "Student"), ["branch", "current_semester"]);
      await addIndexIfPossible(sequelize, "idx_student_parent", resolveTableName(models, "Student", "Student"), ["parentId"]);
      await addIndexIfPossible(sequelize, "idx_leave_user_status", resolveTableName(models, "LeaveApplication", "LeaveApplication"), ["userId", "status"]);
      await addIndexIfPossible(sequelize, "idx_fee_student_due", resolveTableName(models, "FeeRecord", "FeeRecord"), ["studentId", "dueDate"]);
      await addIndexIfPossible(sequelize, "idx_calendar_date", "calendar_events", ["event_date"]);
      await addIndexIfPossible(sequelize, "idx_gallery_cat", "gallery_photos", ["category"]);
      await addIndexIfPossible(sequelize, "idx_perf_branch_sem", "performance_records", ["branch", "semester"]);
      await addIndexIfPossible(sequelize, "idx_perf_enr", "performance_records", ["enrollment_no"]);
      await addIndexIfPossible(sequelize, "idx_res_branch_sem_pub", "result_records", ["branch", "semester", "publish_status"]);
      await addIndexIfPossible(sequelize, "idx_res_enr", "result_records", ["enrollment_no"]);
      await addIndexIfPossible(sequelize, "idx_syl_branch_sem", "syllabus_items", ["branch", "semester"]);
      await addIndexIfPossible(sequelize, "idx_lib_book_type_sub", "library_books", ["book_type", "subject"]);
      await addIndexIfPossible(sequelize, "idx_lib_issue_status", "library_issues", ["status", "due_date"]);
    },
  },
  {
    id: "20261223_announcement_targeting_cols",
    async up(sequelize) {
      const [cols] = await sequelize.query('PRAGMA table_info("Announcement")');
      const existing = new Set((cols || []).map((c) => c.name));
      if (!existing.has("target_year")) {
        await sequelize.query('ALTER TABLE "Announcement" ADD COLUMN "target_year" TEXT;');
      }
      if (!existing.has("target_branch")) {
        await sequelize.query('ALTER TABLE "Announcement" ADD COLUMN "target_branch" TEXT;');
      }
      if (!existing.has("target_semester")) {
        await sequelize.query('ALTER TABLE "Announcement" ADD COLUMN "target_semester" INTEGER;');
      }
    },
  },
];

async function runSqliteMigrations(sequelize) {
  if (sequelize.getDialect() !== "sqlite") return;

  // Improve SQLite concurrency for parallel Dashboard fetches + SSE
  try {
    await sequelize.query("PRAGMA journal_mode = WAL;");
    await sequelize.query("PRAGMA synchronous = NORMAL;");
    await sequelize.query("PRAGMA busy_timeout = 10000;");
    await sequelize.query("PRAGMA wal_autocheckpoint = 200;");
    await sequelize.query("PRAGMA cache_size = -16000;");
    await sequelize.query("PRAGMA temp_store = MEMORY;");
    await sequelize.query("PRAGMA foreign_keys = ON;");
  } catch (err) {
    console.warn("[MIGRATE] SQLite pragma setup warning:", err.message);
  }

  await sequelize.query(
    'CREATE TABLE IF NOT EXISTS "schema_migrations" ("id" TEXT PRIMARY KEY, "applied_at" TEXT NOT NULL)'
  );
  const [appliedRows] = await sequelize.query('SELECT "id" FROM "schema_migrations"');
  const applied = new Set((appliedRows || []).map((r) => String(r.id)));
  const models = sequelize.models || {};

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.id)) continue;
    await mig.up(sequelize, models);
    await sequelize.query(
      'INSERT OR IGNORE INTO "schema_migrations" ("id", "applied_at") VALUES (?, ?)',
      { replacements: [mig.id, new Date().toISOString()] }
    );
    console.log(`[MIGRATE] Applied ${mig.id}`);
  }
}

module.exports = { runSqliteMigrations };
