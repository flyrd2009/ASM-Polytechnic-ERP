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

    return { user_id: userId, academic_session: session, scope_type: scopeType, branch_code: branchCode, year_num: yearNum, created_by: actorId };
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
    let semCol = "semester_num";
    let branchCol = "branch_code";
    let statusCol = "status";
    let loginCol = "login_id";

    if (!isPostgres) {
      try {
        const cols = await getAll(`PRAGMA table_info(${usersTable})`);
        if (!Array.isArray(cols) || cols.length === 0) return [];
        const names = new Set(cols.map((c) => c.name));
        if (!names.has("semester_num")) {
          if (names.has("semester")) semCol = "semester";
          else if (names.has("currentSemester")) semCol = "currentSemester";
        }
        if (!names.has("branch_code")) {
          if (names.has("branch")) branchCol = "branch";
          else if (names.has("branchCode")) branchCol = "branchCode";
          else if (names.has("department")) branchCol = "department";
        }
        if (!names.has("status") && names.has("account_status")) statusCol = "account_status";
        if (!names.has("login_id")) {
          if (names.has("loginId")) loginCol = "loginId";
          else if (names.has("roll_no")) loginCol = "roll_no";
        }
      } catch (_) {
        return [];
      }
    }

    const params = [Number(from_semester)];
    let sql = `SELECT id, ${loginCol} AS login_id, ${branchCol} AS branch_code, ${semCol} AS semester_num, ${statusCol} AS status FROM ${usersTable} WHERE LOWER(role) = 'student' AND CAST(${semCol} AS INTEGER) = ?`;
    if (branch_code) {
      sql += ` AND UPPER(${branchCol}) = UPPER(?)`;
      params.push(branch_code);
    }
    const rows = await getAll(adaptSql(sql), params);
    if (Array.isArray(rows) && rows.length > 0) return rows;

    const studentTable = await resolveStudentTable();
    if (!studentTable) return rows;

    try {
      const sCols = await getAll(`PRAGMA table_info(${studentTable})`);
      const sNames = new Set((sCols || []).map((c) => c.name));
      const sSem = sNames.has("semester_num") ? "semester_num" : (sNames.has("semester") ? "semester" : null);
      const sBranch = sNames.has("branch_code") ? "branch_code" : (sNames.has("branch") ? "branch" : null);
      if (!sSem) return rows;

      const sParams = [Number(from_semester)];
      let sSql = `SELECT id, id AS login_id, ${sBranch || "''"} AS branch_code, ${sSem} AS semester_num, 'ACTIVE' AS status FROM ${studentTable} WHERE CAST(${sSem} AS INTEGER) = ?`;
      if (branch_code && sBranch) {
        sSql += ` AND UPPER(${sBranch}) = UPPER(?)`;
        sParams.push(branch_code);
      }
      return await getAll(adaptSql(sSql), sParams);
    } catch (_) {
      return rows;
    }
  }

  async function applyPromotionTransaction({ actor_id, plan }) {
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
        await runQuery(
          adaptSql(`UPDATE User SET semester_num = ?, status = ? WHERE CAST(id AS TEXT) = CAST(? AS TEXT)`),
          [item.to_semester, item.next_account_status, String(item.student_id)]
        );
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