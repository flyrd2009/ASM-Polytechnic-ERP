import { useState, useEffect, useCallback, useMemo } from "react";
import YearBranchSemesterPicker from "../components/YearBranchSemesterPicker";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const BRANCH_OPTIONS = ASM_BRANCHES.map((b) => (typeof b === "string" ? b : b?.name)).filter(Boolean);

function resolveFileUrl(fileUrl) {
  if (!fileUrl) return "";
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  if (!fileUrl.startsWith("/uploads/")) return "";
  const base = String(api?.defaults?.baseURL || "").replace(/\/api\/?$/, "");
  return base ? base + fileUrl : fileUrl;
}

function statusBadgeStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "published") return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  if (s === "archived") return { background: "rgba(100, 116, 139, 0.18)", color: "#64748b" };
  return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
}

function emptySlot() {
  return { day: "Monday", timeSlot: "09:30 - 10:20", subject: "", facultyName: "", room: "" };
}

function buildEmptyForm() {
  return {
    title: "",
    branch: BRANCH_OPTIONS[0] || "Computer Science & Engineering",
    semester: "1",
    academicSession: "2026-27",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    publishStatus: "draft",
    notes: "",
    
slots: [emptySlot()],
  };
}

export default function Timetable() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [timetables, setTimetables] = useState([]);
  const [canManage, setCanManage] = useState(false);
  const [scope, setScope] = useState("");
  const [userBranch, setUserBranch] = useState(null);
  const [userSemester, setUserSemester] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Filters
  const [formYear, setFormYear] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [semFilter, setSemFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Create / Edit form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(buildEmptyForm);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadTimetables = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (branchFilter && branchFilter !== "ALL") params.branch = branchFilter;
      if (semFilter) params.semester = semFilter;
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get("/timetables", { params });
      setTimetables(Array.isArray(data?.timetables) ? data.timetables : []);
      setCanManage(Boolean(data?.canManage) && data?.scope !== "admin_all");
      setScope(String(data?.scope || ""));
      setUserBranch(data?.userBranch || null);
      setUserSemester(data?.userSemester || null);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load timetables."));
    } finally {
      setLoading(false);
    }
  }, [branchFilter, semFilter, statusFilter, search]);

  useRealtimeSync(["Timetable"], loadTimetables);
  useEffect(() => {
    loadTimetables();
  }, [loadTimetables]);

  function openCreate() {
    setEditingId(null);
    setForm(buildEmptyForm());
    setFile(null);
    setError("");
    setInfo("");
    setShowForm(true);
  }

  function openEdit(tt) {
    setEditingId(tt.id);
    setForm({
      title: tt.title || "",
      branch: tt.branch || BRANCH_OPTIONS[0] || "",
      semester: String(tt.semester || "1"),
      academicSession: tt.academicSession || "",
      effectiveFrom: tt.effectiveFrom || "",
      publishStatus: tt.publishStatus || "draft",
      notes: tt.notes || "",
      slots: Array.isArray(tt.slots) && tt.slots.length > 0 ? tt.slots.map((s) => ({ ...s })) : [emptySlot()],
    });
    setFile(null);
    setError("");
    setInfo("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateSlot(idx, field, value) {
    setForm((prev) => ({
      ...prev,
      slots: prev.slots.map((s, i) => (i === idx ? { ...s, [field]: value } : s)),
    }));
  }

  function addSlot() {
    setForm((prev) => ({ ...prev, slots: [...prev.slots, emptySlot()] }));
  }

  function removeSlot(idx) {
    setForm((prev) => ({
      ...prev,
      slots: prev.slots.length > 1 ? prev.slots.filter((_, i) => i !== idx) : [emptySlot()],
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    const validSlots = form.slots.filter((s) => s.subject.trim() || s.timeSlot.trim());
    const cleanSlots = validSlots.filter((s) => s.subject.trim());
    if (!form.title.trim() || !form.branch.trim()) {
      setError("Title and Branch are required.");
      return;
    }
    if (!file && !editingId && cleanSlots.length === 0) {
      setError("Upload a timetable file or enter at least one subject slot.");
      return;
    }

    const fd = new FormData();
    fd.append("title", form.title.trim());
    fd.append("branch", form.branch.trim());
    fd.append("semester", String(form.semester));
    fd.append("academicSession", form.academicSession.trim());
    fd.append("effectiveFrom", form.effectiveFrom);
    fd.append("publishStatus", form.publishStatus);
    fd.append("notes", form.notes.trim());
    fd.append("scheduleJson", JSON.stringify(cleanSlots));
    if (file) fd.append("file", file);

    setSaving(true);
    try {
      const cfg = { headers: { "Content-Type": "multipart/form-data" } };
      const { data } = editingId
        ? await api.patch("/timetables/" + editingId, fd, cfg)
        : await api.post("/timetables", fd, cfg);
      setInfo(data?.message || "Timetable saved.");
      setShowForm(false);
      setEditingId(null);
      setFile(null);
      await loadTimetables();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save timetable."));
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(tt, nextStatus) {
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/timetables/" + tt.id + "/status", { status: nextStatus });
      setInfo(data?.message || "Status updated.");
      await loadTimetables();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update status."));
    }
  }

  async function handleDeleteDraft(tt) {
    setError("");
    setInfo("");
    try {
      const { data } = await api.delete("/timetables/" + tt.id);
      setInfo(data?.message || "Draft deleted.");
      await loadTimetables();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete draft."));
    }
  }

  const scopeLabel = useMemo(() => {
    if (scope === "admin_all") return "Admin View Only";
    if (scope === "hod_manage") return "HOD Faculty Upload & Publish";
    if (scope === "own_class") {
      return "My Class" + (userBranch ? ": " + userBranch : "") + (userSemester ? " • Sem " + userSemester : "");
    }
    if (scope === "linked_children") return "Linked Child Class Timetables";
    return "Published View Only";
  }, [scope, userBranch, userSemester]);

  const showClassFilters = scope !== "own_class" && scope !== "linked_children";

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 mb-4" data-role-chart="Timetable">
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold m-0" style={{ color: "var(--text-primary)" }}>
              Class Timetable
            </h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
              style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}
            >
              {scopeLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm mt-0.5 mb-0" style={{ color: "var(--text-muted)" }}>
            Branch-wise &amp; semester-wise class schedules — only HOD Faculty can upload or publish (Admin view-only)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
          >
            Print
          </button>
          <button
            type="button"
            onClick={loadTimetables}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          {canManage && (
            <button
              type="button"
              onClick={showForm ? () => setShowForm(false) : openCreate}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: "var(--brand-primary)", border: "none" }}
            >
              {showForm ? "Close Form" : "+ Upload Timetable"}
            </button>
          )}
        </div>
      </div>

      {info && <div className="erp-alert erp-alert-info" role="status">{info}</div>}
      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      {canManage && showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl p-4 sm:p-5 space-y-3"
          style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
        >
          <h2 className="text-sm font-bold m-0" style={{ color: "var(--text-primary)" }}>
            {editingId ? "Edit Timetable" : "Create / Upload New Timetable"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
                <YearBranchSemesterPicker
                  year={formYear}
                  branch={form.branch}
                  semester={form.semester ? Number(form.semester) : ""}
                  includeAllOption={false}
                  onChange={({ year: y, branch: b, semester: s }) => {
                    setFormYear(y);
                    setForm((prev) => ({ ...prev, branch: b, semester: s ? String(s) : "" }));
                  }}
                />
              </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Academic Session
              </label>
              <input
                type="text"
                value={form.academicSession}
                onChange={(e) => setForm((p) => ({ ...p, academicSession: e.target.value }))}
                placeholder="2026-27"
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Effective From
              </label>
              <input
                type="date"
                value={form.effectiveFrom}
                onChange={(e) => setForm((p) => ({ ...p, effectiveFrom: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Status
              </label>
              <select
                value={form.publishStatus}
                onChange={(e) => setForm((p) => ({ ...p, publishStatus: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              >
                <option value="draft">Draft (Hidden)</option>
                <option value="published">Published (Visible)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Attachment File (PDF / Image / Excel / CSV, max 10 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
                style={{ color: "var(--text-primary)" }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                Notes (optional)
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="e.g., Practical labs start from 11:20 AM"
                className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                Period Slots (Optional if file uploaded)
              </span>
              <button
                type="button"
                onClick={addSlot}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)", border: "none" }}
              >
                + Add Slot
              </button>
            </div>

            <div className="space-y-2">
              {form.slots.map((slot, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <select
                    value={slot.day}
                    onChange={(e) => updateSlot(idx, "day", e.target.value)}
                    className="sm:col-span-2 px-2 py-1.5 rounded-lg text-xs outline-none"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                  >
                    {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <input
                    type="text"
                    value={slot.timeSlot}
                    onChange={(e) => updateSlot(idx, "timeSlot", e.target.value)}
                    placeholder="09:30 - 10:20"
                    className="sm:col-span-2 px-2 py-1.5 rounded-lg text-xs outline-none"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                  />
                  <input
                    type="text"
                    value={slot.subject}
                    onChange={(e) => updateSlot(idx, "subject", e.target.value)}
                    placeholder="Subject"
                    className="sm:col-span-3 px-2 py-1.5 rounded-lg text-xs outline-none"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                  />
                  <input
                    type="text"
                    value={slot.facultyName}
                    onChange={(e) => updateSlot(idx, "facultyName", e.target.value)}
                    placeholder="Faculty"
                    className="sm:col-span-2 px-2 py-1.5 rounded-lg text-xs outline-none"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                  />
                  <input
                    type="text"
                    value={slot.room}
                    onChange={(e) => updateSlot(idx, "room", e.target.value)}
                    placeholder="Room / Lab"
                    className="sm:col-span-2 px-2 py-1.5 rounded-lg text-xs outline-none"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                  />
                  <button
                    type="button"
                    onClick={() => removeSlot(idx)}
                    className="sm:col-span-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                    style={{ background: "rgba(239, 68, 68, 0.12)", color: "#ef4444", border: "none" }}
                  >
                    X
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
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
              {saving ? "Saving..." : editingId ? "Update Timetable" : "Save Timetable"}
            </button>
          </div>
        </form>
      )}

      <div
        className="rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, subject, faculty..."
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
        />

        {showClassFilters && (
          <>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs outline-none"
              style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            >
              <option value="ALL">All Branches</option>
              {BRANCH_OPTIONS.map((b) => (
                <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>
              ))}
            </select>

            <select
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs outline-none"
              style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
            >
              <option value="">All Semesters</option>
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <option key={s} value={String(s)}>Semester {s}</option>
              ))}
            </select>
          </>
        )}

        {canManage && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs outline-none"
            style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
          >
            <option value="">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        )}
      </div>

      <div className="space-y-3">
        {loading ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-muted)" }}
          >
            Loading timetables...
          </div>
        ) : timetables.length === 0 ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-muted)" }}
          >
            No timetables available yet for this selection.
          </div>
        ) : (
          timetables.map((tt) => {
            const safeUrl = resolveFileUrl(tt.fileUrl);
            const sortedSlots = [...(tt.slots || [])].sort(
              (a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day)
            );
            return (
              <div
                key={tt.id}
                className="rounded-2xl p-4 space-y-3"
                style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold m-0" style={{ color: "var(--text-primary)" }}>
                        {tt.title}
                      </h3>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        style={statusBadgeStyle(tt.publishStatus)}
                      >
                        {tt.publishStatus}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                      {tt.branch} • Semester {tt.semester}
                      {tt.academicSession ? " • Session " + tt.academicSession : ""}
                      {tt.effectiveFrom ? " • Effective " + tt.effectiveFrom : ""}
                      {tt.uploadedByName ? " • By " + tt.uploadedByName : ""}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold no-underline"
                        style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}
                      >
                        View / Download File
                      </a>
                    )}

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(tt)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                        >
                          Edit
                        </button>
                        {tt.publishStatus !== "published" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(tt, "published")}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-white cursor-pointer"
                            style={{ background: "#10b981", border: "none" }}
                          >
                            Publish
                          </button>
                        )}
                        {tt.publishStatus === "published" && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(tt, "archived")}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                            style={{ background: "rgba(100, 116, 139, 0.18)", color: "var(--text-primary)", border: "none" }}
                          >
                            Archive
                          </button>
                        )}
                        {tt.publishStatus === "draft" && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDraft(tt)}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                            style={{ background: "rgba(239, 68, 68, 0.14)", color: "#ef4444", border: "none" }}
                          >
                            Delete Draft
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {tt.notes && (
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {tt.notes}
                  </div>
                )}

                {sortedSlots.length > 0 && (
                  <div className="erp-table-container overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                          <th className="py-2 px-2.5 font-semibold">Day</th>
                          <th className="py-2 px-2.5 font-semibold">Time Slot</th>
                          <th className="py-2 px-2.5 font-semibold">Subject</th>
                          <th className="py-2 px-2.5 font-semibold">Faculty</th>
                          <th className="py-2 px-2.5 font-semibold">Room / Lab</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedSlots.map((s, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                            <td className="py-2 px-2.5 font-semibold whitespace-nowrap">{s.day}</td>
                            <td className="py-2 px-2.5 font-mono whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>{s.timeSlot || "-"}</td>
                            <td className="py-2 px-2.5 font-medium">{s.subject || "-"}</td>
                            <td className="py-2 px-2.5">{s.facultyName || "-"}</td>
                            <td className="py-2 px-2.5">{s.room || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}