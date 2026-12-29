import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { useAuth } from "../context/AuthContext";

function formatTimestamp(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
}

export default function ActiveSessionsCard() {
  const { logoutAllDevices } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [revokingId, setRevokingId] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/auth/sessions");
      setSessions(Array.isArray(data?.sessions) ? data.sessions : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load active sessions."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleRevoke(sessionId) {
    setRevokingId(sessionId);
    setError("");
    setMsg("");
    try {
      await api.delete(`/auth/sessions/${sessionId}`);
      setMsg("Device session revoked.");
      await loadSessions();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to revoke session."));
    } finally {
      setRevokingId(null);
    }
  }

  async function handleLogoutAll() {
    setSigningOutAll(true);
    setError("");
    try {
      await logoutAllDevices();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to sign out of all devices."));
      setSigningOutAll(false);
      setConfirmAll(false);
    }
  }

  return (
    <section className="erp-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
            Active Devices ({sessions.length})
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Review browsers and devices signed in to your account and revoke any you do not recognize.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSessions}
            disabled={loading || signingOutAll}
            className="erp-btn erp-btn-secondary text-xs"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          {!confirmAll ? (
            <button
              type="button"
              onClick={() => setConfirmAll(true)}
              disabled={sessions.length === 0 || signingOutAll}
              className="erp-btn erp-btn-secondary text-xs"
            >
              Sign Out All Devices
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLogoutAll}
                disabled={signingOutAll}
                className="erp-btn erp-btn-primary text-xs"
                aria-busy={signingOutAll}
              >
                {signingOutAll ? "Signing out..." : "Confirm Sign Out All"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAll(false)}
                disabled={signingOutAll}
                className="erp-btn erp-btn-secondary text-xs"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ color: "#b91c1c", border: "1px solid rgba(185,28,28,0.25)", background: "rgba(239,68,68,0.08)" }}>
          {error}
        </div>
      )}
      {msg && (
        <div className="text-xs px-3 py-2 rounded-lg" style={{ color: "#047857", border: "1px solid rgba(4,120,87,0.25)", background: "rgba(16,185,129,0.08)" }}>
          {msg}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs" style={{ color: "var(--text-secondary)", borderBottom: "1px solid var(--glass-surface-border)" }}>
              <th className="py-2 pr-3 font-medium">Device / Browser</th>
              <th className="py-2 pr-3 font-medium">IP Address</th>
              <th className="py-2 pr-3 font-medium">Last Active</th>
              <th className="py-2 pr-3 font-medium">Signed In</th>
              <th className="py-2 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && sessions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Loading active sessions...
                </td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-xs" style={{ color: "var(--text-secondary)" }}>
                  No active sessions found.
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid var(--glass-surface-border)" }}>
                  <td className="py-2.5 pr-3 text-xs max-w-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate" style={{ color: "var(--text-primary)" }} title={s.deviceInfo || ""}>
                        {s.deviceInfo || "Unknown device"}
                      </span>
                      {s.isCurrent && <span className="erp-badge erp-badge-info">This device</span>}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-xs whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
                    {s.ip || "-"}
                  </td>
                  <td className="py-2.5 pr-3 text-xs whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
                    {formatTimestamp(s.lastActivityAt)}
                  </td>
                  <td className="py-2.5 pr-3 text-xs whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
                    {formatTimestamp(s.createdAt)}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleRevoke(s.id)}
                      disabled={revokingId === s.id || signingOutAll}
                      className="erp-btn erp-btn-secondary text-xs"
                    >
                      {revokingId === s.id ? "Revoking..." : "Revoke"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}