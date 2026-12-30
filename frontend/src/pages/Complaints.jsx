import { useState, useEffect, useCallback, useMemo } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

const DEFAULT_CATEGORIES = [
  "Academic",
  "Attendance",
  "Fees",
  "Library",
  "Examination",
  "Infrastructure",
  "Hostel / Transport",
  "Discipline / Conduct",
  "Portal / Technical",
  "Other",
];

const PRIORITIES = ["low", "medium", "high", "urgent"];
const STATUSES = ["open", "in_progress", "resolved", "rejected", "closed", "withdrawn"];
const ADMIN_STATUSES = ["open", "in_progress", "resolved", "rejected", "closed"];

function csvCell(val) {
  let s = String(val == null ? "" : val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function formatDateTime(val) {
  if (!val) return "-";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(val);
  }
}

function resolveFileUrl(fileUrl) {
  if (!fileUrl) return "";
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  if (!fileUrl.startsWith("/uploads/")) return "";
  const base = String(api?.defaults?.baseURL || "").replace(/\/api\/?$/, "");
  return base ? base + fileUrl : fileUrl;
}

function statusPillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "resolved") return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  if (s === "in_progress") return { background: "rgba(59, 130, 246, 0.16)", color: "#2563eb" };
  if (s === "rejected") return { background: "rgba(239, 68, 68, 0.16)", color: "#ef4444" };
  if (s === "closed" || s === "withdrawn") return { background: "rgba(100, 116, 139, 0.18)", color: "#64748b" };
  return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
}

function priorityPillStyle(priority) {
  const p = String(priority || "").toLowerCase();
  if (p === "urgent") return { background: "rgba(239, 68, 68, 0.16)", color: "#ef4444" };
  if (p === "high") return { background: "rgba(249, 115, 22, 0.16)", color: "#ea580c" };
  if (p === "low") return { background: "rgba(100, 116, 139, 0.16)", color: "#64748b" };
  return { background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" };
}

function formatStatusLabel(s) {
  return String(s || "").replace(/_/g, " ");
}

function emptyForm(categories) {
  return {
    category: categories[0] || "Academic",
    priority: "medium",
    studentId: "",
    subject: "",

description: "",
  };
}

export default function Complaints() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { user } = useAuth();
  const role = String(user?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const canSubmit = role === "student" || role === "parent";

  const [complaints, setComplaints] = useState([]);
  const [counts, setCounts] = useState({ total: 0, open: 0, in_progress: 0, resolved: 0, rejected: 0, closed: 0, withdrawn: 0 });
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [linkedChildren, setLinkedChildren] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  // Student / Parent Create & Edit form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => emptyForm(DEFAULT_CATEGORIES));
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  // Admin Process Modal
  const [processTarget, setProcessTarget] = useState(null);
  const [adminStatus, setAdminStatus] = useState("in_progress");
  const [assignedTo, setAssignedTo] = useState("");
  const [adminRemarks, setAdminRemarks] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Withdraw Confirm Modal
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter && categoryFilter !== "ALL") params.category = categoryFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (isAdmin && roleFilter) params.submittedByRole = roleFilter;

      const { data } = await api.get("/complaints", { params });
      setComplaints(Array.isArray(data?.complaints) ? data.complaints : []);
      if (data?.counts) setCounts(data.counts);
      if (Array.isArray(data?.categories) && data.categories.length > 0) setCategories(data.categories);
      setLinkedChildren(Array.isArray(data?.linkedChildren) ? data.linkedChildren : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load complaints."));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter, priorityFilter, roleFilter, isAdmin]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm(categories));
    setFile(null);
    setError("");
    setInfo("");
    setShowForm(true);
  }

  function openEdit(c) {
    setEditingId(c.id);
    setForm({
      category: c.category || categories[0] || "Academic",
      priority: c.priority || "medium",
      studentId: c.studentId || "",
      subject: c.subject || "",
      description: c.description || "",
    });
    setFile(null);
    setError("");
    setInfo("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveComplaint(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (form.subject.trim().length < 4) {
      setError("Subject must be at least 4 characters.");
      return;
    }
    if (form.description.trim().length < 10) {
      setError("Description must be at least 10 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.patch("/complaints/" + editingId, {
          category: form.category,
          priority: form.priority,
          subject: form.subject.trim(),
          description: form.description.trim(),
        });
        setInfo(data?.message || "Complaint updated.");
      } else {
        const fd = new FormData();
        fd.append("category", form.category);
        fd.append("priority", form.priority);
        fd.append("subject", form.subject.trim());
        fd.append("description", form.description.trim());
        if (role === "parent" && form.studentId) fd.append("studentId", form.studentId);
        if (file) fd.append("file", file);

        const { data } = await api.post("/complaints", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setInfo(data?.message || "Complaint submitted.");
      }
      setShowForm(false);
      setEditingId(null);
      setFile(null);
      await loadComplaints();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save complaint."));
    } finally {
      setSaving(false);
    }
  }

  function openProcessModal(c) {
    setProcessTarget(c);
    setAdminStatus(c.status === "open" ? "in_progress" : c.status);
    setAssignedTo(c.assignedTo || "");
    setAdminRemarks(c.adminRemarks || "");
    setError("");
    setInfo("");
  }

  async function handleUpdateStatus(e) {
    e.preventDefault();
    if (!processTarget) return;
    if (["resolved", "rejected", "closed"].includes(adminStatus) && adminRemarks.trim().length < 3) {
      setError("Please enter a resolution remark (at least 3 characters).");
      return;
    }
    setUpdatingStatus(true);
    setError("");
    try {
      const { data } = await api.patch("/complaints/" + processTarget.id + "/status", {
        status: adminStatus,
        assignedTo: assignedTo.trim(),
        adminRemarks: adminRemarks.trim(),
      });
      setInfo(data?.message || "Complaint status updated.");
      setProcessTarget(null);
      await loadComplaints();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update complaint status."));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleConfirmWithdraw() {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setError("");
    try {
      const { data } = await api.delete("/complaints/" + withdrawTarget.id);
      setInfo(data?.message || "Complaint withdrawn.");
      setWithdrawTarget(null);
      await loadComplaints();
    } catch (err) {
      setError(getErrorMessage(err, "Could not withdraw complaint."));
    } finally {
      setWithdrawing(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      "Ticket No",
      "Submitted At",
      "Role",
      "Login ID",
      "Name",
      "Enrollment No",
      "Category",
      "Priority",
      "Status",
      "Subject",
      "Description",
      "Assigned To",
      "Admin Remarks",
      "Processed By",
    ];
    const rows = complaints.map((c) =>
      [
        c.ticketNo,
        c.createdAt,
        c.submittedByRole,
        c.submittedByLoginId || "",
        c.submittedByName || "",
        c.studentEnrollmentNo || "",
        c.category,
        c.priority,
        c.status,
        c.subject,
        c.description,
        c.assignedTo || "",
        c.adminRemarks || "",
        c.processedByLoginId || "",
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-erp-complaints-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const kpiCards = useMemo(() => {
    return [
      { label: "Total", value: counts.total, color: "var(--text-primary)" },
      { label: "Open", value: counts.open, color: "#d97706" },
      { label: "In Progress", value: counts.in_progress, color: "#2563eb" },
      { label: "Resolved", value: counts.resolved, color: "#10b981" },
      { label: "Closed / Withdrawn", value: (counts.closed || 0) + (counts.withdrawn || 0) + (counts.rejected || 0), color: "#64748b" },
    ];
  }, [counts]);

  return (
    <div className="space-y-4">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Ticket Resolution</p>
        <ErpBarChart horizontal items={[{ label: "Resolved", value: 70, displayValue: "70%", color: "var(--success-text)" }, { label: "Open", value: 30, displayValue: "30%", color: "var(--danger-text)" }]} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold m-0" style={{ color: "var(--text-primary)" }}>
              Complaints &amp; Grievance Desk
            </h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
              style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}
            >
              {isAdmin ? "Admin Review & Resolution" : "My Complaints Only"}
            </span>
          </div>
          <p className="text-xs sm:text-sm mt-0.5 mb-0" style={{ color: "var(--text-muted)" }}>
            {isAdmin
              ? "Review, assign, and resolve student & parent grievances — records are preserved for audit"
              : "Submit and track your own complaints — editing or withdrawal is allowed only while status is Open"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadComplaints}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={complaints.length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "var(--brand-primary)", border: "none" }}
            >
              Export CSV ({complaints.length})
            </button>
          )}
          {canSubmit && (
            <button
              type="button"
              onClick={showForm ? () => setShowForm(false) : openCreate}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: "var(--brand-primary)", border: "none" }}
            >
              {showForm ? "Close Form" : "+ Submit Complaint"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((k) => (
          <div
            key={k.label}
            className="rounded-2xl p-3"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
          >
            <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>{k.label}</div>
            <div className="text-xl font-bold mt-0.5" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </div>

      {info && <div className="erp-alert erp-alert-info" role="status">{info}</div>}
      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      {canSubmit && showForm && (
        <form
          onSubmit={handleSaveComplaint}
          className="rounded-2xl p-4 sm:p-5 space-y-3"
          style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
        >
          <h2 className="text-sm font-bold m-0" style={{ color: "var(--text-primary)" }}>
            {editingId ? "Edit Open Complaint" : "Submit New Complaint / Grievance"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none capitalize"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p} className="capitalize">{p}</option>
                ))}
              </select>
            </div>

            {role === "parent" && !editingId && linkedChildren.length > 0 && (
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                  Related Child (optional)
                </label>
                <select
                  value={form.studentId}
                  onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                >
                  <option value="">General / All</option>
                  {linkedChildren.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name} {ch.enrollmentNo ? "(" + ch.enrollmentNo + ")" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
              Subject *
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
              placeholder="Brief title of your issue (e.g., Library book return status mismatch)"
              maxLength={180}
              className="w-full px-3 py-2 rounded-xl text-xs outline-none"
              style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
              Detailed Description *
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Explain the issue clearly with dates, subject, or receipt details if applicable..."
              className="w-full px-3 py-2 rounded-xl text-xs outline-none"
              style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            />
          </div>

          {!editingId && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Supporting Attachment (optional — PDF, PNG, JPG, WEBP, max 5 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
                style={{ color: "var(--text-primary)" }}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditingId(null); }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ background: "var(--brand-primary)", border: "none" }}
            >
              {saving ? "Saving..." : editingId ? "Update Complaint" : "Submit Complaint"}
            </button>
          </div>
        </form>
      )}

      <div
        className={"rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 " + (isAdmin ? "lg:grid-cols-5" : "lg:grid-cols-4") + " gap-2.5"}
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket, subject, remarks..."
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none capitalize"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{formatStatusLabel(s)}</option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
        >
          <option value="ALL">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none capitalize"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
        >
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        {isAdmin && (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs outline-none"
            style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
          >
            <option value="">All Submitters</option>
            <option value="student">Students Only</option>
            <option value="parent">Parents Only</option>
          </select>
        )}
      </div>

      <div className="space-y-3">
        {loading ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-muted)" }}
          >
            Loading complaints...
          </div>
        ) : complaints.length === 0 ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-muted)" }}
          >
            No complaints found for the current filters.
          </div>
        ) : (
          complaints.map((c) => {
            const safeAttachment = resolveFileUrl(c.attachmentUrl);
            const isOpen = c.status === "open";
            const isWithdrawn = c.status === "withdrawn" || c.isWithdrawn;
            return (
              <div
                key={c.id}
                className="rounded-2xl p-4 space-y-2.5"
                style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold" style={{ color: "var(--brand-primary)" }}>
                        {c.ticketNo}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        style={statusPillStyle(c.status)}
                      >
                        {formatStatusLabel(c.status)}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase"
                        style={priorityPillStyle(c.priority)}
                      >
                        {c.priority}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-secondary)" }}
                      >
                        {c.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold mt-1.5 mb-0" style={{ color: "var(--text-primary)" }}>
                      {c.subject}
                    </h3>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                      Submitted {formatDateTime(c.createdAt)}
                      {isAdmin && (
                        <>
                          {" • By "}
                          <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                            {c.submittedByName || c.submittedByLoginId}
                          </span>
                          {" (" + c.submittedByRole + ")"}
                        </>
                      )}
                      {c.studentEnrollmentNo ? " • Enrollment: " + c.studentEnrollmentNo : ""}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {safeAttachment && (
                      <a
                        href={safeAttachment}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold no-underline"
                        style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}
                      >
                        Attachment
                      </a>
                    )}
                    {isAdmin && !isWithdrawn && (
                      <button
                        type="button"
                        onClick={() => openProcessModal(c)}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: "var(--brand-primary)", border: "none" }}
                      >
                        Process / Update
                      </button>
                    )}
                    {canSubmit && isOpen && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setWithdrawTarget(c)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                          style={{ background: "rgba(239, 68, 68, 0.14)", color: "#ef4444", border: "none" }}
                        >
                          Withdraw
                        </button>
                      </>
                    )}
                    {canSubmit && !isOpen && !isWithdrawn && (
                      <span className="text-[10.5px] font-medium px-2 py-1 rounded-lg" style={{ background: "var(--glass-bg)", color: "var(--text-muted)" }}>
                        Locked (processing started)
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>
                  {c.description}
                </div>

                {(c.adminRemarks || c.assignedTo || c.processedAt) && (
                  <div
                    className="rounded-xl p-2.5 text-xs space-y-0.5"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)" }}
                  >
                    {c.assignedTo && (
                      <div style={{ color: "var(--text-secondary)" }}>
                        <span className="font-semibold">Assigned To:</span> {c.assignedTo}
                      </div>
                    )}
                    {c.adminRemarks && (
                      <div style={{ color: "var(--text-primary)" }}>
                        <span className="font-semibold">Admin Response:</span> {c.adminRemarks}
                      </div>
                    )}
                    {c.processedAt && (
                      <div className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                        Updated {formatDateTime(c.processedAt)}
                        {c.processedByLoginId ? " by " + c.processedByLoginId : ""}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Admin Process Modal */}
      {processTarget && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !updatingStatus && setProcessTarget(null)}>
          <div
            className="w-full max-w-md rounded-2xl p-5 space-y-3"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="erp-modal-title text-base font-bold m-0">
              Process {processTarget.ticketNo}
            </h3>
            <p className="text-xs m-0" style={{ color: "var(--text-secondary)" }}>
              {processTarget.subject}
            </p>
            <form onSubmit={handleUpdateStatus} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                  Status
                </label>
                <select
                  value={adminStatus}
                  onChange={(e) => setAdminStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none capitalize"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                >
                  {ADMIN_STATUSES.map((s) => (
                    <option key={s} value={s}>{formatStatusLabel(s)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                  Assigned To (Department / Officer — optional)
                </label>
                <input
                  type="text"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="e.g., Examination Cell / HOD CSE"
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                  Resolution / Action Remark {["resolved", "rejected", "closed"].includes(adminStatus) ? "(required)" : "(optional)"}
                </label>
                <textarea
                  rows={3}
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder="Write update or resolution note visible to applicant..."
                  className="w-full p-2.5 rounded-xl text-xs outline-none"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => setProcessTarget(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  style={{ background: "var(--brand-primary)", border: "none" }}
                >
                  {updatingStatus ? "Updating..." : "Save Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Soft Withdraw Confirm Modal */}
      {withdrawTarget && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !withdrawing && setWithdrawTarget(null)}>
          <div
            className="w-full max-w-sm rounded-2xl p-5 space-y-3"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="erp-modal-title text-base font-bold m-0">Withdraw Complaint?</h3>
            <p className="text-xs m-0" style={{ color: "var(--text-secondary)" }}>
              Ticket <span className="font-mono font-semibold">{withdrawTarget.ticketNo}</span> will be marked as{" "}
              <strong>withdrawn</strong> (preserved in audit history, no longer processed by Admin).
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={withdrawing}
                onClick={() => setWithdrawTarget(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={withdrawing}
                onClick={handleConfirmWithdraw}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "#ef4444", border: "none" }}
              >
                {withdrawing ? "Withdrawing..." : "Confirm Withdraw"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}