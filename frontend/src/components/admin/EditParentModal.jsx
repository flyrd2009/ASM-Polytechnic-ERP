import { useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";

export default function EditParentModal({ parent, onClose, onSaved }) {
  const [form, setForm] = useState({
    fullName: parent.fullName || "",
    phone: parent.phone || "",
    email: parent.email || "",
    alternatePhone: parent.alternatePhone || "",
    address: parent.address || "",
    occupation: parent.occupation || "",
    relationToStudent: parent.relationToStudent || "Parent",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.patch(`/parents/${parent.id}`, form);
      onSaved(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save changes.") || "Could not save changes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="erp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="edit-parent-title">
      <div className="erp-modal erp-modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="edit-parent-title" className="erp-modal-title">Edit Parent</h2>
          <button onClick={onClose} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          <form onSubmit={handleSubmit} className="space-y-3">
            <input required placeholder="Full Name" value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="glass-input" />
            <input required placeholder="Phone" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="glass-input" />
            <input type="email" placeholder="email@example.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="glass-input" />
            <input placeholder="Alternate Phone" value={form.alternatePhone}
              onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
              className="glass-input" />
            <textarea placeholder="Address" value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="glass-input"
              rows={2} />
            <input placeholder="Occupation" value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
              className="glass-input" />
            <select value={form.relationToStudent} onChange={(e) => setForm({ ...form, relationToStudent: e.target.value })}
              className="glass-input">
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
              <option value="Other">Other</option>
            </select>

            {error && (
              <div className="erp-alert erp-alert-danger" role="alert">
                <span className="erp-alert-icon">⚠</span>
                <div className="erp-alert-content">
                  <div className="erp-alert-message">{error}</div>
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="submit" disabled={loading}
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