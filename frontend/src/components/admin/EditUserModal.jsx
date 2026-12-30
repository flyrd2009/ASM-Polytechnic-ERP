import { useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import AvailabilityHint from "../../components/AvailabilityHint";
import PhotoUploader from "../../components/PhotoUploader";

export default function EditUserModal({ user, onClose, onSaved, onPhotoChanged }) {
  const [form, setForm] = useState({
    fullName: user.fullName || "",
    loginId: user.loginId || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [taken, setTaken] = useState({});
  const mark = (field) => (available) => setTaken((t) => ({ ...t, [field]: available === false }));
  const hasDuplicate = Object.values(taken).some(Boolean);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.patch(`/admin/users/${user.id}`, form);
      onSaved(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save changes.") || "Could not save changes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="erp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
      <div className="erp-modal erp-modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="edit-user-title" className="erp-modal-title">Edit Account</h2>
          <button onClick={onClose} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
            Fix a typo in this account's details. Role, password, and status are managed separately.
          </p>
          <div className="mb-4 pb-4" style={{ borderBottom: '1px solid var(--glass-surface-border)' }}>
            <PhotoUploader
              endpoint={`/admin/users/${user.id}/photo`}
              currentUrl={user.photoUrl}
              name={user.fullName}
              onUploaded={() => onPhotoChanged?.()}
            />
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Full name" value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="glass-input" />
            <input required placeholder="Login ID" value={form.loginId}
              onChange={(e) => setForm({ ...form, loginId: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="loginId" value={form.loginId} original={user.loginId} excludeUserId={user.id} onResult={mark("loginId")} />
            <input required type="email" placeholder="email@example.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="email" value={form.email} original={user.email} excludeUserId={user.id} onResult={mark("email")} />
            <input placeholder="Phone (optional)" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="phone" value={form.phone} original={user.phone} excludeUserId={user.id} onResult={mark("phone")} />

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
                {loading ? "Saving..." : "Save changes"}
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