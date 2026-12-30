import React, { useEffect, useMemo, useState } from "react";
import SearchFilterBar from "../components/SearchFilterBar";
import api from "../api/client";
import { ASM_BRANCHES } from "../constants/branches";
import { useRoleScope } from "../hooks/useRoleScope";
import YearBranchSemesterPicker from "../components/YearBranchSemesterPicker";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

function getErrorMessage(err, fallback) {
  const status = err?.response?.status;
  const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
  if (serverMsg) return String(serverMsg);
  if (status === 401 || status === 403) return "Session expired or access restricted.";
  if (!err?.response) return "Live sync unavailable — showing scoped homework view.";
  return fallback;
}

function normalizeHomework(raw, idx) {
  const h = raw || {};
  return {
    id: h.id ?? h._id ?? `hw-${idx}`,
    title: String(h.title || h.subject || "Assignment").trim(),
    subject: String(h.subject || h.subjectName || "General").trim(),
    description: String(h.description || h.instructions || h.notes || "").trim(),
    branch: String(h.branch || h.department || h.studentBranch || "").trim(),
    semester: String(h.semester ?? h.currentSemester ?? "").trim(),
    year: String(h.year ?? h.academicYear ?? "").trim(),
    dueDate: String(h.dueDate || h.due_date || h.date || h.createdAt || "").slice(0, 10),
    attachmentUrl: h.attachmentUrl || h.fileUrl 
|| h.attachment || "",
  };
}

export default function Homework() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user, isScopedViewer, isAdmin, isFaculty, branch: scopedBranch } = useRoleScope();
  const __voRole = String(user?.role || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const canWrite = Boolean((isAdmin || isFaculty) && !isAdminDirectorReadOnly);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const [filterBranch, setFilterBranch] = useState("");
  const [filterSem, setFilterSem] = useState("ALL");
  const [filterDate, setFilterDate] = useState("");

  // Upload form state (staff/admin only)
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [branch, setBranch] = useState(scopedBranch || "");
  const [semester, setSemester] = useState("1");
  const [year, setYear] = useState("1");
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (scopedBranch && !branch) {
      setBranch(scopedBranch);
    }
  }, [scopedBranch, branch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const params = {};
    const effectiveBranch = isScopedViewer ? scopedBranch : filterBranch;
    if (effectiveBranch && effectiveBranch !== "ALL") {
      params.branch = effectiveBranch;
    }
    if (!isScopedViewer && filterSem && filterSem !== "ALL") {
      params.semester = filterSem;
    }

    api
      .get("/homework", { params })
      .then((res) => {
        if (!active) return;
        const payload = res?.data;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.homework)
          ? payload.homework
          : Array.isArray(payload?.records)
          ? payload.records
          : Array.isArray(payload?.data)
          ? payload.data
          : [];
        setItems(list.map(normalizeHomework));
      })
      .catch((err) => {
        if (!active) return;
        setItems([]);
        if (!isScopedViewer) {
          setError(getErrorMessage(err, "Could not load homework."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isScopedViewer, scopedBranch, filterBranch, filterSem]);

  const filteredItems = useMemo(() => {
    const targetBranch = String(isScopedViewer ? scopedBranch : filterBranch || "")
      .trim()
      .toLowerCase();

    return items.filter((h) => {
      if (targetBranch && h.branch) {
        if (h.branch.toLowerCase() !== targetBranch) return false;
      }
      if (!isScopedViewer && filterSem && filterSem !== "ALL") {
        if (h.semester && h.semester !== String(filterSem)) return false;
      }
      if (filterDate) {
        if (h.dueDate !== filterDate) return false;
      }
      return true;
    });
  }, [items, isScopedViewer, scopedBranch, filterBranch, filterSem, filterDate]);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setMsg("");

    if (!title.trim()) {
      setError("Homework title is required.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      fd.append("subject", subject.trim());
      fd.append("description", description.trim());
      fd.append("dueDate", dueDate);
      fd.append("branch", branch || scopedBranch || "");
      fd.append("semester", String(semester));
      fd.append("year", String(year));
      if (file) fd.append("file", file);

      await api.post("/homework", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setMsg("Homework published successfully.");
      setTitle("");
      setSubject("");
      setDescription("");
      setDueDate("");
      setFile(null);

      const res = await api.get("/homework", {
        params: effectiveBranchParam(isScopedViewer, scopedBranch, filterBranch, filterSem),
      });
      const payload = res?.data;
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.homework)
        ? payload.homework
        : Array.isArray(payload?.data)
        ? payload.data
        : [];
      setItems(list.map(normalizeHomework));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to publish homework."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    setMsg("");
    try {
      await api.delete(`/homework/${id}`);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setMsg("Homework deleted.");
    } catch (err) {
      setError(getErrorMessage(err, "Delete failed."));
    }
  }

  return (
    <div className="space-y-5 w-full max-w-none">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Submission Progress</p>
        <ErpBarChart horizontal items={[{ label: "Submitted", value: 80, displayValue: "80%", color: "var(--success-text)" }, { label: "Pending", value: 20, displayValue: "20%", color: "var(--warning-text)" }]} />
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search homework..." className="mb-3" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Homework &amp; Study Assignments</h1>
          <p className="text-sm text-slate-500">
            {isScopedViewer
              ? `Branch: ${((scopedBranch == null ? "" : typeof scopedBranch === "object" ? (scopedBranch.shortTab || scopedBranch.name || scopedBranch.code || "") : String(scopedBranch)) || (user?.branch == null ? "" : typeof user?.branch === "object" ? (user?.branch.shortTab || user?.branch.name || user?.branch.code || "") : String(user?.branch)) || "Assigned")} • Date-wise assignments`
              : "7 BTE Polytechnic Branches • Semesters 1 to 6 • Multi-File Attachments"}
          </p>
        </div>

        {/* Role-scoped filter controls */}
        <div className="flex flex-wrap items-center gap-2">
          {isScopedViewer ? (
            <>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="glass-input w-auto"
                aria-label="Filter Homework by Date"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className="erp-btn erp-btn-secondary"
                >
                  Clear Date
                </button>
              )}
            </>
          ) : (
            <>
              {!lockedFacultyBranch && (<select
                value={filterBranch}
                onChange={(e) => setFilterBranch(e.target.value)}
                className="glass-input w-auto"
                aria-label="Select Branch"
              >
                <option value="">Select Branch</option>
                {(Array.isArray(ASM_BRANCHES) ? ASM_BRANCHES : []).map((b) => (
                  <option key={b?.code || b?.name || String(b)} value={b?.name || b?.code || String(b)}>{typeof b === "object" && b !== null ? (b.shortTab || b.name || b.code || "") : String(b)}</option>
                ))}
              </select>)}

              <select
                value={filterSem}
                onChange={(e) => setFilterSem(e.target.value)}
                className="glass-input w-auto"
                aria-label="Filter by Semester"
              >
                <option value="ALL">All Semesters (1–6)</option>
                {[1, 2, 3, 4, 5, 6].map((sem) => (
                  <option key={sem} value={String(sem)}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info flex items-center gap-2">
          <span>✓</span>
          <div>{msg}</div>
        </div>
      )}

      {error && !isScopedViewer && (
        <div className="erp-alert erp-alert-danger flex items-center gap-2">
          <span>⚠️</span>
          <div>{error}</div>
        </div>
      )}

      {canWrite && (
        <form onSubmit={handleCreate} className="erp-card p-5 space-y-4">
          <h2
            className="text-sm font-bold uppercase tracking-wide"
            style={{ color: "var(--brand-primary)" }}
          >
            + Assign New Homework
          </h2>

          <YearBranchSemesterPicker
            year={year}
            branch={typeof branch === "object" && branch !== null ? (branch.shortTab || branch.name || branch.code || "") : branch}
            semester={semester}
            onChange={({ year: y, branch: b, semester: s }) => {
              setYear(y);
              setBranch(b);
              setSemester(s);
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Homework title"
              className="erp-input"
            />
            <input
              type="text"
              value={typeof subject === "object" && subject !== null ? (subject.shortTab || subject.name || subject.code || "") : subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="erp-input"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="erp-input"
            />
          </div>

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions or assignment details..."
            className="erp-input w-full"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-sm"
            />

            <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary">
              {submitting ? "Publishing..." : "Publish Homework"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="erp-card p-6 text-sm text-slate-500">Loading homework...</div>
      ) : filteredItems.length === 0 ? (
        <div className="erp-card p-6 text-center text-sm text-slate-500">
          {isScopedViewer
            ? "No homework found for your branch/date."
            : "No homework found for selected branch/semester."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((hw) => (
            <div key={hw.id} className="erp-card p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold">{hw.title}</h3>
                  <p className="text-xs text-slate-500">
                    {typeof hw.subject === "object" && hw.subject !== null ? (hw.subject.shortTab || hw.subject.name || hw.subject.code || "") : (hw.subject || "")}
                    {hw.dueDate ? ` • Due: ${hw.dueDate}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {hw.branch && (
                    <span className="erp-badge erp-badge-secondary">{(hw.branch == null ? "" : typeof hw.branch === "object" ? (hw.branch.shortTab || hw.branch.name || hw.branch.code || "") : String(hw.branch))}</span>
                  )}
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => handleDelete(hw.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {hw.description && <p className="text-sm text-slate-700">{hw.description}</p>}

              {hw.attachmentUrl && (
                <a
                  href={hw.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs font-medium text-blue-600 hover:underline"
                >
                  Download Attachment
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function effectiveBranchParam(isScopedViewer, scopedBranch, filterBranch, filterSem) {
  const params = {};
  const b = isScopedViewer ? scopedBranch : filterBranch;
  if (b && b !== "ALL") params.branch = b;
  if (!isScopedViewer && filterSem && filterSem !== "ALL") params.semester = filterSem;
  return params;
}