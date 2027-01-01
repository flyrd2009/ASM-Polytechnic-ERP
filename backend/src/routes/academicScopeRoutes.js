function createAcademicScopeRouter(deps) {
  const express = require("express");
  const router = express.Router();
  const {
    listAssignments,
    upsertAssignment,
    deactivateAssignment,
    writeAuditLog,
    scopeMiddleware,
  } = deps;

  const guards = typeof scopeMiddleware === "function" ? [scopeMiddleware] : [];

  function canTargetAssignment(scope, payload) {
    if (scope?.isGlobal) return true;
    if (!scope?.canManageMapping) return false;

    const scopeType = String(payload.scope_type || "");
    const yearNum = Number(payload.year_num || 0);
    const branchCode = payload.branch_code || null;

    if (scopeType === "FIRST_YEAR_HOD") {
      return scope.firstYearAllBranches && yearNum === 1;
    }
    if (!branchCode) return false;
    return Array.isArray(scope.allowedBranches) && scope.allowedBranches.includes(branchCode);
  }

  router.get("/assignments", ...guards, async (req, res, next) => {
    try {
      const session = String(req.query.academic_session || "2026-27");
      const rows = await listAssignments(session, req.scope);
      res.json({ academic_session: session, assignments: rows });
    } catch (err) {
      next(err);
    }
  });

  router.post("/assignments", ...guards, async (req, res, next) => {
    try {
      if (!canTargetAssignment(req.scope, req.body || {})) {
        return res.status(403).json({ error: "Forbidden: assignment out of authorized branch/year scope" });
      }
      const actorId = req.user?.id || req.user?.sub || req.user?.userId || req.auth?.id || req.auth?.sub || req.auth?.userId || "system";
      const saved = await upsertAssignment(req.body, actorId);
      if (typeof writeAuditLog === "function") {
        await writeAuditLog({
          actor_id: actorId,
          action: "SCOPE_ASSIGN",
          academic_session: String(req.body.academic_session || "2026-27"),
          target_branch_code: req.body.branch_code || null,
          target_year: req.body.year_num ? Number(req.body.year_num) : null,
          payload: req.body,
        });
      }
      res.status(201).json({ assignment: saved });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/assignments/:id", ...guards, async (req, res, next) => {
    try {
      if (!req.scope?.canManageMapping) {
        return res.status(403).json({ error: "Forbidden: mapping management required" });
      }
      const id = Number(req.params.id);
      const actorId = req.user?.id || req.user?.sub || req.user?.userId || req.auth?.id || req.auth?.sub || req.auth?.userId || "system";
      const existing = await deactivateAssignment(id, req.scope, actorId);
      if (!existing) {
        return res.status(404).json({ error: "Assignment not found or outside scope" });
      }
      if (typeof writeAuditLog === "function") {
        await writeAuditLog({
          actor_id: actorId,
          action: "SCOPE_REVOKE",
          academic_session: existing.academic_session || "2026-27",
          target_branch_code: existing.branch_code || null,
          target_year: existing.year_num || null,
          payload: { id },
        });
      }
      res.json({ deactivated: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createAcademicScopeRouter };