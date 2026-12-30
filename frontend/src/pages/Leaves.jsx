import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

export default function Leaves() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const __voRole = String(user?.role || "").toLowerCase();
  const __voSubRole = String(user?.subRole || "").toLowerCase();
  const isAdmin = __voRole === "admin";
  const isDirector = __voRole === "director";
  const isHod = __voRole === "faculty" && __voSubRole === "hod";
  const canReview = isAdmin || isDirector || isHod;
  const canApply = ["faculty", "student", "accounts", "library"].includes(user?.role);

  const [leaves, setLeaves] = useState([]);
  function canReviewRow(row) {
    if (!canReview) return false;
    if (String(row?.userId || row?.user?.id || "") === String(user?.id || "")) return false;
    const appRole = String(row?.user?.role || "").toLowerCase();
    const appSubRole = String(row?.user?.subRole || "").toLowerCase();
    if (appRole === "parent") return false;
    if (isAdmin) return true;
    if (isDirector) return appRole !== "student" && appRole !== "admin";
    if (isHod) return (appRole === "faculty" || appRole === "student") && appSubRole !== "hod";
    return false;
  }
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");

  // Applicant form state (hidden for Admin)
  const [leaveType, setLeaveType] = useState("Medical Leave");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [decidingId, setDecidingId] = useState(null);

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/leaves");
      setLeaves(data.leaves || []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load leave requests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  useRealtimeSync(["LeaveApplication"], loadLeaves);

  async function handleApply(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setMsg("");
    try {
      await api.post("/leaves", { leaveType, fromDate, toDate, reason });
      setFromDate("");
      setToDate("");
      setReason("");
      setMsg("Leave request sent to Admin in real time.");
      notifyLocalTabs("LeaveApplication");
      loadLeaves();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to submit leave request."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(id, status) {
    setError("");
    setMsg("");
    setDecidingId(id);
    try {
      const { data } = await api.patch(`/leaves/${id}/status`, { status });
      emitRealtimeChartUpdate("leaveapplication", status, id);
      const nextStatus = String(data?.status || status).toLowerCase();
      setLeaves((prev) =>
        Array.isArray(prev)
          ? prev.map((row) =>
              row.id === id
                ? { ...row, status: nextStatus, decidedAt: data?.decidedAt || new Date().toISOString() }
                : row
            )
          : prev
      );
      setMsg(data?.message || `Leave ${nextStatus} and locked.`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update leave status."));
      await load();
    } finally {
      setDecidingId(null);
    }
  }

  const visibleLeaves = leaves.filter((l) =>
    statusFilter === "all" ? true : String(l.status).toLowerCase() === statusFilter
  );

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Leave Quota Balance</p>
        {(() => {
  const list = Array.isArray(leaves) ? leaves : [];
  const total = list.length;
  const approved = list.filter((x) => String(x?.status || "").toLowerCase() === "approved").length;
  const pending = list.filter((x) => String(x?.status || "").toLowerCase() === "pending").length;
  const rejected = list.filter((x) => String(x?.status || "").toLowerCase() === "rejected").length;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <ErpBarChart
      horizontal
      maxValue={100}
      items={[
        { label: "Approved", value: pct(approved), displayValue: `${pct(approved)}% (${approved})`, color: "var(--success-text)" },
        { label: "Pending", value: pct(pending), displayValue: `${pct(pending)}% (${pending})`, color: "var(--warning-text)" },
        { label: "Rejected", value: pct(rejected), displayValue: `${pct(rejected)}% (${rejected})`, color: "var(--danger-text)" },
      ]}
    />
  );
})()}
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search leaves..." className="mb-3" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {isAdmin ? "Leave Approval Queue (Real-Time)" : isHod ? "Branch Leave Queue & My Leaves" : "Leave Applications"}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {isAdmin
              ? "Review, approve, or reject leave requests submitted by faculty, students, and staff"
              : isHod
              ? "Review student and faculty leave requests in your branch, and apply for your own leave"
              : "Submit and track your leave requests in real time"}
          </p>
        </div>

        <div className="erp-tabs">
          {["all", "pending", "approved", "rejected"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`erp-tab capitalize ${statusFilter === st ? "active" : ""}`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info">
          <span>✓</span>
          <div>{msg}</div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger">
          <span>⚠</span>
          <div>{error}</div>
        </div>
      )}

      {/* Apply Leave Form — Only for Faculty / Student / Accounts (NEVER Admin) */}
      {canApply && (
        <form onSubmit={handleApply} className="erp-card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
            + Apply for Leave
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="erp-label">Leave Type</label>
              <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} className="glass-input">
                <option value="Medical Leave">Medical Leave</option>
                <option value="Casual Leave">Casual Leave</option>
                <option value="Academic / Exam Duty">Academic / Exam Duty</option>
                <option value="Personal / Family Reason">Personal / Family Reason</option>
              </select>
            </div>
            <div>
              <label className="erp-label">From Date *</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="glass-input"
                required
              />
            </div>
            <div>
              <label className="erp-label">To Date *</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="glass-input"
                required
              />
            </div>
          </div>

          <div>
            <label className="erp-label">Reason *</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain reason for leave..."
              className="glass-input"
              required
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary">
              {submitting ? "Submitting..." : "Submit Leave Request"}
            </button>
          </div>
        </form>
      )}

      {/* Leave Requests Table */}
      <div className="erp-card">
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Role</th>
                <th>Type</th>
                <th>Duration</th>
                <th>Reason</th>
                <th>Status</th>
                {canReview && <th>Decision</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canReview ? 7 : 6} className="erp-table-empty">
                    Loading leave requests...
                  </td>
                </tr>
              ) : visibleLeaves.length === 0 ? (
                <tr>
                  <td colSpan={canReview ? 7 : 6} className="erp-table-empty">
                    No leave requests found.
                  </td>
                </tr>
              ) : (
                visibleLeaves.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                        {l.user?.fullName || "Applicant"}
                      </div>
                      <div className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                        {l.user?.loginId || ""}
                      </div>
                    </td>
                    <td className="capitalize">{l.user?.role || "—"}</td>
                    <td>{l.leaveType}</td>
                    <td className="text-xs font-mono">
                      {l.fromDate} → {l.toDate}
                    </td>
                    <td className="text-xs max-w-xs">{l.reason}</td>
                    <td>
                      <span
                        className={`erp-badge capitalize ${
                          l.status === "approved"
                            ? "erp-badge-success"
                            : l.status === "rejected"
                            ? "erp-badge-danger"
                            : "erp-badge-warning"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    {canReview && (
                      <td className="space-x-2">
                        {String(l.userId || l.user?.id || "") === String(user?.id || "") ? (
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>Admin review</span>
                        ) : (
                          <>

                        {canReviewRow(l) && String(l.status || "").toLowerCase() === "pending" ? (
                          <>
                            <button
                              type="button"
                              disabled={decidingId === l.id}
                              onClick={() => handleDecision(l.id, "approved")}
                              className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-40"
                            >
                              {decidingId === l.id ? "Saving..." : "Approve"}
                            </button>
                            <button
                              type="button"
                              disabled={decidingId === l.id}
                              onClick={() => handleDecision(l.id, "rejected")}
                              className="erp-btn erp-btn-secondary erp-btn-sm disabled:opacity-40"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          canReviewRow(l) && (
                            <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                              Locked
                            </span>
                          )
                        )}
                          </>
                        )}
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
  );
}