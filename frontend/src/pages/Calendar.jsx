import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { useFeedback } from "../components/FeedbackProvider";
import CalendarAutoImporter from "../components/CalendarAutoImporter";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const API_ORIGIN = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001/api`).replace(/\/api\/?$/, "");

const CATEGORIES = [
  "Academic",
  "Holiday",
  "Exam",
  "Practical / Viva",
  "Event / Seminar",
  "Official Calendar PDF",
];

const CATEGORY_BADGE = {
  Academic: "erp-badge-primary",
  Holiday: "erp-badge-danger",
  Exam: "erp-badge-warning",
  "Practical / Viva": "erp-badge-info",
  "Event / Seminar": "erp-badge-success",
  "Official Calendar PDF": "erp-badge-neutral",
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getTodayKey() {
  const now = new Date();
  return toDateKey(now.getFullYear(), now
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);.getMonth(), now.getDate());
}

export default function Calendar() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const __voRole = String(user?.role || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const { confirmDialog, toast } = useFeedback();
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const fileInputRef = useRef(null);

  const todayKey = useMemo(() => getTodayKey(), []);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Admin add form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Academic");
  const [eventDate, setEventDate] = useState(todayKey);
  const [endDate, setEndDate] = useState("");
  const [academicYear, setAcademicYear] = useState("2026-27");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/calendar");
      setEvents(Array.isArray(data?.events) ? data.events : []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load academic calendar."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  useRealtimeSync(["CalendarEvent"], loadCalendar);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === "ALL") return events;
    return events.filter((ev) => ev.category === categoryFilter);
  }, [events, categoryFilter]);

  const calendarDocs = useMemo(() => {
    return events.filter((ev) => Boolean(ev.fileUrl));
  }, [events]);

  const monthCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = toDateKey(viewYear, viewMonth, d);
      const dayEvents = filteredEvents.filter((ev) => {
        const start = ev.eventDate;
        const end = ev.endDate || ev.eventDate;
        return start <= key && end >= key;
      });
      cells.push({ day: d, key, dayEvents });
    }
    return cells;
  }, [viewYear, viewMonth, filteredEvents]);

  const selectedDayEvents = useMemo(() => {
    return filteredEvents.filter((ev) => {
      const start = ev.eventDate;
      const end = ev.endDate || ev.eventDate;
      return start <= selectedDate && end >= selectedDate;
    });
  }, [filteredEvents, selectedDate]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleToday() {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayKey);
  }

  function resolveFileUrl(url) {
    if (!url) return "";
    return url.startsWith("http") ? url : `${API_ORIGIN}${url}`;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !eventDate) {
      setError("Title and start date are required.");
      return;
    }
    if (endDate && endDate < eventDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMsg("");

    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("category", category);
      fd.append("eventDate", eventDate);
      if (endDate) fd.append("endDate", endDate);
      fd.append("academicYear", academicYear.trim() || "2026-27");
      if (description.trim()) fd.append("description", description.trim());
      if (file) fd.append("file", file);

      await api.post("/calendar", fd);
      setTitle("");
      setEndDate("");
      setDescription("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setMsg("Calendar entry published in real time for all roles.");
      notifyLocalTabs("CalendarEvent");
      loadCalendar();
    } catch (err) {
      setError(getErrorMessage(err, "Could not publish calendar entry."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(ev) {
    if (!(await confirmDialog({ title: "Confirm Delete", message: `Delete "${ev.title}" from the academic calendar?`, confirmText: "Delete", danger: true }))) return;
    setError("");
    setMsg("");
    try {
      await api.delete(`/calendar/${ev.id}`);
      setEvents((prev) => prev.filter((item) => String(item.id) !== String(ev.id)));
      setMsg("Calendar entry deleted.");
      notifyLocalTabs("CalendarEvent");
      loadCalendar();
    } catch (err) {
      setError(getErrorMessage(err, "Delete failed."));
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="erp-card p-4 mb-4" data-role-chart="Calendar">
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search calendar..." className="mb-3" />
      <CalendarAutoImporter academicYear={academicYear} isAdmin={!isAdminDirectorReadOnly && isAdmin} onImported={loadCalendar} />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Academic Calendar
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isAdmin
              ? "Publish holidays, exam schedules, events, and official calendar PDFs for all users"
              : "Live institute schedule, holidays, exam dates, and official calendar files (Read-Only)"}
          </p>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="glass-input w-auto"
        >
          <option value="ALL">All Categories ({events.length})</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info" role="status">
          <span>i</span>
          <div>{msg}</div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span>!</span>
          {!isAdminDirectorReadOnly && (
<div>{error}</div>
)}
        </div>
      )}

      {/* Admin Only: Add Event / Upload Official Calendar */}
      {!isAdminDirectorReadOnly && isAdmin && (
        <form onSubmit={handleSubmit} className="erp-card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
            + Add Calendar Event / Upload Official Calendar
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="erp-label">Title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., BTE UP Odd Semester Exam or Academic Calendar 2026-27"
                className="glass-input"
                required
              />
            </div>

            <div>
              <label className="erp-label">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="erp-label">Session</label>
              <input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026-27"
                className="glass-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="erp-label">Start Date *</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="glass-input"
                required
              />
            </div>
            <div>
              <label className="erp-label">End Date (Optional)</label>
              <input
                type="date"
                value={endDate}
                min={eventDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="glass-input"
              />
            </div>
            <div>
              <label className="erp-label">Attach Calendar File (PDF / Image, Max 15 MB)</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex-1 min-w-[240px]">
              <label className="erp-label">Description (Optional)</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Additional details, instructions, or circular note..."
                className="glass-input"
              />
            </div>
            <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary">
              {submitting ? "Publishing..." : "Publish to Calendar"}
            </button>
          </div>
        </form>
      )}

      {/* Official Uploaded Calendar Files */}
      {calendarDocs.length > 0 && (
        <div className="erp-card p-5 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
            Official Calendar Documents ({calendarDocs.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {calendarDocs.map((doc) => (
              <div
                key={doc.id}
                className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                style={{ borderColor: "var(--glass-surface-border)" }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`erp-badge ${CATEGORY_BADGE[doc.category] || "erp-badge-neutral"}`}>
                      {doc.category}
                    </span>
                    <span className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                      {doc.academicYear || "2026-27"}
                    </span>
                  </div>
                  <div className="font-semibold text-sm mt-1 truncate" style={{ color: "var(--text-primary)" }}>
                    {doc.title}
                  </div>
                  <div className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                    {doc.fileName} ({doc.eventDate}{doc.endDate ? ` to ${doc.endDate}` : ""})
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={resolveFileUrl(doc.fileUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="erp-btn erp-btn-primary erp-btn-sm"
                  >
                    Open
                  </a>
                  {!isAdminDirectorReadOnly && isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      className="erp-btn erp-btn-secondary erp-btn-sm"
                      style={{ color: "var(--danger-text)" }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monthly Grid View */}
      <div className="erp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrevMonth} className="erp-btn erp-btn-secondary erp-btn-sm">
              &lt; Prev
            </button>
            <button type="button" onClick={handleToday} className="erp-btn erp-btn-secondary erp-btn-sm">
              Today
            </button>
            <button type="button" onClick={handleNextMonth} className="erp-btn erp-btn-secondary erp-btn-sm">
              Next &gt;
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
          {DAY_NAMES.map((day) => (
            <div key={day} className="py-2">{day}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {monthCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[82px] rounded-lg" />;
            }
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDate;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDate(cell.key)}
                className="min-h-[82px] rounded-xl border p-1.5 text-left flex flex-col gap-1 transition-all"
                style={{
                  borderColor: isSelected
                    ? "var(--brand-primary)"
                    : isToday
                    ? "var(--brand-primary)"
                    : "var(--glass-surface-border)",
                  background: isSelected ? "rgba(59, 130, 246, 0.08)" : "transparent",
                }}
              >
                <span
                  className="text-xs font-bold self-end px-1.5 py-0.5 rounded-full"
                  style={{
                    background: isToday ? "var(--brand-primary)" : "transparent",
                    color: isToday ? "#ffffff" : "var(--text-primary)",
                  }}
                >
                  {cell.day}
                </span>
                {cell.dayEvents.slice(0, 2).map((ev) => (
                  <span
                    key={ev.id}
                    className={`erp-badge ${CATEGORY_BADGE[ev.category] || "erp-badge-neutral"} truncate w-full text-[10px]`}
                    title={ev.title}
                  >
                    {ev.title}
                  </span>
                ))}
                {cell.dayEvents.length > 2 && (
                  <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>
                    +{cell.dayEvents.length - 2} more
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Date Details */}
        <div className="pt-3 border-t space-y-2" style={{ borderColor: "var(--glass-surface-border)" }}>
          <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>
            Events on {selectedDate}
          </h3>
          {selectedDayEvents.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No events scheduled for this date.</p>
          ) : (
            <div className="space-y-2">
              {selectedDayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: "var(--glass-surface-border)" }}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`erp-badge ${CATEGORY_BADGE[ev.category] || "erp-badge-neutral"}`}>
                        {ev.category}
                      </span>
                      <span className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                        {ev.title}
                      </span>
                    </div>
                    {ev.description && (
                      <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                        {ev.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {ev.fileUrl && (
                      <a
                        href={resolveFileUrl(ev.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs underline"
                        style={{ color: "var(--brand-primary)" }}
                      >
                        {"\uD83D\uDCCE"} {ev.fileName || "View File"}
                      </a>
                    )}
                    {!isAdminDirectorReadOnly && isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(ev)}
                        className="text-xs hover:underline font-medium"
                        style={{ color: "var(--danger-text)" }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Schedule Table */}
      <div className="erp-card">
        <div className="p-4 border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
            All Scheduled Calendar Entries ({filteredEvents.length})
          </h2>
        </div>
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Category</th>
                <th>Session</th>
                <th>Attachment</th>
                {isAdmin && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={!isAdminDirectorReadOnly && isAdmin ? 6 : 5} className="erp-table-empty">
                    Loading calendar...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={!isAdminDirectorReadOnly && isAdmin ? 6 : 5} className="erp-table-empty">
                    No calendar entries published yet.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono text-xs whitespace-nowrap">
                      {ev.eventDate}
                      {ev.endDate ? ` -> ${ev.endDate}` : ""}
                    </td>
                    <td>
                      <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                        {ev.title}
                      </div>
                      {ev.description && (
                        <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                          {ev.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`erp-badge ${CATEGORY_BADGE[ev.category] || "erp-badge-neutral"}`}>
                        {ev.category}
                      </span>
                    </td>
                    <td className="text-xs font-mono">{ev.academicYear || "2026-27"}</td>
                    <td>
                      {ev.fileUrl ? (
                        <a
                          href={resolveFileUrl(ev.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs underline"
                          style={{ color: "var(--brand-primary)" }}
                        >
                          {"\uD83D\uDCCE"} {ev.fileName || "Download"}
                        </a>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--text-muted)" }}>-</span>
                      )}
                    </td>
                    {!isAdminDirectorReadOnly && isAdmin && (
                      <td>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev)}
                          className="text-xs hover:underline font-medium"
                          style={{ color: "var(--danger-text)" }}
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}