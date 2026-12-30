import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ErpHeatmapStrip } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const STATUS_BADGES = {
  present: "erp-badge-success",
  absent: "erp-badge-danger",
  leave: "erp-badge-warning",
  holiday: "erp-badge-primary",
};


function AttendancePieChart({ present = 0, absent = 0, leave = 0 }) {
  const segments = [
    { key: "present", label: "Present", value: Math.max(0, Number(present) || 0), color: "#16a34a" },
    { key: "absent",  label: "Absent",  value: Math.max(0, Number(absent) || 0),  color: "#dc2626" },
    { key: "leave",   label: "Leave",   value: Math.max(0, Number(leave) || 0),   color: "#d97706" },
  ];
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  const cx = 135;
  const cy = 62;
  const r = 46;

  const polarToCart = (angleDeg, radius) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const buildSlicePath = (startDeg, endDeg) => {
    if (endDeg - startDeg >= 359.99) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
    }
    const start = polarToCart(startDeg, r);
    const end = polarToCart(endDeg, r);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
  };

  let cursorDeg = 0;
  const activeSlices = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const pct = total > 0 ? (s.value / total) * 100 : 0;
      const sweep = total > 0 ? (s.value / total) * 360 : 0;
      const startDeg = cursorDeg;
      const endDeg = cursorDeg + sweep;
      const midDeg = startDeg + sweep / 2;
      cursorDeg = endDeg;

      const anchor = polarToCart(midDeg, r * 0.72);
      const elbow = polarToCart(midDeg, r + 10);
      const isRight = Math.cos(((midDeg - 90) * Math.PI) / 180) >= 0;
      const labelX = isRight ? 248 : 22;
      const labelY = Math.max(16, Math.min(112, elbow.y));

      return { ...s, pct, startDeg, endDeg, anchor, elbow, isRight, labelX, labelY };
    });

  return (
    <div className="w-full flex flex-col gap-1.5">
      <svg
        viewBox="0 0 270 124"
        className="w-full h-[116px] overflow-visible"
        role="img"
        aria-label="Attendance distribution pie chart"
      >
        {total === 0 ? (
          <>
            <circle cx={cx} cy={cy} r={r} fill="rgba(148,163,184,0.28)" />
            <text x={248} y={cy} textAnchor="end" fontSize="10" fill="var(--text-muted)">0.0%</text>
          </>
        ) : (
          activeSlices.map((sl) => (
            <g key={sl.key}>
              <path d={buildSlicePath(sl.startDeg, sl.endDeg)} fill={sl.color} stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
              <polyline
                points={`${sl.anchor.x},${sl.anchor.y} ${sl.elbow.x},${sl.labelY} ${sl.labelX},${sl.labelY}`}
                fill="none"
                stroke="rgba(148,163,184,0.75)"
                strokeWidth="1"
              />
              <circle cx={sl.anchor.x} cy={sl.anchor.y} r="2" fill={sl.color} />
              <text
                x={sl.isRight ? sl.labelX + 4 : sl.labelX - 4}
                y={sl.labelY + 3.5}
                textAnchor={sl.isRight ? "start" : "end"}
                fontSize="10"
                fontWeight="600"
                fill="var(--text-secondary)"
              >
                {sl.pct.toFixed(1)}%
              </text>
            </g>
          ))
        )}
      </svg>
      <div className="flex items-center justify-center gap-4 text-[11px]" style={{ color: "var(--text-secondary)" }}>
        {segments.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label}: <strong style={{ color: "var(--text-primary)" }}>{s.value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function MyAttendance() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 my-att-shell items-stretch">
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Present" value={`${stats.presentPercentage}%`} sub={`${stats.present} of ${stats.schoolDays} days`} color="var(--success-text)" />
            <StatCard label="Absent" value={stats.absent} sub="days" color="var(--danger-text)" />
            <StatCard label="Leave" value={stats.leave} sub="days" color="var(--warning-text)" />
            <StatCard label="Holidays" value={stats.holiday} sub="this month" color="var(--text-muted)" />
          </div>
          <div className="lg:col-span-4 erp-card px-4 py-3 flex items-center justify-center">
            <AttendancePieChart present={stats.present} absent={stats.absent} leave={stats.leave} />
          </div>
        </div>
      )}

      
      {records.length > 0 && (
        <div className="erp-card px-4 py-3 my-att-shell">
          <p className="text-[11px] font-medium uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Daily Attendance Heatmap</p>
          <ErpHeatmapStrip cells={records.map((r) => ({ date: r.date, day: String(r.date || "").slice(-2), status: r.status }))} />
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
    <div className="erp-card px-4 py-3 flex flex-col justify-between min-h-[88px]">
      <p className="text-[11px] font-medium uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{label}</p>
      <p className="text-2xl font-bold leading-tight my-0.5" style={{ color }}>{value}</p>
      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>{sub}</p>
    </div>
  );
}