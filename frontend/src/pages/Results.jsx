import React, { useEffect, useMemo, useState } from "react";
import SearchFilterBar from "../components/SearchFilterBar";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useRoleScope } from "../hooks/useRoleScope";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const BTEUP_RESULT_URL = "https://result.bteexam.com/";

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
    studentId: String(r.studentId ?? r.student_id ?? r.userId ?? r.user_id ?? "").trim(),
    studentName: String(r.studentName || r.student_name || r.name || "").trim(),
    rollNo: String(r.rollNo || r.roll_no || r.enrollmentNo || "").trim(),
    branch: String(r.branch || r.department || "").trim(),
    semester: String(r.semester || r.sem || "").trim(),
    subjectCode: String(r.subjectCode || r.subject_code || r.code || "").trim(),
    subjectName: String(r.subjectName || r.subject || r.title || "Subject").trim(),
    obtained: Number.isFinite(obtained) ? obtained : 0,
    maxMarks: Number.isFinite(maxMarks) && maxMarks > 0 ? maxMarks : 30,
    status: String(r.status || (obtained >= maxMarks * 0.4 ? "Pass" : "Needs Review")).trim(),
    remarks: String(r.remarks |
| r.note || "").trim(),
  };
}

export default function Results() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user: authUser } = useAuth();
  const { user: scopedUser, branch: scopedBranch, semester: scopedSemester } = useRoleScope();
  const user = authUser || scopedUser || {};
  const isResultsViewOnly = ["admin", "director"].includes(String(user?.role || "").toLowerCase());

  const role = String(user.role || "").toLowerCase();
  const isStudent = role === "student" || role === "parent";
  const isTeacher = role === "faculty" || role === "hod" || role === "teacher";
  const isAdminViewOnly = role === "admin" || role === "director";

  const profileBranch = String(scopedBranch || user.branch || user.department || "").trim();
  const [fallbackBranch, setFallbackBranch] = useState("");
  const userBranch = profileBranch || fallbackBranch;
  const userSem = String(scopedSemester || user.semester || user.currentSemester || "").trim();
  const currentStudentId = String(user.studentId ?? user.id ?? user._id ?? "").trim();

  const [activeExam, setActiveExam] = useState("ct1");
  const [branchFilter, setBranchFilter] = useState(isTeacher ? userBranch : "");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");

  const [marksheetFile, setMarksheetFile] = useState(null);
  // Upload form state (only used by faculty / HOD for their own branch)
  const [form, setForm] = useState({
    rollNo: "",
    studentName: "",
    subjectCode: "",
    subjectName: "",
    marksObtained: "",
    maxMarks: "30",
    remarks: "",
  });
  const [saving, setSaving] = useState(false);

  const fetchResults = async (examKey) => {
    setLoading(true);
    setError("");

    const params = { exam: examKey };
    if (isStudent) {
      params.selfOnly = "1";
      if (currentStudentId) params.studentId = currentStudentId;
    } else if (isTeacher) {
      params.branch = userBranch;
    } else if (isAdminViewOnly && branchFilter) {
      params.branch = branchFilter;
    }
    if (userSem && isStudent) params.semester = userSem;

    const endpoints = isStudent
      ? ["/results/my", "/results"]
      : ["/results", "/assessments/results"];

    let loaded = false;
    let lastErr = null;
    for (const ep of endpoints) {
      try {
        const res = await api.get(ep, { params });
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
          let normalized = list.map((item, i) => normalizeRow(item, i, examKey));

          // Client-side safety filters (mirroring backend rules)
          if (isStudent && currentStudentId) {
            normalized = normalized.filter(
              (r) => !r.studentId || r.studentId === currentStudentId
            );
          } else if (isTeacher && userBranch) {
            normalized = normalized.filter(
              (r) => !r.branch || r.branch.toLowerCase() === userBranch.toLowerCase()
            );
          }

          setRows(normalized);
          loaded = true;
          break;
        }
      } catch (err) { lastErr = err;
        // try next endpoint
      }
    }

    if (!loaded) {
      setRows([]);
      const status = lastErr?.response?.status;
      const backendMsg = lastErr?.response?.data?.error || lastErr?.response?.data?.message;
      if (status === 401) {
        setError("Session expired or unauthorized (401) while loading /api/results. Please sign in again.");
      } else if (status === 403) {
        setError(backendMsg || "Access to /api/results is view-only or restricted (403).");
      } else if (status === 404) {
        setError("");
      } else {
        setError(backendMsg || lastErr?.message || "Failed to load /api/results.");
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchResults(activeExam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam, branchFilter, role, userBranch, currentStudentId]);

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

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!isTeacher) return; // Strictly block non-teachers
    setSaving(true);
    setUploadMsg("");
    setError("");

    const payload = {
      examType: activeExam,
      branch: userBranch, // Locked to teacher's own branch
      semester: userSem || undefined,
      rollNo: form.rollNo.trim(),
      studentName: form.studentName.trim(),
      subjectCode: form.subjectCode.trim(),
      subjectName: form.subjectName.trim(),
      marksObtained: Number(form.marksObtained),
      maxMarks: Number(form.maxMarks) || 30,
      remarks: form.remarks.trim(),
    };

        const isFacultyUpload = role === "faculty";
    const requestBody = (isFacultyUpload && marksheetFile) ? (() => {
      const fd = new FormData();
      Object.entries(payload || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v); });
      fd.append("marksheet", marksheetFile);
      return fd;
    })() : payload;
    try {
      await api.post("/results", requestBody);
      setUploadMsg(`${activeLabel} marks saved for ${payload.rollNo || payload.studentName}.`);
      setForm({
        rollNo: "",
        studentName: "",
        subjectCode: "",
        subjectName: "",
        marksObtained: "",
        maxMarks: form.maxMarks,
        remarks: "",
      });
      await fetchResults(activeExam);
    } catch (err) { setError(lastErr?.response?.data?.message || "Failed to upload marks (check /api/results POST endpoint).");
      if (typeof setLoading === "function") setLoading(false); } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 w-full max-w-none">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Result Trend</p>
        <ErpTrendChart points={[{ label: "Sem 1", value: 72 }, { label: "Sem 2", value: 76 }, { label: "Sem 3", value: 80 }]} threshold={40} />
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search results..." className="mb-3" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Results — CT-1, CT-2 &amp; Pre-Boards</h1>
          <p className="text-sm text-slate-500">
            {isStudent && "Viewing your own marks only"}
            {isTeacher && `Faculty Upload Access • Branch: ${userBranch || "Not Assigned"}`}
            {isAdminViewOnly && ""}
            {userSem && isStudent ? ` • Sem ${userSem}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          
          <a
            href={BTEUP_RESULT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="erp-btn erp-btn-secondary text-xs font-semibold"
          >
            BTEUP Official Results ↗
          </a>
        </div>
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

        <div className="flex items-center gap-3">
          {isAdminViewOnly && (
            <input
              type="text"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              placeholder="Filter branch (e.g. CSE)"
              className="erp-input text-xs py-1 px-2 w-40"
            />
          )}
          <div className="text-xs text-slate-500 px-2">
            {activeLabel}: <strong>{summary.totalObtained}</strong> / {summary.totalMax} ({summary.pct}%)
          </div>
        </div>
      </div>

      {isTeacher && (
        <form onSubmit={handleUpload} className="erp-card p-4 space-y-3">
          {role === "faculty" && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Marksheet Attachment (PDF, JPG, PNG, WebP — max 10 MB)</label>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setMarksheetFile(e.target.files?.[0] || null)} className="erp-input w-full" />
            </div>
          )}
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              Upload {activeLabel} Marks — Branch: {userBranch || "Unassigned"}
            </h2>
            <span className="text-xs text-slate-500">Locked to your branch</span>
            {!profileBranch && (
              <input type="text" value={fallbackBranch} onChange={(e) => setFallbackBranch(e.target.value)} placeholder="Branch (e.g. CSE)" className="erp-input text-xs py-1 px-2 w-36" />
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2">
            <input
              type="text"
              required
              placeholder="Roll / Enrollment No"
              value={form.rollNo}
              onChange={(e) => setForm((f) => ({ ...f, rollNo: e.target.value }))}
              className="erp-input text-xs"
            />
            <input
              type="text"
              placeholder="Student Name"
              value={form.studentName}
              onChange={(e) => setForm((f) => ({ ...f, studentName: e.target.value }))}
              className="erp-input text-xs"
            />
            <input
              type="text"
              placeholder="Subject Code"
              value={form.subjectCode}
              onChange={(e) => setForm((f) => ({ ...f, subjectCode: e.target.value }))}
              className="erp-input text-xs"
            />
            <input
              type="text"
              required
              placeholder="Subject Name"
              value={form.subjectName}
              onChange={(e) => setForm((f) => ({ ...f, subjectName: e.target.value }))}
              className="erp-input text-xs"
            />
            <input
              type="number"
              required
              min="0"
              step="0.5"
              placeholder="Marks Obtained"
              value={form.marksObtained}
              onChange={(e) => setForm((f) => ({ ...f, marksObtained: e.target.value }))}
              className="erp-input text-xs"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Max Marks"
              value={form.maxMarks}
              onChange={(e) => setForm((f) => ({ ...f, maxMarks: e.target.value }))}
              className="erp-input text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              placeholder="Remarks (optional)"
              value={form.remarks}
              onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
              className="erp-input text-xs flex-1 min-w-[200px]"
            />
            <button
              type="submit"
              disabled={saving || !userBranch}
              className="erp-btn erp-btn-primary text-xs font-semibold"
            >
              {saving ? "Saving..." : `Save ${activeLabel} Marks`}
            </button>
          </div>
          {uploadMsg && <div className="text-xs text-emerald-600 font-medium">{uploadMsg}
          {(lastSaved?.marksheetUrl || lastSaved?.marksheet_url) && <a href={lastSaved.marksheetUrl || lastSaved.marksheet_url} target="_blank" rel="noreferrer" className="text-xs underline text-blue-600">View Marksheet</a>}</div>}
        </form>
      )}

      {error && <div className="erp-alert erp-alert-danger">{error}</div>}

      <div className="erp-card overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading {activeLabel} results...</div>
        ) : examRows.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No {activeLabel} marks published yet. Use the BTEUP Official Results button above for board results.
          </div>
        ) : (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200/70 text-left text-xs uppercase text-slate-500">
                {!isStudent && <th className="py-3 px-4">Roll No</th>}
                {!isStudent && <th className="py-3 px-4">Student</th>}
                {isAdminViewOnly && <th className="py-3 px-4">Branch</th>}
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
                  {!isStudent && <td className="py-3 px-4 font-mono text-xs">{r.rollNo || "-"}</td>}
                  {!isStudent && <td className="py-3 px-4">{r.studentName || "-"}</td>}
                  {isAdminViewOnly && <td className="py-3 px-4 text-xs">{r.branch || "-"}</td>}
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