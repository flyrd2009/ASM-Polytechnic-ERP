// Schema migrations that sequelize.sync() cannot apply.

// sequelize.sync() only creates tables that do not exist yet. It does NOT
// add columns to tables that were already created by an earlier sync, which
// is exactly what broke when the Session model gained two new fields
// (previousRefreshTokenHash, csrfToken): the live Neon sessions table was
// created without them, so every login query failed with
//   column "previous_refresh_token_hash" does not exist
//
// Each migration here is idempotent (IF NOT EXISTS / IF EXISTS), so it is
// safe to run on every startup. This replaces the "just run sync()" habit
// with something that actually keeps an existing database up to date.

const { QueryTypes } = require("sequelize");
const { sequelize } = require("../models");

const MIGRATIONS = [
  {
    name: "session_previous_refresh_token_hash",
    sql: `ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS previous_refresh_token_hash VARCHAR(255)`,
  },
  {
    name: "session_csrf_token",
    sql: `ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS csrf_token VARCHAR(255)`,
  },
  {
    name: "student_parent_id",
    sql: `ALTER TABLE "Student" ADD COLUMN IF NOT EXISTS "parentId" UUID REFERENCES "Parent"(id) ON DELETE SET NULL`,
  },
  {
    name: "parent_table",
    sql: `CREATE TABLE IF NOT EXISTS "Parent" (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "userId" UUID NOT NULL UNIQUE REFERENCES "User"(id) ON DELETE CASCADE,
      "fullName" VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      email VARCHAR(255),
      "alternatePhone" VARCHAR(50),
      address TEXT,
      occupation VARCHAR(255),
      "relationToStudent" VARCHAR(100),
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    )`,
  },
  {
    name: "announcement_category",
    sql: `ALTER TABLE "Announcement" ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'general'`,
  },
  {
    name: "announcement_target_role",
    sql: `ALTER TABLE "Announcement" ADD COLUMN IF NOT EXISTS "targetRole" VARCHAR(50) DEFAULT 'all'`,
  },
  {
    name: "fee_record_fk_student",
    sql: `ALTER TABLE "FeeRecord" DROP CONSTRAINT IF EXISTS fee_records_student_id_fkey; ALTER TABLE "FeeRecord" ADD CONSTRAINT fee_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES "Student"(id) ON DELETE CASCADE`,
  },
];

async function runMigrations() {
  for (const m of MIGRATIONS) {
    try {
      await sequelize.query(m.sql);
    } catch (err) {
      // An ALTER that is a no-op is fine; anything else is a real problem
      // and should surface loudly rather than being silently swallowed.
      if (err.original && err.original.code === "42701") continue;
      throw err;
    }
  }
}

module.exports = { runMigrations, MIGRATIONS };