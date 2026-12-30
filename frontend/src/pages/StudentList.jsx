import { useState, useEffect, useCallback, useMemo } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ASM_BRANCHES } from "../constants/branches";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import StudentDetailsModal from "../components/StudentDetailsModal";
import { mergeStudentRegistrationMeta } from "../components/EnrollStudentForm";
import Avatar from "../components/Avatar";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
hooks/useRealtimeChartSync";

export default function StudentList() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { user } = useAuth();
  const canEdit = user?.role === "admin";

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [semFilter, setSemFilter] = useState("ALL");
  const [selectedStudent, setSelectedStudent] = useState(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/students");
      const list = Array.isArray(data?.students) ? data.students : [];
      setStudents(list.map(mergeStudentRegistrationMeta));
    } catch (err) {
      console.error("Failed to load students:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useRealtimeSync(["Student", "StudentDocument", "User"], loadStudents);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (branchFilter !== "ALL" && (s.branch || "").toLowerCase() !== branchFilter.toLowerCase()) {
        return false;
      }
      if (semFilter !== "ALL" && Number(s.currentSemester) !== Number(semFilter)) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const name = (s.User?.fullName || s.fullName || "").toLowerCase();
        const id = (s.enrollmentNo || s.studentId || "").toLowerCase();
        return name.includes(q) || id.includes(q);
      }
      return true;
    });
  }, [students, branchFilter, semFilter, search]);

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      <div className="erp-card p-4 mb-4" data-role-chart="StudentList">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = Array.isArray(students) ? students : [];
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
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Students Directory ({filtered.length})
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {canEdit
              ? "Click any student to edit Profile, Guardian, School, Family & Documents"
              : "Read-Only Directory • Click any student to inspect Profile & Documents"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or enrollment..."
            className="glass-input w-56"
          />
          <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="glass-input w-auto">
            <option value="ALL">All</option>
            {ASM_BRANCHES.map((b) => (
              <option key={b.code} value={b.name}>{b.name}</option>
            ))}
          </select>
          <select value={semFilter} onChange={(e) => setSemFilter(e.target.value)} className="glass-input w-auto">
            <option value="ALL">All Sem (1–6)</option>
            {[1, 2, 3, 4, 5, 6].map((sem) => (
              <option key={sem} value={sem}>Semester {sem}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="erp-card">
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Enrollment / ID</th>
                <th>Student Name</th>
                <th>Father&apos;s Name</th>
                <th>Branch</th>
                <th>Sem</th>
                <th>5-Section Record</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="erp-table-empty">Loading students...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="erp-table-empty">No students found.</td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const name = s.User?.fullName || s.fullName || "—";
                  return (
                    <tr
                      key={s.id || s.enrollmentNo}
                      onClick={() => setSelectedStudent(s)}
                      className="cursor-pointer hover:bg-slate-50/60"
                    >
                      <td className="font-mono text-xs">{s.enrollmentNo || s.studentId}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar photoUrl={s.User?.photoUrl} name={name} size="w-7 h-7" text="text-xs" />
                          <span className="font-medium">{name}</span>
                        </div>
                      </td>
                      <td>{s.fatherName || s.guardianName || "—"}</td>
                      <td className="text-xs">{s.branch}</td>
                      <td>Sem {s.currentSemester}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(s)}
                          className="erp-btn erp-btn-secondary erp-btn-sm"
                        >
                          {canEdit ? "Edit 5 Sections" : "View 5 Sections"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          readOnly={!canEdit}
          onClose={() => setSelectedStudent(null)}
          onSaved={loadStudents}
        />
      )}
    </div>
  );
}