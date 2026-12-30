import { useState } from "react";
import api from "../api/client";
import PasswordInput from "../components/PasswordInput";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const RULES = [
  { key: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "lower", label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "upper", label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "number", label: "One number", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "One special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function ChangePassword() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const strength = RULES.filter((r) => r.test(newPassword)).length;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirm) {
      setError("New passwords do not match.");
      return;
    }
    if (strength < RULES.length) {
      setError("New password does not meet all requirements below.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/change-password", { currentPassword, newPassword });
      setSuccess(data.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (err) {
      setError(err.response?.data?.error || "Could not change password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md p-6">
      <div className="erp-card p-4 mb-4" data-role-chart="ChangePassword">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = [];
          if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>Waiting for live records...</p>;
          const bucketSize = Math.max(1, Math.ceil(rows.length / 6));
          const pts = [];
          for (let i = 0; i < rows.length && pts.length < 6; i += bucketSize) {
            const slice = rows.slice(i, i + bucketSize);
            const numeric = slice
              .map((r) => Number(r?.marksObtained ?? r?.marks ?? r?.score ?? r?.amount ?? NaN))
              .filter((n) => Number.isFinite(n));
            const val = numeric.length
              ? Math.round(numeric.reduce((a, b) => a + b, 0) / numeric.length)
              : slice.length;
            pts.push({ label: `#${i + 1}`, value: val });
          }
          return <ErpTrendChart points={pts} />;
        })()}
      </div>
      <div className="erp-card p-6">
        <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Change Password</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>Update your password. You'll stay signed in here, but other devices will be signed out.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Current Password</label>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>New Password</label>
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Confirm New Password</label>
            <PasswordInput
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <ul className="text-xs space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
            {RULES.map((r) => (
              <li key={r.key} className="flex items-center gap-2" style={{ color: r.test(newPassword) ? 'var(--success-text)' : 'var(--text-muted)' }}>
                <span style={{ fontSize: '12px' }}>{r.test(newPassword) ? 'âœ“' : 'â—‹'}</span>
                {r.label}
              </li>
            ))}
          </ul>

          {error && <p className="text-sm" style={{ color: 'var(--danger-text)' }}>{error}</p>}
          {success && <p className="text-sm" style={{ color: 'var(--success-text)' }}>{success}</p>}

          <button
            type="submit"
            disabled={loading}
            className="erp-btn erp-btn-primary w-full"
          >
            {loading ? "Updating..." : "Change Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
