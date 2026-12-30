import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const ROLE_TYPES = {
  student: [
    { value: "profile_change", label: "Sensitive Profile Change (Name / DOB)", resource: "Student" },
  ],
  parent: [
    { value: "profile_change", label: "Child Profile Correction Request", resource: "Student" },
    { value: "fee_concession", label: "Fee Concession Request", resource: "FeeRecord" },
  ],
  faculty: [
    { value: "profile_change", label: "Profile Change Request", resource: "User" },
  ],
  library: [
    { value: "fine_waiver", label: "Library Fine Waiver", resource: "LibraryIssue" },
    { value: "lost_book_fine", label: "Lost Book Fine Assessment", resource: "LibraryIssue" },
    { value: "book_category_delete", label: "Book / Category Archive or Delete", resource: "LibraryBook" },
  ],
  accounts: [
    { value: "transaction_reversal", label: "Transaction Reversal Entry", resource: "FeeRecord" },
    { value: "fee_refund", label: "Fee Refund Request", resource: "FeeRecord" },
    { value: "fee_concession", label: "Fee Concession Request", resource: "FeeRecord" },
  ],
  admin: [
    { value: "profile_change", label: "Profile Change Request", resource: "User" },
    { value: "fine_waiver", label: "Fine Waiver Request", resource: "LibraryIssue" },
    { value: "transaction_reversal", label: "Transaction Reversal Request", resource: "FeeRecord" },
  ],
};

function statusPillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "approved") return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  if (s === "rejected") return { background: "rgba(239, 68, 68, 0.15)", color: "#ef4444" };
  return { background: "rgba(245, 158, 11, 0.
18)", color: "#d97706" };
}

export default function MyApprovals() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const role = String(user?.role || "student").toLowerCase();
  const options = ROLE_TYPES[role] || ROLE_TYPES.student;

  const [type, setType] = useState(options[0].value);
  const [resourceId, setResourceId] = useState("");
  const [detailsNote, setDetailsNote] = useState("");
  const [reason, setReason] = useState("");

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const loadMyRequests = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/approvals/my");
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load your requests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyRequests();
  }, [loadMyRequests]);

  useEffect(() => {
    setType((cur) => (options.some((o) => o.value === cur) ? cur : options[0].value));
  }, [options]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (reason.trim().length < 5) {
      setError("Please enter a clear reason (at least 5 characters).");
      return;
    }
    const chosen = options.find((o) => o.value === type) || options[0];
    setSubmitting(true);
    try {
      await api.post("/approvals", {
        type: chosen.value,
        resource: chosen.resource,
        resourceId: resourceId.trim() || null,
        reason: reason.trim(),
        payload: detailsNote.trim() ? { note: detailsNote.trim() } : undefined,
      });
      setInfo("Request submitted to Admin approval queue.");
      setResourceId("");
      setDetailsNote("");
      setReason("");
      await loadMyRequests();
    } catch (err) {
      setError(getErrorMessage(err, "Could not submit request."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 mb-4" data-role-chart="MyApprovals">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Workflow Turnaround</p>
        {(() => {
          const rows = Array.isArray(requests) ? requests : [];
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search myapprovals..." className="mb-3" />
      <div>
        <h1 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
          Requests &amp; Approvals
        </h1>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
          Submit approval requests required by ERP policy and track Admin decisions in real time
        </p>
      </div>

      {info && <div className="erp-alert erp-alert-info" role="status">{info}</div>}
      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl p-4 space-y-3"
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <h2 className="text-sm font-bold m-0" style={{ color: "var(--text-primary)" }}>
          New Approval Request
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
              Request Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs outline-none"
              style={{
                background: "var(--glass-bg)",
                border: "1px solid var(--glass-border)",
                color: "var(--text-primary)",
              }}
            >
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
              Record ID (optional)
            </label>
            <input
              type="text"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              placeholder="e.g., Fee / Book / Issue ID"
              className="w-full px-3 py-2 rounded-xl text-xs outline-none"
              style={{
                background: "var(--glass-bg)",
                border: "1px solid var(--glass-border)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
            Requested Change / Amount Detail (optional)
          </label>
          <input
            type="text"
            value={detailsNote}
            onChange={(e) => setDetailsNote(e.target.value)}
            placeholder="e.g., Correct DOB to 2006-04-05 / Waive Rs. 50 overdue fine"
            className="w-full px-3 py-2 rounded-xl text-xs outline-none"
            style={{
              background: "var(--glass-bg)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
            Reason (required)
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly explain why this approval is needed..."
            className="w-full px-3 py-2 rounded-xl text-xs outline-none"
            style={{
              background: "var(--glass-bg)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          style={{ background: "var(--brand-primary)", border: "none" }}
        >
          {submitting ? "Submitting..." : "Submit Request"}
        </button>
      </form>

      <div
        className="rounded-2xl p-4 space-y-2.5"
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold m-0" style={{ color: "var(--text-primary)" }}>
            My Submitted Requests ({requests.length})
          </h2>
          <button
            type="button"
            onClick={loadMyRequests}
            className="text-xs font-semibold bg-transparent border-0 cursor-pointer underline"
            style={{ color: "var(--brand-primary)" }}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="text-xs py-6 text-center" style={{ color: "var(--text-muted)" }}>
            Loading...
          </div>
        ) : requests.length === 0 ? (
          <div className="text-xs py-6 text-center" style={{ color: "var(--text-muted)" }}>
            You have not submitted any approval requests yet.
          </div>
        ) : (
          <div className="space-y-2">
            {requests.map((r) => (
              <div
                key={r.id}
                className="rounded-xl p-3 space-y-1 text-xs"
                style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold capitalize">{String(r.type || "").replace(/_/g, " ")}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize" style={statusPillStyle(r.status)}>
                    {r.status}
                  </span>
                </div>
                <div style={{ color: "var(--text-secondary)" }}>{r.reason}</div>
                {r.decisionRemark ? (
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Admin Remark: {r.decisionRemark}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}