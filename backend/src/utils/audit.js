const { AuditLog } = require("../models");

function getClientIp(req) {
  return String(req?.headers?.["x-forwarded-for"] || req?.ip || req?.socket?.remoteAddress || "")
    .split(",")[0]
    .trim()
    .slice(0, 95);
}

const HIDDEN_KEY_RE = /password|token|secret|hash|otp|authorization|cookie/i;

function scrubObject(val, depth = 0) {
  if (depth > 3 || val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.slice(0, 50).map((item) => scrubObject(item, depth + 1));
  if (typeof val !== "object") return val;
  const clean = {};
  for (const [k, v] of Object.entries(val)) {
    clean[k] = HIDDEN_KEY_RE.test(k) ? "[REDACTED]" : scrubObject(v, depth + 1);
  }
  return clean;
}

function sanitizeDetails(details, { actorName, actorDepartment, before, after, reason } = {}) {
  const payload = {};
  if (details && typeof details === "object") Object.assign(payload, scrubObject(details));
  if (actorName) payload._actorName = actorName;
  if (actorDepartment) payload._actorDepartment = actorDepartment;
  if (reason) payload._reason = String(reason).slice(0, 400);
  if (before !== undefined && before !== null) payload._before = scrubObject(before);
  if (after !== undefined && after !== null) payload._after = scrubObject(after);
  if (Object.keys(payload).length === 0) return null;
  try {
    return JSON.stringify(payload).slice(0, 8000);
  } catch {
    return null;
  }
}

async function logAudit(req, { action, resource, resourceId = null, details = null, before = null, after = null, reason = null } = {}) {
  try {
    if (!AuditLog || !action || !resource) return;
    await AuditLog.create({
      actorId: req?.user?.sub || null,
      actorLoginId: req?.user?.loginId || null,
      actorRole: req?.user?.role ? String(req.user.role).toLowerCase() : null,
      actorSubRole: req?.user?.subRole ? String(req.user.subRole).toLowerCase() : null,
      action: String(action).slice(0, 118),
      resource: String(resource).slice(0, 78),
      resourceId: resourceId ? String(resourceId).slice(0, 118) : null,
      detailsJson: sanitizeDetails(details, {
        actorName: req?.user?.fullName || null,
        actorDepartment: req?.user?.department || null,
        before,
        after,
        reason,
      }),
      ip: getClientIp(req) || null,
      userAgent: String(req?.headers?.["user-agent"] || "").slice(0, 390) || null,
    });
  } catch {
    // Non-blocking audit logging
  }
}

function auditMiddleware(action, resource, idParam = "id") {
  return (req, res, next) => {
    res.on("finish", () => {
      if (res.statusCode < 400) {
        logAudit(req, {
          action,
          resource,
          resourceId: (idParam && req.params?.[idParam]) || null,
          details: { method: req.method, path: req.originalUrl, statusCode: res.statusCode },
        });
      }
    });
    return next();
  };
}

module.exports = { logAudit, auditMiddleware };
