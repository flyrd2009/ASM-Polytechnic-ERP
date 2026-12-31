const fs = require("fs");
const path = require("path");

function createAcademicScopeAdapter(db, runQuery, getAll, runTx) {
  const migrationPath = path.resolve(__dirname, "../../migrations/20261231_academic_scope_rbac.sql");
  const isPostgres = String(db?.getDialect?.() || db?.options?.dialect || "").toLowerCase().includes("postgres");

  function adaptSql(sql) {
    if (!isPostgres) return sql;
    let out = sql
      .replace(/INTEGER PRIMARY KEY AUTOINCREMENT/gi, "SERIAL PRIMARY KEY")
      .replace(/DATETIME DEFAULT CURRENT_TIMESTAMP/gi, "TIMESTAMP DEFAULT CURRENT_TIMESTAMP")
      .replace(/INSERT OR REPLACE INTO/gi, "INSERT INTO");
    let idx = 0;
    out = out.replace(/\?/g, () => `$${++idx}`);
    return out;
  }

  async function rebuildTableWithoutUsersFk(tableName, createSql, columnsCsv) {
    const rows = await getAll(`SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name = ?`, [tableName]);
    const currentSql = rows?.[0]?.sql || "";
    if (!currentSql) return;

    const hasStaleFk = /REFERENCESs+["']?users["']?/i.test(currentSql);
    let hasIntId = false;
    try {
      const cols = await getAll(`PRAGMA table_info(${tableName})`);
      hasIntId = (cols || []).some(
        (c) => ["user_id", "student_id", "actor_id"].includes(c.name) && String(c.type).toUpperCase().includes("INT")
      );
    } catch (_) {}

    if (!hasStaleFk && !hasIntId) return;

    const existing = await getAll(`SELECT * FROM ${tableName}`);
    const tmpName = `${tableName}_rebuild_tmp`;
    const tmpCreateSql = createSql.replace(
      new RegExp(`CREATE TABLE IF NOT EXISTS ${tableName}`, "i"),
      `CREATE TABLE IF NOT EXISTS ${tmpName}`
    );

    await runQuery("PRAGMA foreign_keys = OFF");
    try {
      await runQuery(`DROP TABLE IF EXISTS ${tmpName}`);
      await runQuery(tmpCreateSql);
      for (const row of existing || []) {
        const cols = columnsCsv.split(",").map((c) => c.trim());
        const placeholders = cols.map(() => "?").join(", ");
        const values = cols.map((col) => {
          const v = row[col];
          if (["user_id", "student_id", "actor_id", "promoted_by"].includes(col) && v != null) {
            return String(v);
          }
          return v;
        });
        await runQuery(`INSERT INTO ${tmpName} (${columnsCsv}) VALUES (${placeholders})`, values);
      }
      await runQuery(`DROP TABLE ${tableName}`);
      await runQuery(`ALTER TABLE ${tmpName} RENAME TO ${tableName}`);
    } finally {
      await runQuery("PRAGMA foreign_keys = ON");
    }
  }

  async function ensureTables() {
    const sql = fs.readFileSync(migrationPath, "utf8");
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of statements) {
      try {
        await runQuery(adaptSql(stmt));
      } catch (err) {
        console.warn("[academicScopeAdapter] ensureTables statement skipped/failed:", err.message);
      }
    }

    if (!isPostgres) {
      try {
        await rebuildTableWithoutUsersFk(
          "academic_scope_assignments",
          `CREATE TABLE IF NOT EXISTS academic_scope_assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            academic_session VARCHAR(20) NOT NULL,
            scope_type VARCHAR(30) NOT NULL,
            branch_code VARCHAR(120),
            year_num INTEGER,
            semester_num INTEGER,
            subject_id INTEGER,
            can_manage_mapping INTEGER NOT NULL DEFAULT 0,
            can_edit_students INTEGER NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )`,
          "id, user_id, academic_session, scope_type, branch_code, year_num, semester_num, subject_id, can_manage_mapping, can_edit_students, is_active, created_at"
        );
        await runQuery(
          "CREATE INDEX IF NOT EXISTS idx_scope_user_session ON academic_scope_assignments(user_id, academic_session, is_active)"
        );

        await rebuildTableWithoutUsersFk(
          "student_semester_history",
          `CREATE TABLE IF NOT EXISTS student_semester_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL,
            academic_session VARCHAR(20) NOT NULL,
            semester_num INTEGER NOT NULL,
            branch_code VARCHAR(120) NOT NULL,
            outcome_status VARCHAR(24) NOT NULL,
            attendance_pct REAL,
            remarks TEXT,
            promoted_by TEXT,
            promoted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(student_id, academic_session, semester_num)
          )`,
          "id, student_id, academic_session, semester_num, branch_code, outcome_status, attendance_pct, remarks, promoted_by, promoted_at"
        );

        await rebuildTableWithoutUsersFk(
          "academic_audit_logs",
          `CREATE TABLE IF NOT EXISTS academic_audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor_id TEXT NOT NULL,
            action VARCHAR(64) NOT NULL,
            academic_session VARCHAR(20) NOT NULL,
            target_branch_code VARCHAR(120),
            target_year INTEGER,
            payload_json TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )`,
          "id, actor_id, action, academic_session, target_branch_code, target_year, payload_json, created_at"
        );
      } catch (err) {
        console.warn("[academicScopeAdapter] FK table rebuild failed:", err.message);
      }
    }
  }

  async function queryAssignments(userId, academicSession) {
    return getAll(
      adaptSql(`SELECT * FROM academic_scope_assignments
       WHERE CAST(user_id AS TEXT) = CAST(? AS TEXT) AND academic_session = ? AND is_active = 1`),
      [String(userId), academicSession]
    );
  }

  async function listAssignments(academicSession, scope) {
    if (scope?.isGlobal) {
      return getAll(
        adaptSql(`SELECT * FROM academic_scope_assignments
         WHERE academic_session = ? AND is_active = 1
         ORDER BY id DESC`),
        [academicSession]
      );
    }
    const branches = Array.isArray(scope?.allowedBranches) ? scope.allowedBranches : [];
    if (scope?.firstYearAllBranches && branches.length === 0) {
      return getAll(
        adaptSql(`SELECT * FROM academic_scope_assignments
         WHERE academic_session = ? AND is_active = 1 AND year_num = 1
         ORDER BY id DESC`),
        [academicSession]
      );
    }
    if (branches.length === 0) return [];
    const placeholders = branches.map(() => "?").join(", ");
    return getAll(
      adaptSql(`SELECT * FROM academic_scope_assignments
       WHERE academic_session = ? AND is_active = 1
         AND (branch_code IN (${placeholders}) OR (year_num = 1 AND ? = 1))
       ORDER BY id DESC`),
      [academicSession, ...branches, scope?.firstYearAllBranches ? 1 : 0]
    );
  }

  async function upsertAssignment(payload, actorId) {
    const session = String(payload.academic_session || "2026-27");
    const scopeType = String(payload.scope_type || "");
    const userId = String(payload.user_id);
    const branchCode = payload.branch_code || null;
    const yearNum = payload.year_num != null ? Number(payload.year_num) : null;
    const semesterNum = payload.semester_num != null ? Number(payload.semester_num) : null;
    const subjectId = payload.subject_id != null ? Number(payload.subject_id) : null;
    const canManageMapping = scopeType === "FIRST_YEAR_HOD" || scopeType === "BRANCH_HOD" ? 1 : 0;
    const canEditStudents = scopeType === "SUBJECT_TEACHER" ? 0 : 1;

    await runQuery(
      adaptSql(`INSERT INTO academic_scope_assignments
         (user_id, academic_session, scope_type, branch_code, year_num, semester_num, subject_id, can_manage_mapping, can_edit_students, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`),
      [userId, session, scopeType, branchCode, yearNum, semesterNum, subjectId, canManageMapping, canEditStudents]
    );

    let insertedId = null;
    if (!isPostgres) {
      try {
        const lastRows = await getAll("SELECT last_insert_rowid() AS id");
        insertedId = lastRows?.[0]?.id ?? null;
      } catch (_) {}
    }

    return {
      id: insertedId,
      user_id: userId,
      academic_session: session,
      scope_type: scopeType,
      branch_code: branchCode,
      year_num: yearNum,
      semester_num: semesterNum,
      subject_id: subjectId,
      created_by: actorId,
    };
  }

  async function deactivateAssignment(id, scope) {
    const rows = await getAll(adaptSql(`SELECT * FROM academic_scope_assignments WHERE id = ? AND is_active = 1`), [Number(id)]);
    const existing = rows[0];
    if (!existing) return null;
    if (!scope?.isGlobal) {
      const okBranch = Array.isArray(scope?.allowedBranches) && scope.allowedBranches.includes(existing.branch_code);
      const okFirstYear = scope?.firstYearAllBranches && Number(existing.year_num) === 1;
      if (!okBranch && !okFirstYear) return null;
    }
    await runQuery(adaptSql(`UPDATE academic_scope_assignments SET is_active = 0 WHERE id = ?`), [Number(id)]);
    return existing;
  }

  const BTE_CODE_TO_CANONICAL = {
    "1634": "ME",
  };

  const BRANCH_ALIASES = {
    "ME-PROD": ["PRODUCTION", "ME-PROD", "ME (PRODUCTION)", "MECHANICAL ENGINEERING (PRODUCTION)"],
    "ME-AUTO": ["AUTOMOBILE", "ME-AUTO", "ME (AUTOMOBILE)", "MECHANICAL ENGINEERING (AUTOMOBILE)"],
    "ME": ["1634", "ME", "MECHANICAL", "MECHANICAL ENGINEERING"],
    "CSE": ["CSE", "COMPUTER SCIENCE", "COMPUTER SCIENCE AND ENGINEERING", "COMPUTER SCIENCE & ENGINEERING"],
    "ECE": ["ECE", "ELECTRONICS", "ELECTRONICS AND COMMUNICATION", "ELECTRONICS & COMMUNICATION ENGINEERING"],
    "EE": ["EE", "ELECTRICAL", "ELECTRICAL ENGINEERING"],
    "CE": ["CE", "CIVIL", "CIVIL ENGINEERING"],
  };

  function normalizeBranchKey(val) {
    const raw = String(val || "").trim().toUpperCase();
    if (!raw) return "";

    const codeMatch = raw.match(/BTE\s*CODE[-:\s]*(\d+)/i) || raw.match(/^(\d{3,5})$/);
    if (codeMatch) {
      const code = codeMatch[1];
      return BTE_CODE_TO_CANONICAL[code] || code;
    }

    if (BRANCH_ALIASES[raw]) return raw;

    // Check more specific specializations before generic ME
    const orderedKeys = ["ME-PROD", "ME-AUTO", "CSE", "ECE", "EE", "CE", "ME"];
    for (const key of orderedKeys) {
      const aliases = BRANCH_ALIASES[key] || [];
      if (aliases.some((a) => raw.includes(a))) return key;
    }

    return raw.replace(/[^A-Z0-9]+/g, " ").trim();
  }

  function branchesMatch(a, b) {
    if (!a || !b) return true;
    const ka = normalizeBranchKey(a);
    const kb = normalizeBranchKey(b);
    if (ka && kb && ka === kb) return true;

    const sa = String(a).trim().toUpperCase();
    const sb = String(b).trim().toUpperCase();
    if (sa === sb) return true;

    // Allow generic ME scope to match ME-PROD / ME-AUTO only if no specialization was specified
    const isGenericMeA = ka === "ME" && !/PRODUCTION|AUTOMOBILE/.test(sa);
    const isGenericMeB = kb === "ME" && !/PRODUCTION|AUTOMOBILE/.test(sb);
    if ((isGenericMeA && (kb === "ME-PROD" || kb === "ME-AUTO")) ||
        (isGenericMeB && (ka === "ME-PROD" || ka === "ME-AUTO"))) {
      return true;
    }

    return false;
  }

  async function resolveUsersTable() {
    if (isPostgres) return "users";
    try {
      const tables = await getAll(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND LOWER(name) IN ('user', 'users')"
      );
      if (Array.isArray(tables) && tables.length > 0) {
        const exactUser = tables.find((t) => t.name === "User") || tables.find((t) => t.name === "users");
        return (exactUser || tables[0]).name;
      }
    } catch (_) {}
    return "User";
  }

  async function resolveStudentTable() {
    if (isPostgres) return "students";
    try {
      const tables = await getAll(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND LOWER(name) IN ('student', 'students')"
      );
      if (Array.isArray(tables) && tables.length > 0) {
        const exact = tables.find((t) => t.name === "Student") || tables.find((t) => t.name === "students");
        return (exact || tables[0]).name;
      }
    } catch (_) {}
    return null;
  }

  async function loadStudentsForCohort({ from_semester, branch_code }) {
    const usersTable = await resolveUsersTable();
    const studentTable = await resolveStudentTable();
    const semTarget = Number(from_semester);

    if (studentTable) {
      let sCols = [];
      let uCols = [];
      if (!isPostgres) {
        try {
          sCols = await getAll(`PRAGMA table_info(${studentTable})`);
          uCols = await getAll(`PRAGMA table_info(${usersTable})`);
        } catch (_) {}
      }

      const sNames = new Set((sCols || []).map((c) => c.name));
      const uNames = new Set((uCols || []).map((c) => c.name));

      const semCol = sNames.has("current_semester")
        ? "current_semester"
        : (sNames.has("semester_num") ? "semester_num" : (sNames.has("year_sem") ? "year_sem" : null));
      const branchCol = sNames.has("branch")
        ? "branch"
        : (sNames.has("branch_code") ? "branch_code" : null);
      const userIdCol = sNames.has("user_id") ? "user_id" : "id";
      const enrollCol = sNames.has("enrollment_no") ? "s.enrollment_no" : "s.id";
      const loginExpr = uNames.has("login_id") ? `COALESCE(u.login_id, ${enrollCol})` : enrollCol;
      const statusExpr = uNames.has("status")
        ? `COALESCE(u.status, ${sNames.has("admission_status") ? "s.admission_status" : "'ACTIVE'"})`
        : (sNames.has("admission_status") ? "s.admission_status" : "'ACTIVE'");
      const branchExpr = branchCol
        ? `COALESCE(s.${branchCol}, ${uNames.has("department") ? "u.department" : "''"})`
        : (uNames.has("department") ? "u.department" : "''");

      if (semCol) {
        const params = [semTarget];
        let sql = `SELECT
          COALESCE(u.id, s.${userIdCol}) AS id,
          ${loginExpr} AS login_id,
          ${branchExpr} AS branch_code,
          CAST(s.${semCol} AS INTEGER) AS semester_num,
          ${statusExpr} AS status
        FROM ${studentTable} s
        LEFT JOIN ${usersTable} u ON CAST(u.id AS TEXT) = CAST(s.${userIdCol} AS TEXT)
        WHERE CAST(s.${semCol} AS INTEGER) = ?`;

        if (branch_code) {
          if (branchCol && uNames.has("department")) {
            sql += ` AND (UPPER(s.${branchCol}) = UPPER(?) OR UPPER(u.department) = UPPER(?))`;
            params.push(branch_code, branch_code);
          } else if (branchCol) {
            sql += ` AND UPPER(s.${branchCol}) = UPPER(?)`;
            params.push(branch_code);
          } else if (uNames.has("department")) {
            sql += ` AND UPPER(u.department) = UPPER(?)`;
            params.push(branch_code);
          }
        }

        const rows = await getAll(adaptSql(sql), params);
        if (Array.isArray(rows)) {
          return branch_code ? rows.filter((r) => branchesMatch(r.branch_code, branch_code)) : rows;
        }
      }
    }

    return [];
  }

  async function applyPromotionTransaction({ actor_id, plan }) {
    const usersTable = await resolveUsersTable();
    const studentTable = await resolveStudentTable();

    let sCols = [];
    let uCols = [];
    if (!isPostgres) {
      try {
        if (studentTable) sCols = await getAll(`PRAGMA table_info(${studentTable})`);
        uCols = await getAll(`PRAGMA table_info(${usersTable})`);
      } catch (_) {}
    }
    const sNames = new Set((sCols || []).map((c) => c.name));
    const uNames = new Set((uCols || []).map((c) => c.name));

    const exec = async () => {
      let updated = 0;
      for (const item of plan.items) {
        await runQuery(
          adaptSql(`INSERT OR REPLACE INTO student_semester_history
             (student_id, academic_session, semester_num, branch_code, outcome_status, attendance_pct, remarks, promoted_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
          [
            String(item.student_id),
            plan.summary.academic_session,
            item.from_semester,
            item.branch_code,
            item.outcome_status,
            item.attendance_pct,
            item.remarks,
            String(actor_id),
          ]
        );

        if (studentTable && sNames.has("current_semester")) {
          const userIdCol = sNames.has("user_id") ? "user_id" : "id";
          const sets = ["current_semester = ?"];
          const params = [item.to_semester];
          if (sNames.has("promotion_sem")) {
            sets.push("promotion_sem = ?");
            params.push(item.to_semester);
          }
          params.push(String(item.student_id));
          await runQuery(
            adaptSql(`UPDATE ${studentTable} SET ${sets.join(", ")} WHERE CAST(${userIdCol} AS TEXT) = CAST(? AS TEXT) OR CAST(id AS TEXT) = CAST(? AS TEXT)`),
            [...params, String(item.student_id)]
          );
        }

        if (uNames.has("status")) {
          await runQuery(
            adaptSql(`UPDATE ${usersTable} SET status = ? WHERE CAST(id AS TEXT) = CAST(? AS TEXT)`),
            [item.next_account_status, String(item.student_id)]
          );
        }

        updated += 1;
      }
      return { updated, db_bound: Boolean(db) };
    };

    return typeof runTx === "function" ? runTx(exec) : exec();
  }

  async function writeAuditLog(entry) {
    await runQuery(
      adaptSql(`INSERT INTO academic_audit_logs
         (actor_id, action, academic_session, target_branch_code, target_year, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`),
      [
        String(entry.actor_id),
        entry.action,
        entry.academic_session,
        entry.target_branch_code || null,
        entry.target_year || null,
        JSON.stringify(entry.payload || {}),
      ]
    );
  }

  return {
    ensureTables,
    queryAssignments,
    listAssignments,
    upsertAssignment,
    deactivateAssignment,
    loadStudentsForCohort,
    applyPromotionTransaction,
    writeAuditLog,
  };
}

module.exports = { createAcademicScopeAdapter };