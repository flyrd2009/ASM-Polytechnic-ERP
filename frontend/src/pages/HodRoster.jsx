import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

export default function HodRoster() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [data, setData] = useState({ branchCode: "", department: "", faculty: [], students: [] });
  const [tab, setTab] = useState("faculty");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRoster = useCallback(async () => {
    try {
      const res = await api.get("/subjects/hod-roster");
      setData({
        branchCode: res.data?.branchCode || "",
        department: res.data?.department || "",
        faculty: Array.isArray(res.data?.faculty) ? res.data.faculty : [],
        students: Array.isArray(res.data?.students) ? res.data.students : [],
      });
    } catch (err) {
      setError(getErrorMessage(err, "Could not load branch roster."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRoster(); }, [loadRoster]);
  useRealtimeSync(["User", "Student", "Department"], loadRoster);

  const term = q.trim().toLowerCase();
  const facultyRows = data.faculty.filter((f) =>
    !term || `${f.fullName} ${f.loginId} ${f.designation || ""} ${f.email || ""}`.toLowerCase().includes(term)
  );
  const studentRows = data.students.filter((s) =>
    !term || `${s.fullName} ${s.enrollmentNo} ${s.email || ""} Sem ${s.currentSemester}`.toLowerCase().includes(term)
  );

  return (
    <div className="space-y-5">
      <div className="erp-card p-4 mb-4" data-role-chart="HodRoster">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Role & Branch Distribution</p>
        {(() => {
          const rows = [];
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Branch Roster {data.branchCode ? `(${data.branchCode})` : ""}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {data.department || "Assigned branch"} — strictly scoped to your branch faculty and students.
          </p>
        </div>
        <input
          type="text"
          className="erp-input"
          placeholder="Search name, ID, email..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab("faculty")} className={`erp-btn erp-btn-sm ${tab === "faculty" ? "erp-btn-primary" : "erp-btn-secondary"}`}>
          Faculty ({data.faculty.length})
        </button>
        <button type="button" onClick={() => setTab("students")} className={`erp-btn erp-btn-sm ${tab === "students" ? "erp-btn-primary" : "erp-btn-secondary"}`}>
          Students ({data.students.length})
        </button>
      </div>

      <div className="erp-card p-4 overflow-x-auto">
        {loading ? (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading roster...</p>
        ) : tab === "faculty" ? (
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left p-2">Name</th>
                <th className="text-left p-2">Login ID</th>
                <th className="text-left p-2">Role / Designation</th>
                <th className="text-left p-2">Email</th>
                <th className="text-left p-2">Phone</th>
              </tr>
            </thead>
            <tbody>
              {facultyRows.length === 0 ? (
                <tr><td colSpan={5} className="p-3 text-center" style={{ color: "var(--text-muted)" }}>No faculty found.</td></tr>
              ) : facultyRows.map((f) => (
                <tr key={f.id} className="border-t" style={{ borderColor: "var(--glass-border)" }}>
                  <td className="p-2 font-medium">{f.fullName}</td>
                  <td className="p-2 font-mono">{f.loginId}</td>
                  <td className="p-2">{f.subRole === "hod" ? "HOD" : f.designation || "Faculty"}</td>
                  <td className="p-2">{f.email || "—"}</td>
                  <td className="p-2">{f.phone || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left p-2">Name</th>
                <th className="text-left p-2">Enrollment No.</th>
                <th className="text-left p-2">Semester</th>
                <th className="text-left p-2">Email</th>
                <th className="text-left p-2">Phone</th>
              </tr>
            </thead>
            <tbody>
              {studentRows.length === 0 ? (
                <tr><td colSpan={5} className="p-3 text-center" style={{ color: "var(--text-muted)" }}>No students found.</td></tr>
              ) : studentRows.map((s) => (
                <tr key={s.id} className="border-t" style={{ borderColor: "var(--glass-border)" }}>
                  <td className="p-2 font-medium">{s.fullName}</td>
                  <td className="p-2 font-mono">{s.enrollmentNo}</td>
                  <td className="p-2">Sem {s.currentSemester}</td>
                  <td className="p-2">{s.email || "—"}</td>
                  <td className="p-2">{s.phone || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
