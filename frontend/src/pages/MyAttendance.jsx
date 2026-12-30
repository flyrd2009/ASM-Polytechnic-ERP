import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const STATUS_BADGES = {
  present: "erp-badge-success",
  absent: "erp-badge-danger",
  leave: "erp-badge-warning",
  holiday: "erp-badge-primary",
};

export default function MyAttendance() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth() || {};
  const isParent = String(user?.role || "").toLowerCase() === "parent";
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState(null);
  const [studentInfo, setStudentInfo] = useState(null);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { year, month };
      if (isParent && selectedChildId) params.studentId = selectedChildId;
      const { data } = await api.get("/attendance/me", { params });
      setRecords(Array.isArray(data?.records) ? data.records : []);
      setStats(data?.stats || null);
      setStudentInfo(data?.student || null);
      if (Array.isArray(data?.children)) setChildren(data.children);
      setError("");
    } catch (err) {
      setRecords([]);
      setStats(null);
      setError(getErrorMessage(err, "Could not load attendance.") || "Could not load attendance.");
    } finally {
      setLoading(false);
    }
  }, [year, month, isParent, selectedChildId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="w-full max-w-none p-6 space-y-6 my-att-shell">
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search myattendance..." className="mb-3" />
      <style data-my-attendance-expanded="true">{`
        .my-att-shell { width: 100%; max-width: none; }
        .my-att-shell .erp-card,
        .my-att-shell table { width: 100%; max-width: none; }
        .my-att-shell th, .my-att-shell td { padding: 16px 24px !important; font-size: 15px !important; }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 my-att-shell">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {isParent ? "Child Attendance" : "My Attendance"}
          </h1>
          {isParent && studentInfo && (
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {studentInfo.fullName || studentInfo.enrollmentNo}
              {studentInfo.fullName && studentInfo.enrollmentNo ? ` • ${studentInfo.enrollmentNo}` : ""}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 my-att-shell">
          {isParent && children.length > 1 && (
            <select
              value={selectedChildId || studentInfo?.id || ""}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="glass-input text-sm py-1.5"
              style={{ width: "auto" }}
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.enrollmentNo})
                </option>
              ))}
            </select>
          )}
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
            className="glass-input text-sm py-1.5" style={{ width: "auto" }}>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="glass-input text-sm py-1.5" style={{ width: "auto" }}>
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="text-sm" style={{ color: "var(--danger-text)" }}>{error}</p>}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-att-shell">
          <StatCard label="Present" value={`${stats.presentPercentage}%`} sub={`${stats.present} of ${stats.schoolDays} days`} color="var(--success-text)" />
          <StatCard label="Absent" value={stats.absent} sub="days" color="var(--danger-text)" />
          <StatCard label="Leave" value={stats.leave} sub="days" color="var(--warning-text)" />
          <StatCard label="Holidays" value={stats.holiday} sub="this month" color="var(--text-muted)" />
        </div>
      )}

      <div className="erp-table-container my-att-shell">
        <table className="erp-table">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Status</th>
              <th scope="col">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3} className="px-4 py-6 text-center" style={{ color: "var(--text-muted)" }}>Loading...</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-6 text-center" style={{ color: "var(--text-muted)" }}>No attendance recorded for this month.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id || r.date}>
                  <td className="px-4 py-2">{r.date}</td>
                  <td className="px-4 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full capitalize erp-badge ${STATUS_BADGES[r.status] || "erp-badge-neutral"}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-2" style={{ color: "var(--text-secondary)" }}>{r.remarks || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div className="erp-card p-4 my-att-shell">
      <style data-my-attendance-expanded="true">{`
        .my-att-shell { width: 100%; max-width: none; }
        .my-att-shell .erp-card,
        .my-att-shell table { width: 100%; max-width: none; }
        .my-att-shell th, .my-att-shell td { padding: 16px 24px !important; font-size: 15px !important; }
      `}</style>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{label}</p>
      <p className="text-4xl xl:text-5xl font-bold" style={{ color }}>{value}</p>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{sub}</p>
    </div>
  );
}