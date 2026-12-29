import AdminIntegrationsPanel from "../../components/AdminIntegrationsPanel";
import { useState, useEffect, useCallback } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../../hooks/useRealtimeSync";

const ROLES = ["admin", "faculty", "student", "parent", "accounts", "library"];

export default function AdminSecurity() {
  const [settings, setSettings] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    try {
      const [secRes, sessRes] = await Promise.all([
        api.get("/admin/security-settings"),
        api.get("/auth/sessions").catch(() => ({ data: { sessions: [] } })),
      ]);
      const fetched = secRes.data?.settings || [];
      const merged = ROLES.map((role) => {
        const found = fetched.find((s) => s.role === role);
        return (
          found || {
            role,
            maxFailedAttempts: 5,
            lockoutMinutes: 15,
            sessionTimeoutMinutes: 60,
            singleSessionEnforced: false,
          }
        );
      });
      setSettings(merged);
      setSessions(sessRes.data?.sessions || []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load security settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  useRealtimeSync(["SecuritySetting"], loadSecurity);

  function updateField(role, field, value) {
    setSettings((prev) =>
      prev.map((s) => (s.role === role ? { ...s, [field]: value } : s))
    );
  }

  async function handleSaveRole(row) {
    setSavingRole(row.role);
    setMsg("");
    setError("");
    try {
      await api.patch(`/admin/security-settings/${row.role}`, {
        maxFailedAttempts: Number(row.maxFailedAttempts),
        lockoutMinutes: Number(row.lockoutMinutes),
        sessionTimeoutMinutes: Number(row.sessionTimeoutMinutes),
        singleSessionEnforced: Boolean(row.singleSessionEnforced),
      });
      setMsg(`Security policy updated for ${row.role.toUpperCase()} in real time.`);
      notifyLocalTabs("SecuritySetting");
      loadSecurity();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save security policy."));
    } finally {
      setSavingRole("");
    }
  }

  async function handleRevokeSession(sessionId) {
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      setMsg("Session revoked.");
      loadSecurity();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to revoke session."));
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          Security &amp; Access Policies
        </h1>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Configure role-based lockout thresholds, idle session timeouts, and single-device enforcement
        </p>
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info">
          <span>✓</span>
          <div>{msg}</div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger">
          <span>⚠</span>
          <div>{error}</div>
        </div>
      )}

      <div className="erp-card">
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Max Failed Attempts</th>
                <th>Lockout (Minutes)</th>
                <th>Session Timeout (Min)</th>
                <th>Single Session Only</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="erp-table-empty">
                    Loading security settings...
                  </td>
                </tr>
              ) : (
                settings.map((row) => (
                  <tr key={row.role}>
                    <td className="font-semibold capitalize">{row.role}</td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={row.maxFailedAttempts}
                        onChange={(e) => updateField(row.role, "maxFailedAttempts", e.target.value)}
                        className="glass-input w-24"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={1440}
                        value={row.lockoutMinutes}
                        onChange={(e) => updateField(row.role, "lockoutMinutes", e.target.value)}
                        className="glass-input w-28"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={5}
                        max={1440}
                        value={row.sessionTimeoutMinutes}
                        onChange={(e) => updateField(row.role, "sessionTimeoutMinutes", e.target.value)}
                        className="glass-input w-28"
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={Boolean(row.singleSessionEnforced)}
                        onChange={(e) => updateField(row.role, "singleSessionEnforced", e.target.checked)}
                        className="w-4 h-4"
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={savingRole === row.role}
                        onClick={() => handleSaveRole(row)}
                        className="erp-btn erp-btn-primary erp-btn-sm"
                      >
                        {savingRole === row.role ? "Saving..." : "Save Policy"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Admin Sessions */}
      <div className="erp-card p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
          Your Active Sessions ({sessions.length})
        </h2>
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Device / Browser</th>
                <th>IP Address</th>
                <th>Last Active</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="erp-table-empty">
                    No active sessions listed.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="text-xs max-w-md truncate">{s.deviceInfo}</td>
                    <td className="font-mono text-xs">{s.ip}</td>
                    <td className="text-xs">{new Date(s.lastActivityAt).toLocaleString()}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(s.id)}
                        className="text-xs hover:underline"
                        style={{ color: "var(--danger-text)" }}
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <AdminIntegrationsPanel />
    </div>
  );
}