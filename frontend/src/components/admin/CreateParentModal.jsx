import { useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";

export default function CreateParentModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    alternatePhone: "",
    address: "",
    occupation: "",
    relationToStudent: "Father",
    loginId: "",
    studentIds: "",
    studentProfiles: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = { ...form };
      // Parse optional student IDs (comma-separated)
      if (form.studentIds) {
        payload.studentIds = form.studentIds.split(",").map(s => s.trim()).filter(Boolean);
      }
      // Parse student profiles JSON
      if (form.studentProfiles) {
        try {
          payload.studentProfiles = JSON.parse(form.studentProfiles);
        } catch {
          setError("Invalid JSON in student profiles");
          setLoading(false);
          return;
        }
      }
      const { data } = await api.post("/parents", payload);
      onCreated(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create parent.") || "Could not create parent.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="erp-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="create-parent-title">
      <div className="erp-modal erp-modal-lg my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <h2 id="create-parent-title" className="erp-modal-title">Add Parent</h2>
          <button onClick={onClose} className="erp-modal-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div className="erp-modal-body">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Full Name" value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="glass-input" />
              <input required placeholder="Phone (WhatsApp)" value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="glass-input" />
              <input required placeholder="Login ID" value={form.loginId}
                onChange={(e) => setForm({ ...form, loginId: e.target.value })}
                className="glass-input" />
              <input type="email" placeholder="email@example.com" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="glass-input" />
              <input placeholder="Alternate Phone" value={form.alternatePhone}
                onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
                className="glass-input" />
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
            </div>
            <textarea placeholder="Address (optional)" value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="glass-input"
              rows={2} />
            <div className="erp-card-outlined p-3">
              <h4 className="text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Link Existing Students (optional)</h4>
              <textarea placeholder="Comma-separated student UUIDs" value={form.studentIds}
                onChange={(e) => setForm({ ...form, studentIds: e.target.value })}
                className="glass-input font-mono text-xs"
                rows={2} />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Find student UUIDs from Student Management.</p>
            </div>
            <div className="erp-card-outlined p-3">
              <h4 className="text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>Create New Student Profiles (optional)</h4>
              <textarea placeholder='[{"enrollmentNo":"2024CE001","branch":"Computer Engineering","batchYear":2024,"currentSemester":1,"guardianName":"Parent Name"}]'
                value={form.studentProfiles}
                onChange={(e) => setForm({ ...form, studentProfiles: e.target.value })}
                className="glass-input font-mono text-xs"
                rows={3} />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>JSON array of student profiles. Required fields: enrollmentNo, branch, batchYear.</p>
            </div>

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