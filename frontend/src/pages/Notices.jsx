import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect } from "react";
import { useFeedback } from "../components/FeedbackProvider";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import YearBranchSemesterPicker from "../components/YearBranchSemesterPicker";
import { subscribeToPush, unsubscribeFromPush } from "../utils/pushClient";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const CATEGORIES = [
  { value: "general", label: "General", badge: "erp-badge-primary" },
  { value: "academic", label: "Academic", badge: "erp-badge-info" },
  { value: "examination", label: "Examination", badge: "erp-badge-primary" },
  { value: "fees", label: "Fees", badge: "erp-badge-danger" },
  { value: "event", label: "Event", badge: "erp-badge-success" },
];

function getCategoryBadge(category) {
  const cat = CATEGORIES.find((c) => c.value === category);
  return cat?.
badge || "erp-badge-primary";
}

export default function Notices() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user, getNotices, createNotice, deleteNotice } = useAuth();
  const { confirmDialog } = useFeedback();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    body: "",
    category: "general",
    targetRole: "all",
    targetYear: "",
    targetBranch: "",
    targetSemester: "",
  });
  const [pushEnabled, setPushEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );
  const [pushBusy, setPushBusy] = useState(false);

  async function handleTogglePush() {
    setPushBusy(true);
    try {
      if (pushEnabled) {
        await unsubscribeFromPush();
        setPushEnabled(false);
      } else {
        await subscribeToPush();
        setPushEnabled(true);
      }
    } catch (e) {
      setError(e?.message || "Could not update push notification settings.");
    } finally {
      setPushBusy(false);
    }
  }
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    fetchNotices();
  }, []);

  async function fetchNotices() {
    setLoading(true);
    setError("");
    try {
      const data = await getNotices();
      setNotices(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load notices."));
    } finally {
      setLoading(false);
    }
  }

  async function handlePostNotice(e) {
    e.preventDefault();
    setFormLoading(true);
    setError("");
    try {
      await createNotice(formData);
      setFormData({ title: "", body: "", category: "general", targetRole: "all", targetYear: "", targetBranch: "", targetSemester: "" });
      setShowForm(false);
      await fetchNotices();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to post notice."));
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete(id) {
    if (!(await confirmDialog({ title: "Please Confirm", message: "Are you sure you want to delete this notice?", confirmText: "Confirm", danger: true }))) return;
    try {
      await deleteNotice(id);
      await fetchNotices();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete notice."));
    }
  }

  const isAdminOrFaculty = user?.role === "admin" || user?.role === "faculty";

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="erp-card p-4 mb-4" data-role-chart="Notices">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = Array.isArray(notices) ? notices : [];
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search notices..." className="mb-3" />
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>Notices &amp; Circulars</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Latest updates and official announcements from the administration</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePush}
            disabled={pushBusy}
            className="erp-btn erp-btn-secondary text-sm"
            title="Receive browser push alerts for new notices"
          >
            {pushBusy ? "Updating..." : pushEnabled ? "Push Alerts: On" : "Enable Push Alerts"}
          </button>
          {isAdminOrFaculty && (
          <button
            onClick={() => setShowForm(!showForm)}
            className={`erp-btn ${showForm ? "erp-btn-secondary" : "erp-btn-primary"}`}
          >
            {showForm ? "Cancel" : <><span className="text-base">➕</span> Post New Notice</>}
          </button>
        )}
        </div>
      </div>

      {showForm && (
        <div className="erp-card-elevated p-6 space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <span className="stat-icon-backdrop blue">📢</span>
            Create Official Notice
          </h2>
          <form onSubmit={handlePostNotice} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="notice-title" className="erp-label required">Notice Title</label>
                <input
                  id="notice-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="glass-input"
                  placeholder="e.g., Final Semester Examination Dates"
                  required
                />
              </div>
              <div>
                <label htmlFor="notice-category" className="erp-label required">Category</label>
                <select
                  id="notice-category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="glass-input"
                >
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="notice-target" className="erp-label required">Target Audience</label>
              <select
                id="notice-target"
                value={formData.targetRole}
                onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                className="glass-input"
              >
                <option value="all">All Users</option>
                <option value="student">Students Only</option>
                <option value="faculty">Faculty Only</option>
                <option value="parent">Parents Only</option>
              </select>
            </div>
              <div className="md:col-span-2">
                <YearBranchSemesterPicker
                  year={formData.targetYear}
                  branch={formData.targetBranch}
                  semester={formData.targetSemester ? Number(formData.targetSemester) : ""}
                  includeAllOption={true}
                  onChange={({ year, branch, semester }) =>
                    setFormData((prev) => ({
                      ...prev,
                      targetYear: year || "",
                      targetBranch: branch || "",
                      targetSemester: semester ? String(semester) : "",
                    }))
                  }
                />
              </div>

            <div>
              <label htmlFor="notice-body" className="erp-label required">Detailed Content</label>
              <textarea
                id="notice-body"
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                className="glass-input"
                style={{ minHeight: '120px', resize: 'vertical' }}
                placeholder="Provide all necessary details, dates, and instructions..."
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-2" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="button" onClick={() => setShowForm(false)} className="erp-btn erp-btn-secondary">Discard</button>
              <button type="submit" disabled={formLoading} className="erp-btn erp-btn-primary" aria-busy={formLoading}>
                {formLoading ? "Posting..." : "Publish Notice"}
              </button>
            </div>
          </form>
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

      {loading ? (
        <div className="erp-card p-10 text-center">
          <div className="spinner mx-auto" style={{ borderColor: 'var(--brand-primary) transparent var(--brand-primary) transparent', width: '32px', height: '32px', borderWidth: '3px' }} />
          <p className="mt-3 text-sm" style={{ color: 'var(--text-muted)' }}>Loading official circulars...</p>
        </div>
      ) : notices.length === 0 ? (
        <div className="erp-card p-12 text-center">
          <div className="text-5xl mb-4">📢</div>
          <h3 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>No notices available</h3>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Check back later for updates from the administration.</p>
        </div>
      ) : (
        <div className="grid gap-5">
          {notices.map((notice) => (
            <div key={notice.id} className="erp-card p-6 group relative overflow-hidden">
              <div className="absolute top-0 left-0 h-full w-1 transition-colors" style={{ background: 'var(--glass-surface-border)', borderColor: 'var(--glass-surface-border)' }} onMouseEnter={(e) => e.target.style.background = 'var(--brand-primary)'} onMouseLeave={(e) => e.target.style.background = 'var(--glass-surface-border)'} />
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <span className={`erp-badge ${getCategoryBadge(notice.category)}`}>{notice.category}</span>
                    <span className="erp-badge erp-badge-info">Target: {notice.targetRole}</span>
                      {notice.targetYear && <span className="erp-badge erp-badge-neutral">{notice.targetYear}</span>}
                      {notice.targetBranch && <span className="erp-badge erp-badge-neutral">{notice.targetBranch}</span>}
                      {notice.targetSemester && <span className="erp-badge erp-badge-neutral">Sem {notice.targetSemester}</span>}
                  </div>
                  <h3 className="text-xl font-bold group-hover:text-[var(--brand-primary)] transition-colors" style={{ color: 'var(--text-primary)' }}>{notice.title}</h3>
                </div>
                {isAdminOrFaculty && (
                  <button
                    onClick={() => handleDelete(notice.id)}
                    className="erp-btn erp-btn-ghost erp-btn-sm"
                    title="Delete Notice"
                    aria-label="Delete notice"
                    style={{ color: 'var(--danger-text)' }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                )}
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap mb-5" style={{ color: 'var(--text-secondary)' }}>{notice.body}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span className="flex items-center gap-1">
                    <span className="text-sm">👤</span>
                    <span>{notice.creator?.fullName || "Administration"}</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <span className="text-sm">📅</span>
                    <span>{new Date(notice.createdAt).toLocaleDateString()}</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
