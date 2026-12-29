import { useState, useEffect, useCallback } from "react";
import api from "../api/client";

export default function ShareAccessCard() {
  const [label, setLabel] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [inactivityMinutes, setInactivityMinutes] = useState(15);
  const [creating, setCreating] = useState(false);
  const [generated, setGenerated] = useState(null);
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState("");

  const loadCodes = useCallback(async () => {
    try {
      const { data } = await api.get("/access-codes");
      setCodes(data?.codes || []);
    } catch {
      // ignore load error
    }
  }, []);

  useEffect(() => {
    loadCodes();
  }, [loadCodes]);

  async function handleGenerate(e) {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const { data } = await api.post("/access-codes", {
        label: label.trim() || "Temporary access",
        durationMinutes: Number(durationMinutes) || 30,
        inactivityMinutes: Number(inactivityMinutes) || 15,
      });
      setGenerated(data);
      setLabel("");
      loadCodes();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to generate access code.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id) {
    try {
      await api.delete(`/access-codes/${id}`);
      loadCodes();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to revoke code.");
    }
  }

  async function handleForceLogoutAll() {
    if (!window.confirm("Force logout all devices and revoke all active access codes?")) return;
    setError("");
    try {
      let csrfToken;
      try {
        const csrfRes = await api.get("/csrf");
        csrfToken = csrfRes?.data?.csrfToken;
      } catch {}
      await api.post(
        "/access-codes/force-logout-all",
        {},
        csrfToken ? { headers: { "X-CSRF-Token": csrfToken } } : undefined
      );
      try {
        sessionStorage.removeItem("erp_active_session");
        sessionStorage.removeItem("accessToken");
        localStorage.removeItem("accessToken");
      } catch {}
      window.location.replace("/login");
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to force logout all devices.");
    }
  }

  return (
    <div className="erp-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Share Temporary Access
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Generate a time-limited code so someone on another computer can access your account without your password.
          </p>
        </div>
        <button
          type="button"
          onClick={handleForceLogoutAll}
          className="erp-btn erp-btn-sm text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer"
          style={{
            background: "var(--danger-bg)",
            color: "var(--danger-text)",
            borderColor: "var(--danger-border, rgba(220,38,38,0.3))",
          }}
        >
          Force Logout All Devices
        </button>
      </div>

      {error && (
        <div className="text-xs p-2.5 rounded-lg" style={{ background: "var(--danger-bg)", color: "var(--danger-text)" }}>
          {error}
        </div>
      )}

      <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Label (optional)</label>
          <input
            type="text"
            className="glass-input w-full"
            placeholder="e.g. Lab PC / Helper"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
          />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Access (mins)</label>
          <input
            type="number"
            min={1}
            max={1440}
            className="glass-input w-full"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs mb-1" style={{ color: "var(--text-secondary)" }}>Idle Timeout (mins)</label>
          <input
            type="number"
            min={1}
            max={120}
            className="glass-input w-full"
            value={inactivityMinutes}
            onChange={(e) => setInactivityMinutes(e.target.value)}
          />
        </div>
        <div className="sm:col-span-4">
          <button type="submit" disabled={creating} className="erp-btn erp-btn-primary erp-btn-sm">
            {creating ? "Generating..." : "Generate Access Code"}
          </button>
        </div>
      </form>

      {generated && (
        <div
          className="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3"
          style={{ background: "var(--info-bg)", borderColor: "var(--info-border)" }}
        >
          <div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>Share this code (shown once only):</p>
            <p className="font-mono text-2xl font-bold tracking-widest mt-1" style={{ color: "var(--brand-primary)" }}>
              {generated.accessCode}
            </p>
            <p className="text-[11px] mt-1" style={{ color: "var(--text-muted)" }}>
              Expires at {new Date(generated.expiresAt).toLocaleString()} • Idle timeout: {generated.inactivityMinutes}m
            </p>
          </div>
          <button
            type="button"
            className="erp-btn erp-btn-secondary erp-btn-sm"
            onClick={() => navigator.clipboard?.writeText(generated.accessCode)}
          >
            Copy Code
          </button>
        </div>
      )}

      {codes.length > 0 && (
        <div className="space-y-2 pt-2">
          <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>Recent Codes</p>
          {codes.map((c) => {
            const isRevoked = Boolean(c.revoked_at);
            const isExpired = new Date(c.expires_at) <= new Date();
            const status = isRevoked ? "Revoked" : isExpired ? "Expired" : "Active";
            return (
              <div
                key={c.id}
                className="erp-card-outlined p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-medium" style={{ color: "var(--text-primary)" }}>{c.label || "Temporary access"}</span>
                  <span className="ml-2" style={{ color: "var(--text-muted)" }}>
                    {c.duration_minutes}m access • {c.inactivity_minutes}m idle
                  </span>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Expires: {new Date(c.expires_at).toLocaleString()} {c.used_at ? "• Used" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`erp-badge ${status === "Active" ? "erp-badge-success" : "erp-badge-neutral"}`}>
                    {status}
                  </span>
                  {status === "Active" && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(c.id)}
                      className="text-xs hover:underline font-medium"
                      style={{ color: "var(--danger-text)" }}
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}