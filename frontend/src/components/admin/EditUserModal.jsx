import { useEffect, useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import AvailabilityHint from "../../components/AvailabilityHint";
import PhotoUploader from "../../components/PhotoUploader";

const FALLBACK_BRANCHES = [
  "Computer Science & Engineering (BTE Code-1695)",
  "Electrical Engineering (BTE Code-1695)",
  "Electronics & Communication Engineering (BTE Code-1634)",
  "Mechanical Engineering (BTE Code-1634)",
  "Civil Engineering (BTE Code-1695)",
  "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "Mechanical Engineering (Production) (BTE Code-1695)",
];

export default function EditUserModal({ user, onClose, onSaved, onPhotoChanged }) {
  const [branches, setBranches] = useState(FALLBACK_BRANCHES);
  const [form, setForm] = useState({
    fullName: user.fullName || user.full_name || "",
    loginId: user.loginId || user.login_id || "",
    email: user.email || "",
    phone: user.phone || "",
    department: user.department || "",
    designation: user.designation || "",
    qualification: user.qualification || "",
    employmentType: user.employmentType || user.employment_type || "Permanent",
    category: user.category || "",
    joiningDate: user.joiningDate || user.joining_date || "",
    address: user.address || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [taken, setTaken] = useState({});
  const mark = (field) => (available) => setTaken((t) => ({ ...t, [field]: available === false }));
  const hasDuplicate = Object.values(taken).some(Boolean);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get("/departments");
        const rows = Array.isArray(data) ? data : data?.departments;
        const names = Array.isArray(rows) ? rows.map((d) => d.name).filter(Boolean) : [];
        if (active && names.length > 0) setBranches(names);
      } catch (_) {}
    })();
    return () => { active = false; };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (hasDuplicate) {
      setError("Resolve duplicate Login ID, email, or mobile number before saving.");
      return;
    }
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
    <div
      className="erp-modal-backdrop"
      onClick={() => !loading && onClose?.()}
      role="dialog"
      aria-modal="true"
    >
      <div className="erp-modal erp-modal-md" style={{ maxHeight: "calc(100vh - 32px)", height: "calc(100vh - 32px)", display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Edit Account</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Update account contact info and staff/HR profile details. Role, password, and status are managed separately.
            </p>
          </div>
          <button
            type="button"
            className="erp-modal-close"
            aria-label="Close modal"
            onClick={() => !loading && onClose?.()}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}>
          <div className="erp-modal-body space-y-3" style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
            <div className="flex items-center gap-3 pb-1">
              <PhotoUploader
                userId={user.id}
                currentPhotoUrl={user.profilePhotoUrl || user.profile_photo_url}
                name={form.fullName || user.loginId}
                size={56}
                onUploaded={(url) => onPhotoChanged?.(url)}
              />
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                JPG, PNG or WebP, up to 2 MB.
              </div>
            </div>

            <input
              required
              placeholder="Full name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="glass-input"
            />

            <input
              required
              placeholder="Login ID"
              value={form.loginId}
              onChange={(e) => setForm({ ...form, loginId: e.target.value })}
              className="glass-input font-mono"
            />
            <AvailabilityHint
              field="loginId"
              value={form.loginId}
              original={user.loginId}
              excludeUserId={user.id}
              onResult={mark("loginId")}
            />

            <input
              required
              type="email"
              placeholder="email@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="glass-input"
            />
            <AvailabilityHint
              field="email"
              value={form.email}
              original={user.email}
              excludeUserId={user.id}
              onResult={mark("email")}
            />

            <input
              placeholder="Phone (optional)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="glass-input"
            />
            <AvailabilityHint
              field="phone"
              value={form.phone}
              original={user.phone}
              excludeUserId={user.id}
              onResult={mark("phone")}
            />

            <div className="pt-2 border-t space-y-3" style={{ borderColor: "var(--glass-border, rgba(148,163,184,0.25))" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Staff / HR Details
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs sm:col-span-2 min-w-0">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Department / Branch</span>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="glass-input"
                  >
                    <option value="">Not assigned</option>
                    {branches.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Designation</span>
                  <input
                    placeholder="e.g., Lecturer, HOD"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    className="glass-input"
                  />
                </label>

                <label className="block text-xs">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Qualification</span>
                  <input
                    placeholder="e.g., M.Tech / B.Tech"
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    className="glass-input"
                  />
                </label>

                <label className="block text-xs">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Employment Type</span>
                  <select
                    value={form.employmentType}
                    onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                    className="glass-input"
                  >
                    <option value="Permanent">Permanent</option>
                    <option value="Contract">Contract</option>
                    <option value="Visiting">Visiting</option>
                    <option value="Ad-hoc">Ad-hoc</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="glass-input"
                  >
                    <option value="">Not specified</option>
                    <option value="GEN">GEN</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="EWS">EWS</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Joining Date</span>
                  <input
                    type="date"
                    value={form.joiningDate}
                    onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                    className="glass-input"
                  />
                </label>
              </div>

              <label className="block text-xs">
                <span className="block mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Address (Optional)</span>
                <input
                  placeholder="e.g., Mathura, UP"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="glass-input"
                />
              </label>
            </div>

            {error && (
              <div className="erp-alert erp-alert-error text-xs">{error}</div>
            )}
          </div>

          <div className="erp-modal-footer" style={{ flexShrink: 0, gap: "10px" }}>
            <button
              type="button"
              className="glass-btn"
              style={{
                borderRadius: "10px",
                padding: "9px 18px",
                fontWeight: 600,
                border: "1px solid var(--glass-border, rgba(148, 163, 184, 0.45))",
                background: "var(--glass-bg, rgba(255, 255, 255, 0.78))",
                color: "var(--text-primary, #0f172a)",
              }}
              disabled={loading}
              onClick={() => onClose?.()}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="glass-btn glass-btn-primary"
              style={{
                borderRadius: "10px",
                padding: "9px 18px",
                fontWeight: 600,
                border: "1px solid rgba(37, 99, 235, 0.85)",
                background: "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
                color: "#ffffff",
                boxShadow: "0 6px 18px rgba(37, 99, 235, 0.28)",
              }}
              disabled={loading || hasDuplicate}
            >
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div></div>
        </form>
      </div>
    </div>
  );
}
