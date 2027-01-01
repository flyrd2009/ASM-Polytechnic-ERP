import { useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import AvailabilityHint from "../../components/AvailabilityHint";
import { ASM_BRANCH_NAMES as BRANCHES } from "../../constants/branches";

const ROLES = ["admin", "faculty", "student", "parent", "accounts", "library"];

export default function CreateUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ loginId: "", email: "", fullName: "", role: "student", phone: "" });
  const [profile, setProfile] = useState({ enrollmentNo: "", branch: "", batchYear: new Date().getFullYear(), currentSemester: 1 });
  const [includeProfile, setIncludeProfile] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [taken, setTaken] = useState({});
  const [createdCreds, setCreatedCreds] = useState(null); // ERP_CREDENTIAL_CARD
  const [copied, setCopied] = useState(false);
  const mark = (field) => (available) => setTaken((t) => ({ ...t, [field]: available === false }));
  const hasDuplicate = Object.values(taken).some(Boolean);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = { ...form };
      if (form.role === "student" && includeProfile) {
        payload.studentProfile = profile;
      }
      const { data } = await api.post("/admin/users", payload);
      onCreated(`${data.message} (temp password: ${data.tempPassword})`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create user.") || "Could not create user.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="erp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="create-user-title">
      <div className="erp-modal erp-modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="create-user-title" className="erp-modal-title">Add User</h2>
          <button onClick={onClose} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          {createdCreds ? (
            <div className="space-y-4">
              <div className={`erp-alert ${createdCreds.mailSent === false ? "erp-alert-warning" : "erp-alert-success"}`} role="status">
                <div className="erp-alert-content">
                  <div className="erp-alert-message">{createdCreds.message}</div>
                  {createdCreds.mailError && <div className="text-xs mt-1 opacity-80">{createdCreds.mailError}</div>}
                </div>
              </div>
              <div className="erp-card-outlined p-3 space-y-2 text-sm">
                <div><strong>Login ID:</strong> <span className="font-mono">{createdCreds.loginId}</span></div>
                <div><strong>Email:</strong> {createdCreds.email}</div>
                <div><strong>Temporary Password:</strong> {createdCreds.tempPassword ? <span className="font-mono">{createdCreds.tempPassword}</span> : <span style={{ color: "var(--text-muted)" }}>Not returned by server</span>}</div>
              </div>
              <div className="flex gap-2">
                <button type="button" className="erp-btn erp-btn-primary flex-1" style={{ color: "white" }} onClick={async () => {
                  const text = `Login ID: ${createdCreds.loginId}\nEmail: ${createdCreds.email}${createdCreds.tempPassword ? `\nTemporary Password: ${createdCreds.tempPassword}` : ""}`;
                  try { await navigator.clipboard.writeText(text); setCopied(true); } catch {}
                }}>{copied ? "Copied" : "Copy Credentials"}</button>
                <button type="button" className="erp-btn erp-btn-secondary flex-1" onClick={onClose}>Done</button>
              </div>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Full name" value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="glass-input" />
            <input required placeholder="Login ID (enrollment no. / employee ID)" value={form.loginId}
              onChange={(e) => setForm({ ...form, loginId: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="loginId" value={form.loginId} onResult={mark("loginId")} />
            <input required type="email" placeholder="email@example.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="email" value={form.email} onResult={mark("email")} />
            <input placeholder="Phone (optional)" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="phone" value={form.phone} onResult={mark("phone")} />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="glass-input">
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>

            {form.role === "student" && (
              <div className="erp-card-outlined p-3 space-y-2">
                <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={includeProfile} onChange={(e) => setIncludeProfile(e.target.checked)} className="w-4 h-4 text-[var(--brand-primary)] border-[var(--glass-surface-border)] rounded focus:ring-[var(--brand-primary)]" />
                  Also set up their academic profile now (recommended)
                </label>

                {includeProfile && (
                  <>
                    <input required placeholder="Enrollment No." value={profile.enrollmentNo}
                      onChange={(e) => setProfile({ ...profile, enrollmentNo: e.target.value })}
                      className="glass-input" />
                    <AvailabilityHint field="enrollmentNo" value={profile.enrollmentNo} onResult={mark("enrollmentNo")} />
                    <select value={profile.branch} onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
                      className="glass-input">
                      <option value="">Select Branch</option>
                      {BRANCHES.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
                    </select>
                    <div className="flex gap-2">
                      <input required type="number" placeholder="Batch year" value={profile.batchYear}
                        onChange={(e) => setProfile({ ...profile, batchYear: Number(e.target.value) })}
                        className="glass-input flex-1" />
                      <input required type="number" min="1" max="8" placeholder="Semester" value={profile.currentSemester}
                        onChange={(e) => setProfile({ ...profile, currentSemester: Number(e.target.value) })}
                        className="glass-input flex-1" />
                    </div>
                  </>
                )}
              </div>
            )}

            {error && (
              <div className="erp-alert erp-alert-danger" role="alert">
                <span className="erp-alert-icon">⚠</span>
                <div className="erp-alert-content">
                  <div className="erp-alert-message">{error}</div>
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="submit" disabled={loading || hasDuplicate}
                className="erp-btn erp-btn-primary flex-1" style={{ color: 'white' }}>
                {loading ? "Creating..." : "Create"}
              </button>
              <button type="button" onClick={onClose}
                className="erp-btn erp-btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}