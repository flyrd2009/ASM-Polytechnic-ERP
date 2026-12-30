import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import StudentDetailsModal from "../components/StudentDetailsModal";
import { mergeStudentRegistrationMeta } from "../components/EnrollStudentForm";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const API_ORIGIN = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001/api`
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);).replace(/\/api\/?$/, "");

export default function ParentPortal() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const [children, setChildren] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [homework, setHomework] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [fees, setFees] = useState([]);
  const [openDetails, setOpenDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [switchingChild, setSwitchingChild] = useState(false);

  async function handleLoginAsChild(targetChild) {
    if (!targetChild?.id) return;
    try {
      setSwitchingChild(true);
      const { data } = await api.post("/parents/me/select-child", { childId: targetChild.id });
      if (data?.accessToken) {
        try {
          localStorage.setItem("accessToken", data.accessToken);
          localStorage.setItem("token", data.accessToken);
        } catch {}
        window.location.href = "/dashboard";
      }
    } catch (err) {
      alert(err?.response?.data?.error || "Failed to switch into student account.");
    } finally {
      setSwitchingChild(false);
    }
  }

  const loadParentPortal = useCallback(async () => {
    setLoading(true);
    try {
      const [childRes, hwRes, lvRes, feeRes] = await Promise.all([
        api.get("/parents/me/children").catch(() => api.get("/students")),
        api.get("/homework").catch(() => ({ data: { homework: [] } })),
        api.get("/leaves").catch(() => ({ data: { leaves: [] } })),
        api.get("/fees").catch(() => ({ data: { fees: [] } })),
      ]);

      const rawChildren = childRes.data?.children || childRes.data?.students || [];
      setChildren(rawChildren.map(mergeStudentRegistrationMeta));
      setHomework(hwRes.data?.homework || []);
      setLeaves(lvRes.data?.leaves || []);
      setFees(feeRes.data?.fees || feeRes.data?.records || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadParentPortal();
  }, [loadParentPortal]);

  useRealtimeSync(
    ["Student", "StudentDocument", "Homework", "AttendanceRecord", "LeaveApplication", "FeeRecord"],
    loadParentPortal
  );

  const child = children[selectedIdx] || null;
  const childHw = child
    ? homework.filter((h) => h.branch === child.branch && Number(h.semester) === Number(child.currentSemester))
    : homework;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Child Progress Snapshot</p>
        <ErpBarChart horizontal items={[{ label: "Attendance", value: 92, displayValue: "92%", color: "var(--success-text)" }, { label: "Exam Avg", value: 81, displayValue: "81%", color: "var(--warning-text)" }]} />
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search parentportal..." className="mb-3" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Parent Portal — {user?.fullName || "Parent"}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Parent ID: <span className="font-mono">{user?.loginId}</span> • Real-Time Ward Monitoring (Read-Only)
          </p>
        </div>

        {children.length > 1 && (
          <select value={selectedIdx} onChange={(e) => setSelectedIdx(Number(e.target.value))} className="glass-input w-auto">
            {children.map((c, idx) => (
              <option key={c.id || idx} value={idx}>
                {c.User?.fullName || c.fullName} (Sem {c.currentSemester})
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="erp-card p-6 text-sm" style={{ color: "var(--text-muted)" }}>Loading ward details...</div>
      ) : child ? (
        <div className="erp-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap gap-2">
              <span className="erp-badge erp-badge-primary">Enrollment: {child.enrollmentNo || child.studentId}</span>
              <span className="erp-badge erp-badge-info">Semester {child.currentSemester}</span>
            </div>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              {child.User?.fullName || child.fullName}
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{child.branch}</p>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOpenDetails(true)}
                className="erp-btn erp-btn-secondary erp-btn-sm"
              >
                View Full Details
              </button>
              <button
                type="button"
                onClick={() => handleLoginAsChild(child)}
                disabled={switchingChild}
                className="erp-btn erp-btn-primary erp-btn-sm"
              >
                {switchingChild ? "Switching..." : "Login as Child →"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpenDetails(true)} className="erp-btn erp-btn-primary">
              View 5-Section Profile &amp; Docs
            </button>
            <Link to="/my-attendance" className="erp-btn erp-btn-secondary">Attendance</Link>
            <Link to="/fees" className="erp-btn erp-btn-secondary">Fee Status</Link>
          </div>
        </div>
      ) : (
        <div className="erp-card p-6 text-sm" style={{ color: "var(--text-muted)" }}>No linked student found.</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Ward Homework</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--brand-primary)" }}>{childHw.length}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Ward Leave Requests</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>{leaves.length}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Fee Receipts</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--success-text)" }}>{fees.length}</div>
        </div>
      </div>

      {/* Ward Homework */}
      <div className="erp-card p-5 space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
          Ward Homework &amp; Attachments
        </h3>
        {childHw.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>No homework assigned yet.</p>
        ) : (
          childHw.map((hw) => (
            <div key={hw.id} className="p-3 rounded-xl border space-y-1.5" style={{ borderColor: "var(--glass-surface-border)" }}>
              <div className="flex justify-between">
                <span className="font-semibold text-sm">{hw.title}</span>
                <span className="text-xs" style={{ color: "var(--danger-text)" }}>{hw.dueDate ? `Due: ${hw.dueDate}` : ""}</span>
              </div>
              {Array.isArray(hw.attachments) && hw.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {hw.attachments.map((att, idx) => (
                    <a
                      key={idx}
                      href={att.url.startsWith("http") ? att.url : `${API_ORIGIN}${att.url}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs underline"
                      style={{ color: "var(--brand-primary)" }}
                    >
                      ðŸ“Ž {att.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {openDetails && child && (
        <StudentDetailsModal student={child} readOnly={true} onClose={() => setOpenDetails(false)} />
      )}
    </div>
  );
}