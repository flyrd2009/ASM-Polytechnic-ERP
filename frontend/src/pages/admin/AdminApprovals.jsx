import { useState, useEffect, useCallback, useMemo } from "react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../utils/apiError";

const TYPE_LABELS = {
  fee_refund: "Fee Refund",
  fee_concession: "Fee Concession",
  transaction_reversal: "Transaction Reversal",
  fine_waiver: "Library Fine Waiver",
  lost_book_fine: "Lost Book Fine",
  book_category_delete: "Book / Category Delete",
  profile_change: "Sensitive Profile Change",
  marks_unlock: "Marks Unlock",
  expense_approval: "Expense Approval",
};

function formatDateTime(val) {
  if (!val) return "-";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(val);
  }
}

function tryPrettyJson(raw) {
  if (!raw) return "";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return String(raw);
  }
}

function statusPillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "approved") return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  if (s === "rejected") return { background: "rgba(239, 68, 68, 0.15)", color: "#ef4444" };
  return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
}

export default function AdminApprovals() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [statusTab, setStatusTab] = useState("pending"); // pending | approved | rejected | all
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [decisionTarget, setDecisionTarget] = useState(null); // { row, status }
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (statusTab !== "all") params.status = statusTab;
      if (typeFilter) params.type = typeFilter;
      const { data } = await api.get("/approvals", { params });
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load approval queue."));
    } finally {
      setLoading(false);
    }
  }, [statusTab, typeFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === "pending") pending += 1;
      else if (r.status === "approved") approved += 1;
      else if (r.status === "rejected") rejected += 1;
    }
    return { pending, approved, rejected, total: requests.length };
  }, [requests]);

  function openDecision(row, status) {
    setDecisionTarget({ row, status });
    setRemark("");
    setError("");
    setInfo("");
  }

  async function submitDecision(e) {
    e.preventDefault();
    if (!decisionTarget) return;
    if (decisionTarget.status === "rejected" && remark.trim().length < 3) {
      setError("Please add a brief rejection remark (at least 3 characters).");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const { data } = await api.patch("/approvals/" + decisionTarget.row.id + "/decision", {
        status: decisionTarget.status,
        remark: remark.trim() || undefined,
      });
      setInfo(data?.message || "Decision recorded.");
      setDecisionTarget(null);
      setRemark("");
      await loadQueue();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save decision."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
            Approvals Queue (Maker-Checker)
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
            Review refunds, concessions, library fine waivers, and profile change requests
          </p>
        </div>
        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
          style={{
            background: "var(--glass-bg-strong)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Shown", val: counts.total, color: "var(--text-primary)" },
          { label: "Pending", val: counts.pending, color: "#d97706" },
          { label: "Approved", val: counts.approved, color: "#10b981" },
          { label: "Rejected", val: counts.rejected, color: "#ef4444" },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl p-3"
            style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
          >
            <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
              {k.label}
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: k.color }}>
              {k.val}
            </div>
          </div>
        ))}
      </div>

      <div
        className="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5"
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {["pending", "approved", "rejected", "all"].map((tab) => {
            const active = statusTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusTab(tab)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer"
                style={{
                  background: active ? "var(--brand-primary)" : "transparent",
                  color: active ? "#ffffff" : "var(--text-secondary)",
                  border: active ? "none" : "1px solid var(--glass-border)",
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        >
          <option value="">All Request Types</option>
          {Object.entries(TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {info && (
        <div className="erp-alert erp-alert-info" role="status">
          {info}
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-muted)",
            }}
          >
            Loading approval requests...
          </div>
        ) : requests.length === 0 ? (
          <div
            className="rounded-2xl p-8 text-center text-xs"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-muted)",
            }}
          >
            No approval requests found for this filter.
          </div>
        ) : (
          requests.map((r) => {
            const isSelf = String(r.requesterId) === String(user?.id);
            const payloadPretty = tryPrettyJson(r.payloadJson);
            return (
              <div
                key={r.id}
                className="rounded-2xl p-4 space-y-2.5"
                style={{
                  background: "var(--glass-bg-strong)",
                  border: "1px solid var(--glass-border)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                        {TYPE_LABELS[r.type] || r.type}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        style={statusPillStyle(r.status)}
                      >
                        {r.status}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                      Requested by{" "}
                      <span className="font-mono font-semibold" style={{ color: "var(--text-secondary)" }}>
                        {r.requesterLoginId || r.requesterId}
                      </span>{" "}
                      ({r.requesterRole}) • {formatDateTime(r.createdAt)} • Target: {r.resource}
                      {r.resourceId ? " (" + r.resourceId + ")" : ""}
                    </div>
                  </div>

                  {r.status === "pending" && (
                    <div className="flex items-center gap-2">
                      {isSelf ? (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl" style={{ background: "rgba(245, 158, 11, 0.14)", color: "#d97706" }}>
                          Self-approval blocked
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openDecision(r, "approved")}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                            style={{ background: "#10b981", border: "none" }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openDecision(r, "rejected")}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                            style={{ background: "#ef4444", border: "none" }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="text-xs" style={{ color: "var(--text-primary)" }}>
                  <span className="font-semibold">Reason:</span> {r.reason}
                </div>

                {payloadPretty && (
                  <pre
                    className="text-[11px] font-mono overflow-x-auto m-0 p-2.5 rounded-xl"
                    style={{ background: "rgba(15, 23, 42, 0.08)", color: "var(--text-primary)" }}
                  >
                    {payloadPretty}
                  </pre>
                )}

                {r.status !== "pending" && (
                  <div className="text-[11px] pt-1" style={{ color: "var(--text-muted)", borderTop: "1px solid var(--glass-border)" }}>
                    Decided by <span className="font-mono">{r.approverLoginId || "-"}</span> • {formatDateTime(r.decidedAt)}
                    {r.decisionRemark ? " • Remark: " + r.decisionRemark : ""}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {decisionTarget && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !submitting && setDecisionTarget(null)}>
          <div
            className="w-full max-w-md rounded-2xl p-5 space-y-3"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="erp-modal-title text-base font-bold capitalize m-0">
              {decisionTarget.status === "approved" ? "Approve Request" : "Reject Request"}
            </h3>
            <p className="text-xs m-0" style={{ color: "var(--text-secondary)" }}>
              {TYPE_LABELS[decisionTarget.row.type] || decisionTarget.row.type} requested by{" "}
              <span className="font-mono font-semibold">{decisionTarget.row.requesterLoginId}</span>
            </p>
            <form onSubmit={submitDecision} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>
                  Decision Remark {decisionTarget.status === "rejected" ? "(required)" : "(optional)"}
                </label>
                <textarea
                  rows={3}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="Enter audit remark for this decision..."
                  className="w-full p-2.5 rounded-xl text-xs outline-none"
                  style={{
                    background: "var(--glass-bg)",
                    border: "1px solid var(--glass-border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setDecisionTarget(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    background: "var(--glass-bg)",
                    border: "1px solid var(--glass-border)",
                    color: "var(--text-primary)",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  style={{
                    background: decisionTarget.status === "approved" ? "#10b981" : "#ef4444",
                    border: "none",
                  }}
                >
                  {submitting ? "Saving..." : decisionTarget.status === "approved" ? "Confirm Approve" : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}