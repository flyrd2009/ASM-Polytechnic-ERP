import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { ASM_BRANCHES } from "../constants/branches";
import { useRoleScope } from "../hooks/useRoleScope";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

function normalizeSyllabus(raw, idx) {
  const s = raw || {};
  return {
    id: s.id ?? s._id ?? `syl-${idx}`,
    title: String(s.title || s.subject || s.name || "Syllabus Document").trim(),
    subjectCode: String(s.subjectCode || s.subject_code || s.code || "").trim(),
    fileName: String(s.fileName || s.file_name || s.filename || "").trim(),
    branch: String(s.branch || s.department || s.studentBranch || "").trim(),
    semester: String(s.semester ?? s.currentSemester ?? "").trim(),
    fileUrl: s.fileUrl || s.url || s.downlo
adUrl || s.path || "",
  };
}

export default function Syllabus() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { user, isScopedViewer, branch: scopedBranch } = useRoleScope();
  const permanentBranch = String(
    scopedBranch || user?.branch || user?.department || user?.student?.branch || ""
  ).trim();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterBranch, setFilterBranch] = useState("ALL");
  const [filterSem, setFilterSem] = useState("ALL");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const params = {};
    if (isScopedViewer) {
      if (permanentBranch) params.branch = permanentBranch;
    } else if (filterBranch && filterBranch !== "ALL") {
      params.branch = filterBranch;
    }
    if (filterSem && filterSem !== "ALL") {
      params.semester = filterSem;
    }

    api
      .get("/syllabus", { params })
      .then((res) => {
        if (!active) return;
        const payload = res?.data;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.syllabus)
          ? payload.syllabus
          : Array.isArray(payload?.records)
          ? payload.records
          : Array.isArray(payload?.data)
          ? payload.data
          : [];
        setItems(list.map(normalizeSyllabus));
      })
      .catch((err) => {
        if (!active) return;
        setItems([]);
        if (!isScopedViewer) {
          setError(err?.response?.data?.error || err?.message || "Could not load syllabus.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isScopedViewer, permanentBranch, filterBranch, filterSem]);

  const filteredItems = useMemo(() => {
    const activeBranch = String(isScopedViewer ? permanentBranch : filterBranch || "")
      .trim()
      .toLowerCase();
    const q = search.trim().toLowerCase();

    return items.filter((s) => {
      if (isScopedViewer) {
        if (activeBranch && s.branch && s.branch.toLowerCase() !== activeBranch) return false;
      } else if (activeBranch && activeBranch !== "all") {
        if (s.branch.toLowerCase() !== activeBranch) return false;
      }

      if (filterSem !== "ALL" && s.semester && s.semester !== String(filterSem)) {
        return false;
      }

      if (q) {
        const hay = `${s.title} ${s.subjectCode} ${s.fileName} ${s.branch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, isScopedViewer, permanentBranch, filterBranch, filterSem, search]);

  return (
    <div className="space-y-5 w-full max-w-none">
      <div className="erp-card p-4 mb-4" data-role-chart="Syllabus">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = Array.isArray(items) ? items : [];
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
          <h1 className="text-xl font-semibold">Branch-Wise Syllabus</h1>
          <p className="text-sm text-slate-500">
            Download official branch-wise syllabus PDFs and lab schemes (Read-Only, Real-Time)
          </p>
        </div>

        <span className="erp-badge erp-badge-primary">
          {filteredItems.length} SYLLABUS FILES
        </span>
      </div>

      <div className="erp-card p-4 space-y-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, subject code, filename..."
          className="erp-input w-full"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          {isScopedViewer ? (
            <div
              className="glass-input w-auto flex items-center gap-2 font-medium"
              aria-label="Permanent Branch"
            >
              <span>Branch:</span>
              <span>{permanentBranch || "Assigned Branch"}</span>
            </div>
          ) : (
            <select
              value={filterBranch}
              onChange={(e) => setFilterBranch(e.target.value)}
              className="glass-input w-auto"
              aria-label="Filter by Branch"
            >
              <option value="ALL">All</option>
              {(Array.isArray(ASM_BRANCHES) ? ASM_BRANCHES : []).map((b) => (
                <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>
                  {typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterSem}
            onChange={(e) => setFilterSem(e.target.value)}
            className="glass-input w-auto"
            aria-label="Filter by Semester"
          >
            <option value="ALL">All Sem (1-6)</option>
            {[1, 2, 3, 4, 5, 6].map((sem) => (
              <option key={sem} value={String(sem)}>
                Semester {sem}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && !isScopedViewer && (
        <div className="erp-alert erp-alert-danger">{error}</div>
      )}

      {loading ? (
        <div className="erp-card p-6 text-sm text-slate-500">Loading syllabus...</div>
      ) : filteredItems.length === 0 ? (
        <div className="erp-card p-6 text-center text-sm text-slate-500">
          No syllabus files uploaded for this branch/semester yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((doc) => (
            <div key={doc.id} className="erp-card p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold">{doc.title}</h2>
                <p className="text-xs text-slate-500">
                  {[doc.branch, doc.semester ? `Sem ${doc.semester}` : "", doc.subjectCode]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              </div>
              {doc.fileUrl && (
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="erp-btn erp-btn-primary shrink-0"
                >
                  Download
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}