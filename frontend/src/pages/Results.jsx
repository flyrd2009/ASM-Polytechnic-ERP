import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useRoleScope } from "../hooks/useRoleScope";

const EXAM_TABS = [
  { id: "ct1", label: "CT-1" },
  { id: "ct2", label: "CT-2" },
  { id: "preboard", label: "Pre-Boards" },
];

function normalizeExamType(val) {
  const s = String(val || "").toLowerCase().replace(/[\s_-]+/g, "");
  if (s.includes("ct1") || s.includes("classtest1") || s === "1") return "ct1";
  if (s.includes("ct2") || s.includes("classtest2") || s === "2") return "ct2";
  if (s.includes("preboard") || s.includes("preboards") || s.includes("pre")) return "preboard";
  return "ct1";
}

function normalizeRow(raw, idx, fallbackExam) {
  const r = raw || {};
  const obtained = Number(r.marksObtained ?? r.obtained ?? r.marks ?? r.score ?? 0);
  const maxMarks = Number(r.maxMarks ?? r.totalMarks ?? r.fullMarks ?? r.outOf ?? 30);
  const examType = normalizeExamType(r.examType || r.exam || r.type || r.assessment || fallbackExam);

  return {
    id: r.id ?? r._id ?? `${examType}-${idx}`,
    examType,
    subjectCode: String(r.subjectCode || r.subject_code || r.code || "").trim(),
    subjectName: String(r.subjectName || r.subject || r.title || "Subject").trim(),
    obtained: Number.isFinite(obtained) ? obtained : 0,
    maxMarks: Number.isFinite(maxMarks) && maxMarks > 0 ? maxMarks : 30,
    status: String(r.status || (obtained >= maxMarks * 0.4 ? "Pass" : "Needs Review")).trim(),
    remarks: String(r.remarks || r.note || "").trim(),
  };
}

export default function Results() {
  const { user, isScopedViewer, branch: scopedBranch, semester: scopedSemester } = useRoleScope();
  const studentBranch = String(scopedBranch || user?.branch || user?.department || "").trim();
  const studentSem = String(scopedSemester || user?.semester || user?.currentSemester || "").trim();

  const [activeExam, setActiveExam] = useState("ct1");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const params = { exam: activeExam };
    if (studentBranch) params.branch = studentBranch;
    if (studentSem) params.semester = studentSem;

    const endpoints = ["/results/my", "/results", "/assessments/results"];

    (async () => {
      let loaded = false;
      for (const ep of endpoints) {
        try {
          const res = await api.get(ep, { params });
          if (!active) return;
          const d = res?.data;
          const list = Array.isArray(d)
            ? d
            : Array.isArray(d?.results)
            ? d.results
            : Array.isArray(d?.records)
            ? d.records
            : Array.isArray(d?.data)
            ? d.data
            : [];
          if (list.length > 0 || ep === endpoints[endpoints.length - 1]) {
            setRows(list.map((item, i) => normalizeRow(item, i, activeExam)));
            loaded = true;
            break;
          }
        } catch {
          // try next endpoint
        }
      }
      if (!active) return;
      if (!loaded) {
        setRows([]);
        if (!isScopedViewer) {
          setError("Could not load CT-1 / CT-2 / Pre-Boards results.");
        }
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [activeExam, studentBranch, studentSem, isScopedViewer]);

  const examRows = useMemo(
    () => rows.filter((r) => normalizeExamType(r.examType) === activeExam),
    [rows, activeExam]
  );

  const summary = useMemo(() => {
    const totalObtained = examRows.reduce((acc, r) => acc + r.obtained, 0);
    const totalMax = examRows.reduce((acc, r) => acc + r.maxMarks, 0);
    const pct = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(1) : "0.0";
    return { totalObtained, totalMax, pct, count: examRows.length };
  }, [examRows]);

  const activeLabel = EXAM_TABS.find((t) => t.id === activeExam)?.label || "CT-1";

  return (
    <div className="space-y-5 w-full max-w-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">CT-1, CT-2 &amp; Pre-Boards Results</h1>
          <p className="text-sm text-slate-500">
            Read-Only Assessment View
            {studentBranch ? ` • ${studentBranch}` : ""}
            {studentSem ? ` • Sem ${studentSem}` : ""}
          </p>
        </div>
        <span className="erp-badge erp-badge-secondary">View Only</span>
      </div>

      <div className="erp-card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Exam Results">
          {EXAM_TABS.map((tab) => {
            const selected = activeExam === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveExam(tab.id)}
                className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition"
                style={{
                  background: selected ? "var(--brand-primary)" : "var(--glass-bg-strong)",
                  color: selected ? "#ffffff" : "var(--text-secondary)",
                  border: selected ? "none" : "1px solid var(--glass-border)",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 px-2">
          {activeLabel}: <strong>{summary.totalObtained}</strong> / {summary.totalMax} ({summary.pct}%)
        </div>
      </div>

      {error && !isScopedViewer && (
        <div className="erp-alert erp-alert-danger">{error}</div>
      )}

      <div className="erp-card overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading {activeLabel} results...</div>
        ) : examRows.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No {activeLabel} result published yet (View-Only).
          </div>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200/70 text-left text-xs uppercase text-slate-500">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Marks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {examRows.map((r) => (
                <tr key={r.id} className="border-b border-slate-200/40 last:border-none">
                  <td className="py-3 px-4 font-mono text-xs">{r.subjectCode || "-"}</td>
                  <td className="py-3 px-4 font-medium">{r.subjectName}</td>
                  <td className="py-3 px-4">
                    <strong>{r.obtained}</strong> / {r.maxMarks}
                  </td>
                  <td className="py-3 px-4">
                    <span className="erp-badge erp-badge-secondary">{r.status}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{r.remarks || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}