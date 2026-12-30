import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useRoleScope } from "../hooks/useRoleScope";
import { ASM_BRANCHES } from "../constants/branches";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

function normalizeRecord(raw, idx) {
  const r = raw || {};
  const subject = String(
    r.subject || r.subjectName || r.subject_name || r.subjectCode || r.title || `Subject ${idx + 1}`
  ).trim();
  const examType = String(r.examType || r.exam_type || r.type || "Assessment").trim();
  const branch = String(r.branch || r.department || "").trim();
  const semester = String(r.semester ?? r.currentSemester ?? "").trim();
  const status = String(r.status || (r.isPublished === false ? "Draft" : "Published")).trim();
  const maxMarks = Number(r.maxMarks ?? r.max_marks ?? r.totalMarks ?? 100) || 100;
  const obtainedRaw = r.marksObtained ?? r.marks_obtained ?? r.obtainedMarks ?? r.score;
  const marksObtained = obtainedRaw != null && obtainedRaw !== "" ? Number(obtainedRaw) : null;
  const percentage =
    r.percentage != null && r.percentage !== ""
      ? Math.max(0, Math.min(100, Number(r.percentage) || 0))
      : marksObtained != null && maxMarks > 0
      ? Math.max(0, Math.min(100, (marksObtained / maxMarks) * 100))
      : 0;

  return {
    id: r.id ?? r._id ?? `${subject}-${examType}-${idx}`,
    studentName: r.studentName || r.student?.fullName || r.fullName || "",
    enrollmentNo: r.enrollmentNo || r.enrollment_no || r.student?.enrollmentNo || "",
    subject,
    examType,
    branch,
    semester,
    status,
    marksObtained,
    maxMarks,
    percentage,
  };
}

function StudentPerformanceGraph({ records, user, branch }) {
  const points = useMemo(() => {
    return (Array.isArray(records) ? records : []).map((r, i) => ({
      label: r.subject || r.examType || `Item ${i + 1}`,
      sub: r.examType || "",
      pct: Number.isFinite(r.percentage) ? r.percentage : 0,
    }));
  }, [records]);

  const avg = useMemo(() => {
    if (!points.length) return "0.0";
    const sum = points.reduce((acc, p) => acc + p.pct, 0);
    return (sum / points.length).toFixed(1);
  }, [points]);

  const width = 760;
  const height = 260;
  const padL = 48;
  const padR = 24;
  const padT = 24;
  const padB = 48;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  return (
    <div
      className="erp-card p-5"
      style={{
        backdropFilter: "blur(16px)",
        background: "rgba(255,255,255,0.74)",
        border: "1px solid rgba(148,163,184,0.25)",
        borderRadius: "18px",
      }}
    >

      {typeof filteredRecords !== "undefined" && filteredRecords.length > 0 && (
        <div className="erp-card p-4 mb-4">
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Marks Overview</p>
          <ErpBarChart
            items={filteredRecords.slice(0, 8).map((r, i) => ({
              label: r.subject || r.examType || `Item ${i + 1}`,
              value: Number(r.marksObtained ?? r.marks ?? r.score ?? 0) || 0,
              color: "var(--success-text)",
            }))}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold">Student Performance Graph</h3>
          <p className="text-xs text-slate-500">
            {(user?.fullName || "Student")} • {branch || "Assigned Scope"} • Avg: {avg}%
          </p>
        </div>
        <span className="text-xs px-3 py-1 rounded-full bg-blue-600/10 text-blue-700">
          {points.length} {points.length === 1 ? "Assessment" : "Assessments"}
        </span>
      </div>

      {points.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          No performance graph data available yet.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto"
            role="img"
            aria-label="Student Performance Graph"
          >
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = padT + plotH - (tick / 100) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="rgba(148,163,184,0.25)"
                    strokeDasharray="4 4"
                  />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                    {tick}%
                  </text>
                </g>
              );
            })}
            {points.map((p, i) => {
              const slot = plotW / points.length;
              const barW = Math.min(44, Math.max(18, slot * 0.55));
              const x = padL + i * slot + (slot - barW) / 2;
              const barH = (p.pct / 100) * plotH;
              const y = padT + plotH - barH;
              return (
                <g key={`${p.label}-${i}`}>
                  <rect x={x} y={y} width={barW} height={barH} rx="8" fill="#2563eb" opacity="0.88">
                    <title>{`${p.label} (${p.sub}): ${p.pct.toFixed(1)}%`}</title>
                  </rect>
                  <text
                    x={x + barW / 2}
                    y={height - 14}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#334155"
                  >
                    {String(p.label).slice(0, 12)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
 
)}
    </div>
  );
}

export default function Performance() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { user, isScopedViewer, branch: scopedBranch } = useRoleScope();
  const isPerfAdminViewOnly = ["admin", "director"].includes(String(user?.role || "").toLowerCase());
  const perfRole = String(user?.role || "").toLowerCase();
  const canEditPerformance = ["faculty", "hod", "teacher"].includes(perfRole);
  const isPerformanceViewOnly = ["admin", "director", "student", "parent"].includes(String(user?.role || "").toLowerCase());
  const roleLower = String(user?.role || "").toLowerCase();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterBranch, setFilterBranch] = useState("ALL");
  const [filterSem, setFilterSem] = useState("ALL");
  const [filterSubject, setFilterSubject] = useState("ALL");
  const [filterExamType, setFilterExamType] = useState("ALL");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const endpoint = isScopedViewer ? "/performance/me" : "/performance";
    api
      .get(endpoint)
      .catch(() => api.get("/performance"))
      .then((res) => {
        if (!active) return;
        const payload = res?.data;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.records)
          ? payload.records
          : Array.isArray(payload?.data)
          ? payload.data
          : [];
        setRecords(list.map(normalizeRecord));
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.error || err?.message || "Failed to load performance data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isScopedViewer]);

  const toFullBranchLabel = (item) => {
    const raw = typeof item === "string"
      ? item.trim()
      : String(item?.fullLabel || item?.fullName || item?.name || item?.label || item?.code || "").trim();
    const map = {
      "Mech Engg (1634)": "Mechanical Engineering (BTE Code-1634)",
      "ECE (1634)": "Electronics & Communication Engineering (BTE Code-1634)",
      "Civil Engg (1695)": "Civil Engineering (BTE Code-1695)",
      "Electrical Engg (1695)": "Electrical Engineering (BTE Code-1695)",
      "CSE (1695)": "Computer Science & Engineering (BTE Code-1695)",
      "Mech Automobile (1695)": "Mechanical Engineering (Automobile) (BTE Code-1695)",
      "Mech Production (1695)": "Mechanical Engineering (Production) (BTE Code-1695)",
    };
    return map[raw] || raw;
  };
  const branchOptions = useMemo(() => {
    const rawFromRows = (Array.isArray(records) ? records : [])
      .map((r) => r?.branch ?? r?.branchCode ?? r?.department ?? "")
      .filter(Boolean);
    const fallbackList = Array.isArray(ASM_BRANCHES) ? ASM_BRANCHES : [];
    const combined = rawFromRows.length ? [...rawFromRows, ...fallbackList] : fallbackList;
    const seen = new Set();
    const out = [];
    for (const item of combined) {
      const val = typeof item === "string"
        ? item.trim()
        : String(item?.code || item?.shortTab || item?.value || item?.name || "").trim();
      const label = toFullBranchLabel(item);
      if (!val || seen.has(val.toUpperCase())) continue;
      seen.add(val.toUpperCase());
      out.push({ value: val, label: label || val });
    }
    return out;
  }, [records]);

  const subjectOptions = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.subject).filter(Boolean)));
  }, [records]);

  const examTypeOptions = useMemo(() => {
    const fromRows = (Array.isArray(records) ? records : [])
      .map((r) => String(r?.examType || r?.exam || "").trim())
      .filter(Boolean);
    return Array.from(new Set([...["CT-1", "CT-2", "Pre-Boards"], ...fromRows]));
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (isScopedViewer) {
        if (filterSubject !== "ALL" && r.subject !== filterSubject) return false;
      } else {
        if (filterBranch !== "ALL" && r.branch !== filterBranch) return false;
        if (filterSem !== "ALL" && r.semester !== filterSem) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = `${r.studentName} ${r.enrollmentNo} ${r.subject}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
      }
      if (filterExamType !== "ALL" && r.examType !== filterExamType) return false;
      return true;
    });
  }, [records, isScopedViewer, filterSubject, filterBranch, filterSem, search, filterExamType]);

  const summary = useMemo(() => {
    const total = filteredRecords.length;
    if (!total) return { total: 0, avg: "0%", highest: "0%", passRate: "0%" };
    const sum = filteredRecords.reduce((a, r) => a + r.percentage, 0);
    const max = Math.max(...filteredRecords.map((r) => r.percentage));
    const passed = filteredRecords.filter((r) => r.percentage >= 40).length;
    return {
      total,
      avg: `${(sum / total).toFixed(0)}%`,
      highest: `${max.toFixed(0)}%`,
      passRate: `${Math.round((passed / total) * 100)}%`,
    };
  }, [filteredRecords]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Academic Performance</h2>
          <p className="text-sm text-slate-500">
            Live subject marks, grades, percentage summary, and performance analytics.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Total Assessments</div>
          <div className="text-2xl font-semibold mt-1">{summary.total}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Average Score</div>
          <div className="text-2xl font-semibold mt-1 text-blue-600">{summary.avg}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Highest Score</div>
          <div className="text-2xl font-semibold mt-1 text-emerald-600">{summary.highest}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Pass Rate (40% default)</div>
          <div className="text-2xl font-semibold mt-1 text-emerald-700">{summary.passRate}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        {isScopedViewer ? (
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="erp-input"
            aria-label="Filter by Subject"
          >
            <option value="ALL">All Subjects</option>
            {subjectOptions.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, enrollment, subject..."
              className="erp-input"
            />
            {!lockedFacultyBranch && (<select
              value={filterBranch}
              onChange={(e) => setFilterBranch(e.target.value)}
              className="erp-input"
            >
              <option value="ALL">Select Branch</option>
              {branchOptions.map((b) => {
                const val = typeof b === "string" ? b : b.value;
                const lbl = typeof b === "string" ? b : b.label;
                return <option key={val} value={val}>{toFullBranchLabel(lbl) || lbl}</option>;
              })}
            </select>)}
            <select
              value={filterSem}
              onChange={(e) => setFilterSem(e.target.value)}
              className="erp-input"
            >
              <option value="ALL">All Sem (1-6)</option>
              {[1, 2, 3, 4, 5, 6].map((s) => (
                <option key={s} value={String(s)}>
                  Semester {s}
                </option>
              ))}
            </select>
          </>
        )}

        <select
          value={filterExamType}
          onChange={(e) => setFilterExamType(e.target.value)}
          className="erp-input"
        >
          <option value="ALL">All Exam Types</option>
          {examTypeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

</div>

      {error && (
        <div className="erp-card p-4 text-sm text-red-600 border border-red-200">{error}</div>
      )}

      {loading ? (
        <div className="erp-card p-6 text-sm text-slate-500">Loading performance data...</div>
      ) : isScopedViewer ? (
        <StudentPerformanceGraph records={filteredRecords} user={user} branch={scopedBranch} />
      ) : (
        <div className="erp-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="p-3">Student</th>
                <th className="p-3">Branch / Sem</th>
                <th className="p-3">Subject & Exam</th>
                <th className="p-3">Marks</th>
                <th className="p-3">Percentage</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-500">
                    No performance records found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="p-3">{r.studentName || r.enrollmentNo || "-"}</td>
                    <td className="p-3">{`${r.branch || "-"} / ${r.semester || "-"}`}</td>
                    <td className="p-3">{`${r.subject} (${r.examType})`}</td>
                    <td className="p-3">
                      {r.marksObtained != null ? `${r.marksObtained} / ${r.maxMarks}` : "-"}
                    </td>
                    <td className="p-3">{`${r.percentage.toFixed(1)}%`}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}