import { useState, useEffect, useCallback, useMemo } from "react";
import { useRoleScope } from "../hooks/useRoleScope";
import YearBranchSemesterPicker from "../components/YearBranchSemesterPicker";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const BRANCH_OPTIONS = ASM_BRANCHES.map((b) => (typeof b === "string" ? b : b?.name)).filter(Boolean);
const TYPES = ["theory", "practical", "project", "elective"];

function csvCell(val) {
  let s = String(val == null ? "" : val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function pillStyle(kind) {
  if (kind === "active" || kind === "theory") return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  if (kind === "inactive") return { background: "rgba(100, 116, 139, 0.18)", color: "#64748b" };
  if (kind === "practical") return { background: "rgba(59, 130, 246, 0.16)", color: "#2563eb" };
  if (kind === "project") return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
  return { background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" };
}

export default function Subjects() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
const { isScopedViewer: __subjScoped } = useRoleScope();
  const [tab, setTab] = useState("subjects"); // subjects | assignments | departments
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [meta, setMeta] = useState({
    departments: [],
    facultyOptions: [],
    hodOptions: [],
    canManageSubjects: false,
    canManageDepartments: false,
    isHod: false,
    hodBranchCode: null,
  });
  const [subjects, setSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [scope, setScope] = useState("");
  const [userBranch, setUserBranch] = useState(null);
  const [userSemester, setUserSemester] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [subYear, setSubYear] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [semFilter, setSemFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  // Subject create/edit form
  const [editingSubId, setEditingSubId] = useState(null);
  const [subForm, setSubForm] = useState({
    code: "",
    name: "",
    branch: BRANCH_OPTIONS[0] || "Computer Science & Engineering",
    semester: "1",
    subjectType: "theory",
    credits: "4",
    maxMarks: "100",
  });

  // Faculty Assignment form
  const [assignForm, setAssignForm] = useState({
    facultyUserId: "",
    subjectId: "",
    section: "A",
    academicSession: "2026-27",
  });

  // Department form (Admin only)
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [deptForm, setDeptForm] = useState({
    name: "",
    code: "",
    hodUserId: "",
    description: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const subParams = {};
      if (branchFilter && branchFilter !== "ALL") subParams.branch = branchFilter;
      if (semFilter) subParams.semester = semFilter;
      if (typeFilter) subParams.subjectType = typeFilter;
      if (search.trim()) subParams.search = search.trim();
      if (includeInactive) subParams.includeInactive = "true";

      const [mRes, sRes, aRes] = await Promise.all([
        api.get("/subjects/meta"),
        api.get("/subjects", { params: subParams }),
        api.get("/subjects/assignments", { params: includeInactive ? { includeInactive: "true" } : {} }),
      ]);

      setMeta({
        departments: Array.isArray(mRes.data?.departments) ? mRes.data.departments : [],
        facultyOptions: Array.isArray(mRes.data?.facultyOptions) ? mRes.data.facultyOptions : [],
        hodOptions: Array.isArray(mRes.data?.hodOptions) ? mRes.data.hodOptions : [],
        canManageSubjects: Boolean(mRes.data?.canManageSubjects),
        canManageDepartments: Boolean(mRes.data?.canManageDepartments),
        isHod: Boolean(mRes.data?.isHod),
        hodBranchCode: mRes.data?.hodBranchCode || null,
      });
      setSubjects(Array.isArray(sRes.data?.subjects) ? sRes.data.subjects : []);
      setScope(String(sRes.data?.scope || ""));
      setUserBranch(sRes.data?.userBranch || null);
      setUserSemester(sRes.data?.userSemester || null);
      setAssignments(Array.isArray(aRes.data?.assignments) ? aRes.data.assignments : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load subjects module."));
    } finally {
      setLoading(false);
    }
  }, [branchFilter, semFilter, typeFilter, search, includeInactive]);

  useRealtimeSync(["Subject","Department","FacultyAssignment"], loadData);
  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSubjects = useMemo(() => subjects.filter((s) => s.isActive), [subjects]);

  const scopeBadge = useMemo(() => {
    if (scope === "admin_all") return "Admin Full CRUD (Soft Delete)";
    if (scope === "hod_department") return "HOD Manage" + (meta.hodBranchCode ? " • " + meta.hodBranchCode : "");
    if (scope === "assigned_only") return "Assigned Subjects Only";
    if (scope === "own_semester") return "My Semester" + (userBranch ? ": " + userBranch : "") + (userSemester ? " • Sem " + userSemester : "");
    if (scope === "linked_children") return "Linked Child Subjects";
    return "Read-Only View";
  }, [scope, meta.hodBranchCode, userBranch, userSemester]);

  const showGlobalFilters = scope === "admin_all" || scope === "hod_department";

  async function handleSaveSubject(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!subForm.code.trim() || !subForm.name.trim()) {
      setError("Subject Code and Name are required.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        code: subForm.code.trim(),
        name: subForm.name.trim(),
        branch: subForm.branch,
        semester: Number(subForm.semester),
        subjectType: subForm.subjectType,
        credits: Number(subForm.credits),
        maxMarks: Number(subForm.maxMarks),
      };
      const { data } = editingSubId
        ? await api.patch("/subjects/" + editingSubId, payload)
        : await api.post("/subjects", payload);
      setInfo(data?.message || "Subject saved.");
      setEditingSubId(null);
      setSubForm((p) => ({ ...p, code: "", name: "" }));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save subject."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSubject(s) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/subjects/" + s.id + "/status", { isActive: !s.isActive });
      setInfo(data?.message || "Status updated.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not change status."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAssignment(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!assignForm.facultyUserId || !assignForm.subjectId) {
      setError("Select both a Faculty member and a Subject.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post("/subjects/assignments", assignForm);
      setInfo(data?.message || "Faculty assigned.");
      setAssignForm((p) => ({ ...p, subjectId: "" }));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not assign faculty."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAssignment(a) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/subjects/assignments/" + a.id + "/status", { isActive: !a.isActive });
      setInfo(data?.message || "Assignment updated.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update assignment."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDept(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!deptForm.name.trim()) {
      setError("Department name is required.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: deptForm.name.trim(),
        code: deptForm.code.trim(),
        hodUserId: deptForm.hodUserId || "",
        description: deptForm.description.trim(),
      };
      const { data } = editingDeptId
        ? await api.patch("/subjects/departments/" + editingDeptId, payload)
        : await api.post("/subjects/departments", payload);
      setInfo(data?.message || "Department saved.");
      setEditingDeptId(null);
      setDeptForm({ name: "", code: "", hodUserId: "", description: "" });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save department."));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDept(d) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/subjects/departments/" + d.id + "/status", { isActive: !d.isActive });
      setInfo(data?.message || "Department updated.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update department."));
    } finally {
      setBusy(false);
    }
  }

  function exportSubjectsCsv() {
    const headers = ["Code", "Name", "Branch", "Branch Code", "Semester", "Type", "Credits", "Max Marks", "Status"];
    const rows = subjects.map((s) =>
      [s.code, s.name, s.branch, s.branchCode, s.semester, s.subjectType, s.credits, s.maxMarks, s.isActive ? "Active" : "Inactive"]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-erp-subjects-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const tabs = [
    { id: "subjects", label: "Subjects (" + subjects.length + ")" },
    
    ...(!__subjScoped ? [{ id: "departments", label: "Departments (" + meta.departments.length + ")" },] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 mb-4" data-role-chart="Subjects">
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
              {__subjScoped ? "Subjects" : "Subjects & Departments"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold" style={pillStyle("default")}>
              {scopeBadge}
            </span>
          </div>
          <p className="text-xs sm:text-sm mt-0.5 mb-0" style={{ color: "var(--text-muted)" }}>
            {__subjScoped ? "Branch-wise curriculum and scoped subjects" : "Branch-wise curriculum, HOD department mapping, and scoped faculty-class assignments"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {meta.canManageSubjects && (
            <button type="button" onClick={exportSubjectsCsv} disabled={subjects.length === 0} className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
              Export CSV
            </button>
          )}
          <button type="button" onClick={loadData} disabled={loading} className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </div>

      {info && <div className="erp-alert erp-alert-info" role="status">{info}</div>}
      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      <div className="flex flex-wrap gap-1.5" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              background: tab === t.id ? "var(--brand-primary)" : "var(--glass-bg-strong)",
              color: tab === t.id ? "#ffffff" : "var(--text-secondary)",
              border: tab === t.id ? "none" : "1px solid var(--glass-border)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SUBJECTS */}
      {tab === "subjects" && (
        <div className="space-y-3">
          {meta.canManageSubjects && (
            <form onSubmit={handleSaveSubject} className="rounded-2xl p-4 space-y-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                {editingSubId ? "Edit Subject" : "Add New Subject"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <input type="text" value={subForm.code} onChange={(e) => setSubForm((p) => ({ ...p, code: e.target.value }))} placeholder="Subject Code (e.g. CS301)" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                <input type="text" value={subForm.name} onChange={(e) => setSubForm((p) => ({ ...p, name: e.target.value }))} placeholder="Subject Name (e.g. DBMS)" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                <div className="sm:col-span-2">
                  <YearBranchSemesterPicker
                    year={subYear}
                    branch={subForm.branch}
                    semester={subForm.semester ? Number(subForm.semester) : ""}
                    includeAllOption={false}
                    onChange={({ year: y, branch: b, semester: s }) => {
                      setSubYear(y);
                      setSubForm((p) => ({ ...p, branch: b, semester: s ? String(s) : "" }));
                    }}
                  />
                </div>
                <select value={subForm.subjectType} onChange={(e) => setSubForm((p) => ({ ...p, subjectType: e.target.value }))} className="px-3 py-2 rounded-xl outline-none capitalize" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  {TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
                </select>
                <input type="number" step="0.5" min="0.5" max="12" value={subForm.credits} onChange={(e) => setSubForm((p) => ({ ...p, credits: e.target.value }))} placeholder="Credits" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                <input type="number" min="10" max="500" value={subForm.maxMarks} onChange={(e) => setSubForm((p) => ({ ...p, maxMarks: e.target.value }))} placeholder="Max Marks" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                <div className="flex gap-2">
                  <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                    {editingSubId ? "Update" : "+ Add Subject"}
                  </button>
                  {editingSubId && (
                    <button type="button" onClick={() => { setEditingSubId(null); setSubForm((p) => ({ ...p, code: "", name: "" })); }} className="px-3 py-2 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}

          <div className="rounded-2xl p-3 flex flex-wrap gap-2.5 items-center text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code or subject name..." className="flex-1 min-w-[180px] px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            {showGlobalFilters && (
              <>
                <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  <option value="ALL">All Branches</option>
                  {BRANCH_OPTIONS.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
                </select>
                <select value={semFilter} onChange={(e) => setSemFilter(e.target.value)} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  <option value="">All Semesters</option>
                  {[1, 2, 3, 4, 5, 6].map((s) => <option key={s} value={String(s)}>Sem {s}</option>)}
                </select>
              </>
            )}
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-xl outline-none capitalize" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <option value="">All Types</option>
              {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            {meta.canManageSubjects && (
              <label className="flex items-center gap-1.5 cursor-pointer" style={{ color: "var(--text-secondary)" }}>
                <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} />
                Show Inactive
              </label>
            )}
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Subject Name</th>
                    <th className="py-2.5 px-3">Branch</th>
                    <th className="py-2.5 px-3">Sem</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Credits / Marks</th>
                    <th className="py-2.5 px-3">Status</th>
                    {meta.canManageSubjects && <th className="py-2.5 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {subjects.length === 0 ? (
                    <tr>
                      <td colSpan={meta.canManageSubjects ? 8 : 7} className="erp-table-empty py-8 text-center" style={{ color: "var(--text-muted)" }}>
                        {scope === "assigned_only"
                          ? "No subjects are assigned to you yet. Ask Admin or HOD to assign your classes."
                          : "No subjects found for this filter."}
                      </td>
                    </tr>
                  ) : (
                    subjects.map((s) => (
                      <tr key={s.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3 font-mono font-bold" style={{ color: "var(--brand-primary)" }}>{s.code}</td>
                        <td className="py-2.5 px-3 font-semibold">{s.name}</td>
                        <td className="py-2.5 px-3">{s.branch} ({s.branchCode})</td>
                        <td className="py-2.5 px-3 font-mono">Sem {s.semester}</td>
                        <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(s.subjectType)}>{s.subjectType}</span></td>
                        <td className="py-2.5 px-3 font-mono">{s.credits} cr / {s.maxMarks}m</td>
                        <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style={pillStyle(s.isActive ? "active" : "inactive")}>{s.isActive ? "Active" : "Inactive"}</span></td>
                        {meta.canManageSubjects && (
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" onClick={() => { setEditingSubId(s.id); setSubForm({ code: s.code, name: s.name, branch: s.branch, semester: String(s.semester), subjectType: s.subjectType, credits: String(s.credits), maxMarks: String(s.maxMarks) }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                              Edit
                            </button>
                            <button type="button" disabled={busy} onClick={() => handleToggleSubject(s)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: s.isActive ? "rgba(239, 68, 68, 0.14)" : "rgba(16, 185, 129, 0.16)", color: s.isActive ? "#ef4444" : "#10b981", border: "none" }}>
                              {s.isActive ? "Deactivate" : "Reactivate"}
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
      )}

      {/* TAB 2: FACULTY ASSIGNMENTS */}
      {false && (
        <div className="space-y-3">
          {meta.canManageSubjects && (
            <form onSubmit={handleSaveAssignment} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Faculty Member *</label>
                <select value={assignForm.facultyUserId} onChange={(e) => setAssignForm((p) => ({ ...p, facultyUserId: e.target.value }))} className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  <option value="">Select Faculty</option>
                  {meta.facultyOptions.map((f) => (
                    <option key={f.id} value={f.id}>{f.fullName} ({f.loginId})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Subject *</label>
                <select value={assignForm.subjectId} onChange={(e) => setAssignForm((p) => ({ ...p, subjectId: e.target.value }))} className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  <option value="">Select Subject</option>
                  {activeSubjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} - {s.name} ({s.branchCode} Sem {s.semester})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Section</label>
                <input type="text" value={assignForm.section} onChange={(e) => setAssignForm((p) => ({ ...p, section: e.target.value }))} placeholder="A" className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Session</label>
                <input type="text" value={assignForm.academicSession} onChange={(e) => setAssignForm((p) => ({ ...p, academicSession: e.target.value }))} placeholder="2026-27" className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                + Assign
              </button>
            </form>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Faculty</th>
                    <th className="py-2.5 px-3">Class</th>
                    <th className="py-2.5 px-3">Section / Session</th>
                    <th className="py-2.5 px-3">Status</th>
                    {meta.canManageSubjects && <th className="py-2.5 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {assignments.length === 0 ? (
                    <tr><td colSpan={meta.canManageSubjects ? 6 : 5} className="erp-table-empty py-8 text-center" style={{ color: "var(--text-muted)" }}>No faculty assignments found.</td></tr>
                  ) : (
                    assignments.map((a) => (
                      <tr key={a.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-bold mr-1.5" style={{ color: "var(--brand-primary)" }}>{a.subjectCode}</span>
                          {a.subjectName}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold">{a.facultyName}</div>
                          <div className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>{a.facultyLoginId}</div>
                        </td>
                        <td className="py-2.5 px-3">{a.branchCode} • Sem {a.semester}</td>
                        <td className="py-2.5 px-3 font-mono">Sec {a.section} • {a.academicSession}</td>
                        <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style={pillStyle(a.isActive ? "active" : "inactive")}>{a.isActive ? "Active" : "Inactive"}</span></td>
                        {meta.canManageSubjects && (
                          <td className="py-2.5 px-3 text-right">
                            <button type="button" disabled={busy} onClick={() => handleToggleAssignment(a)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: a.isActive ? "rgba(239, 68, 68, 0.14)" : "rgba(16, 185, 129, 0.16)", color: a.isActive ? "#ef4444" : "#10b981", border: "none" }}>
                              {a.isActive ? "Deactivate" : "Reactivate"}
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
      )}

      {/* TAB 3: DEPARTMENTS */}
      {tab === "departments" && (
        <div className="space-y-3">
          {meta.canManageDepartments && (
            <form onSubmit={handleSaveDept} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <input type="text" value={deptForm.name} onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))} placeholder="Department Name *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="text" value={deptForm.code} onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value }))} placeholder="Code (e.g. CS)" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <select value={deptForm.hodUserId} onChange={(e) => setDeptForm((p) => ({ ...p, hodUserId: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                <option value="">No HOD Assigned</option>
                {meta.hodOptions.map((h) => (
                  <option key={h.id} value={h.id}>{h.fullName} ({h.loginId})</option>
                ))}
              </select>
              <input type="text" value={deptForm.description} onChange={(e) => setDeptForm((p) => ({ ...p, description: e.target.value }))} placeholder="Short description" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                  {editingDeptId ? "Update" : "+ Add Dept"}
                </button>
                {editingDeptId && (
                  <button type="button" onClick={() => { setEditingDeptId(null); setDeptForm({ name: "", code: "", hodUserId: "", description: "" }); }} className="px-3 py-2 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">HOD</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Status</th>
                    {meta.canManageDepartments && <th className="py-2.5 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {meta.departments.map((d) => (
                    <tr key={d.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                      <td className="py-2.5 px-3 font-mono font-bold" style={{ color: "var(--brand-primary)" }}>{d.code}</td>
                      <td className="py-2.5 px-3 font-semibold">{d.name}</td>
                      <td className="py-2.5 px-3">{d.hodName || "-"}</td>
                      <td className="py-2.5 px-3" style={{ color: "var(--text-secondary)" }}>{d.description || "-"}</td>
                      <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold" style={pillStyle(d.isActive ? "active" : "inactive")}>{d.isActive ? "Active" : "Inactive"}</span></td>
                      {meta.canManageDepartments && (
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => { setEditingDeptId(d.id); setDeptForm({ name: d.name, code: d.code, hodUserId: d.hodUserId || "", description: d.description || "" }); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                            Edit
                          </button>
                          <button type="button" disabled={busy} onClick={() => handleToggleDept(d)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: d.isActive ? "rgba(239, 68, 68, 0.14)" : "rgba(16, 185, 129, 0.16)", color: d.isActive ? "#ef4444" : "#10b981", border: "none" }}>
                            {d.isActive ? "Deactivate" : "Reactivate"}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}