import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import YearBranchSemesterPicker from "../components/YearBranchSemesterPicker";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCH_NAMES as BRANCHES } from "../constants/branches";
import { useAuth } from "../context/AuthContext";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";


const STATUSES = [
  { value: "present", label: "P", badge: "erp-badge-success" },
  { value: "absent", label: "A", badge: "erp-badge-danger" },
  { value: "leave", label: "L", badge: "erp-badge-warning" },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function AttendanceMark() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const __voRole = String(user?.role || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const isAdmin = ["admin", "director"].includes(String(user?.role || "").toLowerCase());
  const [year, setYear] = useState("");
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState(1);
  const [date, setDate] = useState(todayISO());
  const [roster, setRoster] = useState([]);
  const [marks, setMarks] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setMsg("");
    try {
      const { data } = await api.get("/attendance/class", { params: { branch, semester, date } });
      setRoster(data.roster);
      setMarks(Object.fromEntries(data.roster.map((s) => [s.studentId, s.status || "present"])));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load class roster.") || "Could not load class roster.");
    } finally {
      setLoading(false);
    }
  }, [branch, semester, date]);

  useEffect(() => {
    load();
  }, [load]);

  function setMark(studentId, status) {
    setMarks((m) => ({ ...m, [studentId]: status }));
  }

  function markAll(status) {
    setMarks(Object.fromEntries(roster.map((s) => [s.studentId, status])));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setMsg("");
    try {
      const records = roster.map((s) => ({ studentId: s.studentId, status: marks[s.studentId] || "present" }));
      const { data } = await api.post("/attendance/mark", { date, records });
      setMsg(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save attendance.") || "Could not save attendance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl p-6 space-y-6">
      <div className="erp-card p-4 mb-4" data-role-chart="AttendanceMark">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Session Attendance Snapshot</p>
        {(() => {
          const rows = Array.isArray(roster) ? roster : [];
          if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>Waiting for live records...</p>;
          const byStatus = rows.reduce((acc, r) => {
            const k = String(r?.status || r?.state || "active").toLowerCase();
            acc[k] = (acc[k] || 0) + 1;
            return acc;
          }, {});
          const palette = ["var(--success-text)", "var(--warning-text)", "var(--danger-text)", "var(--text-secondary)"];
          return (
            <ErpBarChart
              horizontal
              maxValue={Math.max(1, rows.length)}
              items={Object.entries(byStatus).slice(0, 5).map(([k, v], i) => ({
                label: k,
                value: v,
                displayValue: `${v} / ${rows.length}`,
                color: palette[i % palette.length],
              }))}
            />
          );
        })()}
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search attendancemark..." className="mb-3" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Mark Attendance</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Record daily attendance for a class</p>
        </div>
        <button onClick={load} disabled={loading} className="erp-btn erp-btn-secondary erp-btn-sm" aria-busy={loading}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
          Refresh
        </button>
      </div>

      {/* Filters Card */}
      <div className="erp-card p-4 space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="sm:col-span-2">
            <YearBranchSemesterPicker
              year={year}
              branch={typeof branch === "string" ? branch : (branch?.shortTab || branch?.code || branch?.name || "")}
              semester={semester ? Number(semester) : ""}
              includeAllOption={false}
              onChange={({ year: y, branch: b, semester: s }) => {
                setYear(y);
                setBranch(b);
                if (s) setSemester(Number(s));
              }}
            />
          </div>
          <div className="w-44">
            <label htmlFor="att-date" className="erp-label">Date</label>
            <input
              id="att-date"
              type="date"
              max={todayISO()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="glass-input"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span className="erp-alert-icon">⚠</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{error}</div>
          </div>
        </div>
      )}
      {msg && (
        <div className="erp-alert erp-alert-success" role="status">
          <span className="erp-alert-icon">✓</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{msg}</div>
          </div>
        </div>
      )}

      {/* Mark All Quick Actions */}
      {!loading && roster.length > 0 && (
        <div className="erp-card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Mark all:</span>
            {STATUSES.map((s) => (
              <button disabled={isAdminDirectorReadOnly}
                key={s.value}
                onClick={() => markAll(s.value)}
                className={`erp-btn erp-btn-ghost erp-btn-sm ${s.badge}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Attendance Table */}
      <div className="erp-card">
        <div className="erp-table-container" role="grid">
          <table className="erp-table">
            <thead>
              <tr>
                <th scope="col">Enrollment No.</th>
                <th scope="col">Student Name</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={3} className="erp-table-empty">
                    <div className="flex items-center justify-center gap-2" style={{ color: 'var(--text-muted)' }}>
                      <span className="spinner" style={{ borderColor: 'var(--brand-primary) transparent var(--brand-primary) transparent', width: '20px', height: '20px', borderWidth: '2px' }} />
                      Loading roster...
                    </div>
                  </td>
                </tr>
              ) : roster.length === 0 ? (
                <tr>
                  <td colSpan={3} className="erp-table-empty">
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-3xl">🎓</span>
                      <span style={{ color: 'var(--text-muted)' }}>No students found for this branch/semester.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                roster.map((s) => (
                  <tr key={s.studentId}>
                    <td className="font-medium font-mono" style={{ color: 'var(--text-primary)' }}>{s.enrollmentNo}</td>
                    <td style={{ color: 'var(--text-primary)' }}>{s.fullName}</td>
                    <td>
                      <div className="flex gap-1.5" role="radiogroup" aria-label={`Attendance status for ${s.fullName}`}>
                        {STATUSES.map((st) => (
                          <button
                            key={st.value}
                            onClick={() => setMark(s.studentId, st.value)}
                            role="radio" disabled={isAdmin || isAdminDirectorReadOnly}
                            aria-checked={marks[s.studentId] === st.value}
                            className={`erp-btn erp-btn-ghost erp-btn-sm btn-icon ${marks[s.studentId] === st.value ? "erp-btn-primary" : ""}`}
                            style={{
                              minWidth: "36px",
                              ...(marks[s.studentId] === st.value ? { backgroundColor: 'var(--brand-primary)', color: 'white' } : {}),
                            }}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {roster.length > 0 && (
        <div className="flex justify-end">
          {isAdmin ? null : (<button disabled={isAdminDirectorReadOnly || saving}
            onClick={handleSave}
            
            className="erp-btn erp-btn-primary erp-btn-lg"
            aria-busy={saving}
          >
            {saving ? "Saving..." : `Save Attendance (${roster.length} ${roster.length === 1 ? "student" : "students"})`}
          </button>)}
        </div>
      )}
    </div>
  );
}
