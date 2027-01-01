function normalizeStatus(row, targetSemester) {
  const explicit = String(row.outcome_status || "").toUpperCase();
  if (explicit === "DETAINED" || explicit === "BACKLOG_HOLD") return explicit;
  if (Number(row.semester_num || row.semester || 0) >= 6 || targetSemester > 6) {
    return "COMPLETED";
  }
  return "PROMOTED";
}

function buildPromotionPlan(students = [], options = {}) {
  const academicSession = String(options.academic_session || "2026-27");
  const fromSemester = Number(options.from_semester);
  const toSemester = fromSemester >= 6 ? 6 : fromSemester + 1;
  const branchCode = options.branch_code || null;

  const normKey = (v) => String(v ?? "").trim().toLowerCase();
  const overrides = new Map(
    (options.overrides || [])
      .filter((o) => o && (o.student_id ?? o.id) != null)
      .map((o) => [normKey(o.student_id ?? o.id), o])
  );

  const summary = {
    academic_session: academicSession,
    from_semester: fromSemester,
    to_semester: toSemester,
    branch_code: branchCode || "ALL",
    total_students: students.length,
    promoted_count: 0,
    backlog_hold_count: 0,
    detained_count: 0,
    completed_count: 0,
  };

  const backlogThreshold = Number(options.backlog_year_back_threshold ?? 5);
  const items = students.map((s) => {
    const ov = overrides.get(normKey(s.id ?? s.student_id)) || {};
    const backlogCount = Number(ov.backlog_count ?? s.backlog_count ?? s.backlogs ?? 0);
    const isYearBackByRule = backlogCount >= backlogThreshold && !ov.override_year_back;
    const effectiveOutcome = isYearBackByRule ? "DETAINED" : (ov.outcome_status || s.outcome_status);
    const status = normalizeStatus({ ...s, outcome_status: effectiveOutcome }, toSemester);
    const nextSemester = status === "PROMOTED" ? Math.min(6, fromSemester + 1) : fromSemester;
    const nextYear = Math.ceil(nextSemester / 2);
    const nextStatus = status === "COMPLETED"
      ? "COMPLETED"
      : (isYearBackByRule ? "YEAR_BACK" : (s.status || "ACTIVE"));
    const handoffToBranchHod = fromSemester === 2 && nextSemester === 3 && status === "PROMOTED";

    if (status === "PROMOTED") summary.promoted_count += 1;
    else if (status === "BACKLOG_HOLD") summary.backlog_hold_count += 1;
    else if (status === "DETAINED") summary.detained_count += 1;
    else summary.completed_count += 1;

    return {
      student_id: s.id,
      login_id: s.login_id,
      branch_code: s.branch_code,
      from_semester: fromSemester,
      to_semester: nextSemester,
      next_year: nextYear,
      outcome_status: status,
      next_account_status: nextStatus,
      attendance_pct: ov.attendance_pct ?? s.attendance_pct ?? null,
      backlog_count: backlogCount,
      year_back_triggered: isYearBackByRule,
      handoff_to_branch_hod: handoffToBranchHod,
      remarks: ov.remarks || (isYearBackByRule ? `Auto Year Back (${backlogCount} backlogs >= ${backlogThreshold})` : null),
    };
  });

  return { summary, items };
}

function createSemesterPromotionRouter(deps) {
  const express = require("express");
  const router = express.Router();
  const {
    loadStudentsForCohort,
    applyPromotionTransaction,
    writeAuditLog,
    scopeMiddleware,
  } = deps;

  const guards = typeof scopeMiddleware === "function" ? [scopeMiddleware] : [];

  router.post("/preview", ...guards, async (req, res, next) => {
    try {
      if (!req.scope?.isGlobal && !req.scope?.canPromoteSemester) {
        return res.status(403).json({ error: "Forbidden: semester promotion requires admin/director scope" });
      }
      const fromSemester = Number(req.body?.from_semester);
      if (!Number.isInteger(fromSemester) || fromSemester < 1 || fromSemester > 6) {
        return res.status(400).json({ error: "from_semester must be an integer between 1 and 6" });
      }

      const students = await loadStudentsForCohort({
        academic_session: req.body?.academic_session || "2026-27",
        from_semester: fromSemester,
        branch_code: req.body?.branch_code || null,
      });

      const plan = buildPromotionPlan(students, req.body);
      res.json({ dry_run: true, ...plan });
    } catch (err) {
      next(err);
    }
  });

  router.post("/execute", ...guards, async (req, res, next) => {
    try {
      if (!req.scope?.isGlobal && !req.scope?.canPromoteSemester) {
        return res.status(403).json({ error: "Forbidden: semester promotion requires admin/director scope" });
      }
      const fromSemester = Number(req.body?.from_semester);
      if (!Number.isInteger(fromSemester) || fromSemester < 1 || fromSemester > 6) {
        return res.status(400).json({ error: "from_semester must be an integer between 1 and 6" });
      }

      const academicSession = String(req.body?.academic_session || "2026-27");
      const branchCode = req.body?.branch_code || null;

      const students = await loadStudentsForCohort({
        academic_session: academicSession,
        from_semester: fromSemester,
        branch_code: branchCode,
      });

      const plan = buildPromotionPlan(students, req.body);
      const actorId = req.user?.id || req.user?.sub || req.user?.userId || req.auth?.id || req.auth?.sub || req.auth?.userId || "system";
      const result = await applyPromotionTransaction({
        actor_id: actorId,
        plan,
      });

      if (typeof writeAuditLog === "function") {
        await writeAuditLog({
        actor_id: actorId,
          action: "SEMESTER_PROMOTE",
          academic_session: academicSession,
          target_branch_code: branchCode,
          target_year: Math.ceil(fromSemester / 2),
          payload: plan.summary,
        });
      }

      res.json({ dry_run: false, summary: plan.summary, result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = {
  buildPromotionPlan,
  createSemesterPromotionRouter,
};