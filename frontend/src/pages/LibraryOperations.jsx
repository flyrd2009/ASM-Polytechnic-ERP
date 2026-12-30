import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

function csvCell(val) {
  let s = String(val == null ? "" : val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function pillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (["paid", "approved", "returned", "cleared", "recovered", "replaced"].includes(s)) {
    return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  }
  if (["overdue", "unpaid", "rejected", "confirmed_lost"].includes(s)) {
    return { background: "rgba(239, 68, 68, 0.15)", color: "#ef4444" };
  }
  if (["waived"].includes(s)) {
    return { background: "rgba(100, 116, 139, 0.18)", color: "#64748b" };
  }
  return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
}

function fmtStatus(s) {
  return String(s || "").
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);replace(/_/g, " ");
}

export default function LibraryOperations() {
  const { user } = useAuth();
  const role = String(user?.role || "").toLowerCase();
  const isLibrary = role === "library";
  const isAdmin = role === "admin";
  const isStaffView = isLibrary || isAdmin;

  const [tab, setTab] = useState("issues"); // issues | fines | lost | categories | eligibility | reports | policy
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [issues, setIssues] = useState([]);
  const [pendingRenewals, setPendingRenewals] = useState([]);
  const [fines, setFines] = useState([]);
  const [fineSummary, setFineSummary] = useState({ totalRecords: 0, unpaidAmount: 0, collectedAmount: 0, waivedAmount: 0, pendingApprovalAmount: 0 });
  const [lostBooks, setLostBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [report, setReport] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [policyForm, setPolicyForm] = useState(null);

  const [issueSearch, setIssueSearch] = useState("");
  const [issueStatus, setIssueStatus] = useState("issued");

  // Category create/edit form
  const [catName, setCatName] = useState("");
  const [catCode, setCatCode] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [editingCatId, setEditingCatId] = useState(null);

  // Eligibility checker
  const [eligQuery, setEligQuery] = useState("");
  const [eligResult, setEligResult] = useState(null);

  // Action modal (waiver / lost / renew request / category delete request / pay)
  const [modal, setModal] = useState(null); // { type, target }
  const [modalNote, setModalNote] = useState("");
  const [modalAmount, setModalAmount] = useState("");
  const [modalMethod, setModalMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const reqs = [
        api.get("/library-ops/issues", { params: { status: issueStatus || undefined, search: issueSearch.trim() || undefined } }),
        api.get("/library-ops/fines"),
        api.get("/library-ops/lost-books"),
        api.get("/library-ops/categories", { params: isStaffView ? { includeInactive: "true" } : {} }),
        api.get("/library-ops/policy"),
      ];
      if (isStaffView) reqs.push(api.get("/library-ops/reports/summary"));

      const res = await Promise.all(reqs);
      setIssues(Array.isArray(res[0].data?.issues) ? res[0].data.issues : []);
      setPendingRenewals(Array.isArray(res[0].data?.pendingRenewals) ? res[0].data.pendingRenewals : []);
      setFines(Array.isArray(res[1].data?.fines) ? res[1].data.fines : []);
      if (res[1].data?.summary) setFineSummary(res[1].data.summary);
      setLostBooks(Array.isArray(res[2].data?.lostBooks) ? res[2].data.lostBooks : []);
      setCategories(Array.isArray(res[3].data?.categories) ? res[3].data.categories : []);
      if (res[4].data?.policy) {
        setPolicy(res[4].data.policy);
        setPolicyForm((prev) => prev || { ...res[4].data.policy });
      }
      if (isStaffView && res[5]?.data) setReport(res[5].data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load library operations data."));
    } finally {
      setLoading(false);
    }
  }, [issueStatus, issueSearch, isStaffView]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function runSyncOverdue() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.post("/library-ops/fines/sync-overdue");
      setInfo(data?.message || "Overdue fines synced.");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not sync overdue fines."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDirectRenew(issue) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.post("/library-ops/issues/" + issue.id + "/renew", {});
      setInfo(data?.message || "Book renewed.");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not renew book."));
    } finally {
      setBusy(false);
    }
  }

  async function handleRenewalDecision(ren, status) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/library-ops/renewals/" + ren.id + "/decision", { status });
      setInfo(data?.message || "Renewal decision saved.");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not process renewal."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (catName.trim().length < 2) {
      setError("Category name is required.");
      return;
    }
    setBusy(true);
    try {
      if (editingCatId) {
        const { data } = await api.patch("/library-ops/categories/" + editingCatId, {
          name: catName.trim(),
          code: catCode.trim(),
          description: catDesc.trim(),
        });
        setInfo(data?.message || "Category updated.");
      } else {
        const { data } = await api.post("/library-ops/categories", {
          name: catName.trim(),
          code: catCode.trim(),
          description: catDesc.trim(),
        });
        setInfo(data?.message || "Category created.");
      }
      setCatName("");
      setCatCode("");
      setCatDesc("");
      setEditingCatId(null);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save category."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckEligibility(e) {
    e.preventDefault();
    setError("");
    setEligResult(null);
    if (!eligQuery.trim()) return;
    setBusy(true);
    try {
      const { data } = await api.get("/library-ops/eligibility", { params: { query: eligQuery.trim() } });
      setEligResult(data);
    } catch (err) {
      setError(getErrorMessage(err, "Eligibility check failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePolicy(e) {
    e.preventDefault();
    if (!policyForm) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/library-ops/policy", {
        finePerDay: Number(policyForm.finePerDay),
        graceDays: Number(policyForm.graceDays),
        maxFinePerBook: Number(policyForm.maxFinePerBook),
        studentMaxBooks: Number(policyForm.studentMaxBooks),
        studentLoanDays: Number(policyForm.studentLoanDays),
        studentMaxRenewals: Number(policyForm.studentMaxRenewals),
        facultyMaxBooks: Number(policyForm.facultyMaxBooks),
        facultyLoanDays: Number(policyForm.facultyLoanDays),
        facultyMaxRenewals: Number(policyForm.facultyMaxRenewals),
        staffMaxBooks: Number(policyForm.staffMaxBooks),
        staffLoanDays: Number(policyForm.staffLoanDays),
        staffMaxRenewals: Number(policyForm.staffMaxRenewals),
        renewalExtensionDays: Number(policyForm.renewalExtensionDays),
        defaultLostBookFine: Number(policyForm.defaultLostBookFine),
        blockIssueIfOverdue: Boolean(policyForm.blockIssueIfOverdue),
        blockIssueIfUnpaidFine: Boolean(policyForm.blockIssueIfUnpaidFine),
      });
      setInfo(data?.message || "Policy updated.");
      setPolicy(data.policy);
      setPolicyForm({ ...data.policy });
    } catch (err) {
      setError(getErrorMessage(err, "Could not update policy."));
    } finally {
      setBusy(false);
    }
  }

  async function submitModal(e) {
    e.preventDefault();
    if (!modal) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (modal.type === "renew_request") {
        const { data } = await api.post("/library-ops/issues/" + modal.target.id + "/renew-request", {
          reason: modalNote.trim() || "Need extra days",
        });
        setInfo(data?.message || "Renewal request sent.");
      } else if (modal.type === "lost_book") {
        const { data } = await api.post("/library-ops/lost-books", {
          issueId: modal.target.id,
          replacementCost: modalAmount ? Number(modalAmount) : undefined,
          remarks: modalNote.trim(),
        });
        setInfo(data?.message || "Lost book logged.");
      } else if (modal.type === "pay_fine") {
        const { data } = await api.patch("/library-ops/fines/" + modal.target.id + "/pay", {
          paymentMethod: modalMethod,
        });
        setInfo(data?.message || "Fine collected.");
      } else if (modal.type === "waiver") {
        const { data } = await api.post("/library-ops/fines/" + modal.target.id + "/request-waiver", {
          reason: modalNote.trim(),
        });
        setInfo(data?.message || "Waiver request sent for Admin approval.");
      } else if (modal.type === "cat_delete") {
        const { data } = await api.post("/library-ops/categories/" + modal.target.id + "/request-delete", {
          reason: modalNote.trim(),
        });
        setInfo(data?.message || "Category delete request sent for Admin approval.");
      } else if (modal.type === "resolve_lost") {
        const { data } = await api.patch("/library-ops/lost-books/" + modal.target.id + "/resolve", {
          status: modal.resolutionStatus,
          remarks: modalNote.trim(),
        });
        setInfo(data?.message || "Lost book updated.");
      }
      setModal(null);
      setModalNote("");
      setModalAmount("");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Action failed."));
    } finally {
      setBusy(false);
    }
  }

  function exportFinesCsv() {
    const headers = ["Fine ID", "Issue ID", "Book", "Borrower", "Role", "Type", "Overdue Days", "Calculated", "Waived", "Paid", "Net Due", "Status", "Receipt No"];
    const rows = fines.map((f) =>
      [f.id, f.issueId, f.bookTitle, f.borrowerName, f.borrowerRole, f.fineType, f.overdueDays, f.calculatedAmount, f.waivedAmount, f.paidAmount, f.netAmount, f.status, f.receiptNo || ""]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-library-fines-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const tabs = [
    { id: "issues", label: "Issues & Renewals (" + issues.length + ")" },
    { id: "fines", label: "Fines (" + fines.length + ")" },
    { id: "lost", label: "Lost Books (" + lostBooks.length + ")" },
    { id: "categories", label: "Categories" },
    ...(isStaffView ? [{ id: "eligibility", label: "Eligibility Check" }, { id: "reports", label: "Reports" }] : []),
    { id: "policy", label: "Policy" },
  ];

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 mb-4" data-role-chart="LibraryOperations">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Circulation Trend</p>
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
              Library Desk: Renewals, Fines &amp; Lost Books
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}>
              {isLibrary ? "Librarian Full Ops" : isAdmin ? "Admin Read-Only + Policy" : "My Borrowings View"}
            </span>
          </div>
          <p className="text-xs sm:text-sm mt-0.5 mb-0" style={{ color: "var(--text-muted)" }}>
            Policy-based renewals, automated overdue fine calculation, lost book logging, and Admin approval workflows
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/library" className="px-3 py-2 rounded-xl text-xs font-semibold no-underline" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
            Open Book Catalog
          </Link>
          {isLibrary && (
            <button type="button" onClick={runSyncOverdue} disabled={busy} className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
              Sync Overdue Fines
            </button>
          )}
          <button type="button" onClick={loadAll} disabled={loading} className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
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

      {/* TAB 1: ISSUES & RENEWALS */}
      {tab === "issues" && (
        <div className="space-y-3">
          {pendingRenewals.length > 0 && isLibrary && (
            <div className="rounded-2xl p-4 space-y-2" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "#d97706" }}>
                Pending Renewal Requests ({pendingRenewals.length})
              </div>
              {pendingRenewals.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-xl" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                  <div>
                    <strong>{r.bookTitle}</strong> • {r.borrowerName} ({r.borrowerRole}) • {r.oldDueDate} &rarr; <strong>{r.newDueDate}</strong>
                    {r.requestReason ? <span className="ml-2" style={{ color: "var(--text-muted)" }}>({r.requestReason})</span> : null}
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" disabled={busy} onClick={() => handleRenewalDecision(r, "approved")} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>
                      Approve
                    </button>
                    <button type="button" disabled={busy} onClick={() => handleRenewalDecision(r, "rejected")} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#ef4444", border: "none" }}>
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl p-3 flex flex-wrap gap-2.5" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <input type="text" value={issueSearch} onChange={(e) => setIssueSearch(e.target.value)} placeholder="Search book, borrower, code..." className="flex-1 min-w-[180px] px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <select value={issueStatus} onChange={(e) => setIssueStatus(e.target.value)} className="px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <option value="issued">Active Issued</option>
              <option value="overdue">Overdue Only</option>
              <option value="returned">Returned</option>
              <option value="">All History</option>
            </select>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Book</th>
                    <th className="py-2.5 px-3">Borrower</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Renewals</th>
                    <th className="py-2.5 px-3">Est. Fine</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.length === 0 ? (
                    <tr><td colSpan={7} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No issued book records found.</td></tr>
                  ) : (
                    issues.map((i) => (
                      <tr key={i.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold">{i.bookTitle}</div>
                          {i.accessionNo ? <div className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>{i.accessionNo}</div> : null}
                        </td>
                        <td className="py-2.5 px-3">
                          <div>{i.borrowerName}</div>
                          <div className="text-[10px] capitalize" style={{ color: "var(--text-muted)" }}>{i.borrowerRole} {i.borrowerCode ? "• " + i.borrowerCode : ""}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">{i.dueDate || "-"}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize" style={pillStyle(i.isOverdue ? "overdue" : i.status)}>
                            {i.isOverdue ? `Overdue (${i.rawOverdueDays}d)` : i.status}
                          </span>
                          {i.lostRecord && !["recovered", "replaced"].includes(i.lostRecord.status) && (
                            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-semibold" style={pillStyle("confirmed_lost")}>Lost</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{i.approvedRenewals}/{i.maxRenewals}</td>
                        <td className="py-2.5 px-3 font-mono">{i.estimatedFine > 0 ? "Rs. " + i.estimatedFine : "-"}</td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          {isLibrary && i.canRenew && (
                            <button type="button" disabled={busy} onClick={() => handleDirectRenew(i)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>
                              Renew
                            </button>
                          )}
                          {isLibrary && i.status === "issued" && !i.lostRecord && (
                            <button type="button" onClick={() => { setModal({ type: "lost_book", target: i }); setModalAmount(String(i.bookPrice || policy?.defaultLostBookFine || 500)); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "rgba(239, 68, 68, 0.14)", color: "#ef4444", border: "none" }}>
                              Mark Lost
                            </button>
                          )}
                          {!isStaffView && i.canRenew && (
                            <button type="button" onClick={() => { setModal({ type: "renew_request", target: i }); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>
                              Request Renewal
                            </button>
                          )}
                          {i.pendingRenewal && (
                            <span className="text-[10.5px] font-semibold" style={{ color: "#d97706" }}>Renewal Pending</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FINES */}
      {tab === "fines" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total Records", val: fineSummary.totalRecords, color: "var(--text-primary)" },
              { label: "Unpaid Due", val: "Rs. " + fineSummary.unpaidAmount, color: "#ef4444" },
              { label: "Collected", val: "Rs. " + fineSummary.collectedAmount, color: "#10b981" },
              { label: "Waived", val: "Rs. " + fineSummary.waivedAmount, color: "#64748b" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl p-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>{k.label}</div>
                <div className="text-lg font-bold mt-0.5" style={{ color: k.color }}>{k.val}</div>
              </div>
            ))}
          </div>

          {isStaffView && (
            <div className="flex justify-end gap-2">
              <button type="button" onClick={exportFinesCsv} disabled={fines.length === 0} className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                Export Fines CSV
              </button>
            </div>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Book / Type</th>
                    <th className="py-2.5 px-3">Borrower</th>
                    <th className="py-2.5 px-3">Days</th>
                    <th className="py-2.5 px-3">Calc.</th>
                    <th className="py-2.5 px-3">Net Due</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {fines.length === 0 ? (
                    <tr><td colSpan={7} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No fine records yet.</td></tr>
                  ) : (
                    fines.map((f) => (
                      <tr key={f.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold">{f.bookTitle}</div>
                          <div className="text-[10px] capitalize" style={{ color: "var(--text-muted)" }}>{fmtStatus(f.fineType)} {f.receiptNo ? "• " + f.receiptNo : ""}</div>
                        </td>
                        <td className="py-2.5 px-3">{f.borrowerName}</td>
                        <td className="py-2.5 px-3 font-mono">{f.overdueDays || "-"}</td>
                        <td className="py-2.5 px-3 font-mono">Rs. {f.calculatedAmount}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold">Rs. {f.netAmount}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize" style={pillStyle(f.status)}>{fmtStatus(f.status)}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          {isLibrary && f.status === "unpaid" && (
                            <>
                              <button type="button" onClick={() => { setModal({ type: "pay_fine", target: f }); setModalMethod("Cash"); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>
                                Collect
                              </button>
                              {!isAdmin && (<button type="button" onClick={() => { setModal({ type: "waiver", target: f }); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "rgba(245, 158, 11, 0.16)", color: "#d97706", border: "none" }}>
                                Request Waiver
                              </button>)}
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOST BOOKS */}
      {tab === "lost" && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
          <div className="erp-table-container overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th className="py-2.5 px-3">Book</th>
                  <th className="py-2.5 px-3">Borrower</th>
                  <th className="py-2.5 px-3">Reported</th>
                  <th className="py-2.5 px-3">Fine / Cost</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lostBooks.length === 0 ? (
                  <tr><td colSpan={6} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No lost book records.</td></tr>
                ) : (
                  lostBooks.map((l) => (
                    <tr key={l.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold">{l.bookTitle}</div>
                        <div className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>{l.remarks}</div>
                      </td>
                      <td className="py-2.5 px-3">{l.borrowerName}</td>
                      <td className="py-2.5 px-3 font-mono">{l.reportedDate}</td>
                      <td className="py-2.5 px-3 font-mono">Rs. {l.fineAmount}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize" style={pillStyle(l.status)}>{fmtStatus(l.status)}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                        {isLibrary && !["recovered", "replaced"].includes(l.status) && (
                          <>
                            <button type="button" onClick={() => { setModal({ type: "resolve_lost", target: l, resolutionStatus: "recovered" }); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>
                              Recovered
                            </button>
                            <button type="button" onClick={() => { setModal({ type: "resolve_lost", target: l, resolutionStatus: "replaced" }); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "rgba(6, 86, 147, 0.14)", color: "var(--brand-primary)", border: "none" }}>
                              Replaced
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CATEGORIES */}
      {tab === "categories" && (
        <div className="space-y-3">
          {isLibrary && (
            <form onSubmit={handleSaveCategory} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Category Name *</label>
                <input type="text" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. DATA SCIENCE" className="w-full px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Code</label>
                <input type="text" value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="DSC" className="w-full px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Description</label>
                <input type="text" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Optional note" className="w-full px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>
                  {editingCatId ? "Update" : "+ Add Category"}
                </button>
                {editingCatId && (
                  <button type="button" onClick={() => { setEditingCatId(null); setCatName(""); setCatCode(""); setCatDesc(""); }} className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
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
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Status</th>
                    {isLibrary && <th className="py-2.5 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                      <td className="py-2.5 px-3 font-semibold">{c.name}</td>
                      <td className="py-2.5 px-3 font-mono">{c.code || "-"}</td>
                      <td className="py-2.5 px-3" style={{ color: "var(--text-secondary)" }}>{c.description || "-"}</td>
                      <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={pillStyle(c.isActive ? "approved" : "waived")}>{c.isActive ? "Active" : "Disabled"}</span></td>
                      {isLibrary && (
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => { setEditingCatId(c.id); setCatName(c.name); setCatCode(c.code || ""); setCatDesc(c.description || ""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                            Edit
                          </button>
                          {c.isActive && (
                            !isAdmin && (<button type="button" onClick={() => { setModal({ type: "cat_delete", target: c }); setModalNote(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "rgba(239, 68, 68, 0.14)", color: "#ef4444", border: "none" }}>
                              Request Delete
                            </button>)
                          )}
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

      {/* TAB 5: ELIGIBILITY CHECK */}
      {tab === "eligibility" && isStaffView && (
        <div className="space-y-3">
          <form onSubmit={handleCheckEligibility} className="rounded-2xl p-4 flex flex-wrap gap-2.5" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <input type="text" value={eligQuery} onChange={(e) => setEligQuery(e.target.value)} placeholder="Enter Student Enrollment No. or Login ID (e.g. E26169538900001)" className="flex-1 min-w-[220px] px-3 py-2 rounded-xl text-xs outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>
              Check Eligibility
            </button>
          </form>

          {eligResult && (
            <div className="rounded-2xl p-4 space-y-2 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold">{eligResult.borrowerName}</span>
                <span className="capitalize" style={{ color: "var(--text-muted)" }}>({eligResult.borrowerRole})</span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold" style={pillStyle(eligResult.eligible ? "approved" : "rejected")}>
                  {eligResult.eligible ? "ELIGIBLE TO BORROW" : "BLOCKED BY POLICY"}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div>Active Books: <strong>{eligResult.activeIssuedCount} / {eligResult.maxBooks}</strong></div>
                <div>Overdue Books: <strong>{eligResult.overdueCount}</strong></div>
                <div>Unpaid Library Fine: <strong>Rs. {eligResult.unpaidFineTotal}</strong></div>
                <div>Fee Clearance: <span className="px-2 py-0.5 rounded-full font-semibold" style={pillStyle(eligResult.feeClearanceStatus === "Cleared" ? "cleared" : "overdue")}>{eligResult.feeClearanceStatus}</span></div>
              </div>
              {eligResult.reasons?.length > 0 && (
                <ul className="m-0 pl-4 text-xs" style={{ color: "#ef4444" }}>
                  {eligResult.reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: REPORTS */}
      {tab === "reports" && isStaffView && report && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[
            { label: "Catalog Titles", val: report.catalogTitles },
            { label: "Active Categories", val: report.totalCategories },
            { label: "Active Issued Books", val: report.activeIssuedCount },
            { label: "Overdue Books", val: report.overdueCount },
            { label: "Returned Books", val: report.returnedCount },
            { label: "Pending Renewals", val: report.pendingRenewalsCount },
            { label: "Approved Renewals", val: report.approvedRenewalsCount },
            { label: "Active Lost Books", val: report.lostBooksActiveCount },
            { label: "Unpaid Fine Total", val: "Rs. " + report.unpaidFineTotal },
            { label: "Collected Fine Total", val: "Rs. " + report.collectedFineTotal },
            { label: "Waived Fine Total", val: "Rs. " + report.waivedFineTotal },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl p-3.5" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>{k.label}</div>
              <div className="text-xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>{k.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: POLICY */}
      {tab === "policy" && policyForm && (
        <form onSubmit={handleSavePolicy} className="rounded-2xl p-4 sm:p-5 space-y-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
          <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            Library Borrowing &amp; Fine Policy {isAdmin ? "(Admin Editable)" : "(Read-Only)"}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
            {[
              ["finePerDay", "Fine Per Day (Rs.)"],
              ["graceDays", "Grace Days"],
              ["maxFinePerBook", "Max Fine Cap (Rs.)"],
              ["defaultLostBookFine", "Default Lost Fine (Rs.)"],
              ["renewalExtensionDays", "Renewal Days"],
              ["studentMaxBooks", "Student Max Books"],
              ["studentLoanDays", "Student Loan Days"],
              ["studentMaxRenewals", "Student Max Renewals"],
              ["facultyMaxBooks", "Faculty Max Books"],
              ["facultyLoanDays", "Faculty Loan Days"],
              ["facultyMaxRenewals", "Faculty Max Renewals"],
              ["staffMaxBooks", "Staff Max Books"],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>{label}</label>
                <input
                  type="number"
                  disabled={!isAdmin}
                  value={policyForm[key] ?? ""}
                  onChange={(e) => setPolicyForm((p) => ({ ...p, [key]: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-xl text-xs outline-none disabled:opacity-70"
                  style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
            <label className="flex items-center gap-2">
              <input type="checkbox" disabled={!isAdmin} checked={Boolean(policyForm.blockIssueIfOverdue)} onChange={(e) => setPolicyForm((p) => ({ ...p, blockIssueIfOverdue: e.target.checked }))} />
              Block new issue if borrower has overdue books
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" disabled={!isAdmin} checked={Boolean(policyForm.blockIssueIfUnpaidFine)} onChange={(e) => setPolicyForm((p) => ({ ...p, blockIssueIfUnpaidFine: e.target.checked }))} />
              Block new issue if borrower has unpaid library fine
            </label>
          </div>
          {isAdmin && (
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
              {busy ? "Saving..." : "Save Policy"}
            </button>
          )}
        </form>
      )}

      {/* SHARED MODAL */}
      {modal && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !busy && setModal(null)}>
          <div className="w-full max-w-md rounded-2xl p-5 space-y-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} onClick={(e) => e.stopPropagation()}>
            <h3 className="erp-modal-title text-base font-bold m-0">
              {modal.type === "renew_request" && "Request Book Renewal"}
              {modal.type === "lost_book" && "Report Lost Book"}
              {modal.type === "pay_fine" && "Collect Library Fine"}
              {modal.type === "waiver" && "Request Admin Fine Waiver"}
              {modal.type === "cat_delete" && "Request Category Deletion"}
              {modal.type === "resolve_lost" && "Mark Lost Book " + modal.resolutionStatus}
            </h3>
            <form onSubmit={submitModal} className="space-y-3 text-xs">
              {modal.type === "pay_fine" && (
                <div>
                  <div className="mb-2">Amount Due: <strong>Rs. {modal.target.netAmount}</strong></div>
                  <label className="block font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Payment Mode</label>
                  <select value={modalMethod} onChange={(e) => setModalMethod(e.target.value)} className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Online">Online</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              )}
              {modal.type === "lost_book" && (
                <div>
                  <label className="block font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Replacement Cost / Fine (Rs.)</label>
                  <input type="number" min="0" step="0.01" value={modalAmount} onChange={(e) => setModalAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                </div>
              )}
              {modal.type !== "pay_fine" && (
                <div>
                  <label className="block font-semibold mb-1" style={{ color: "var(--text-secondary)" }}>Reason / Remarks</label>
                  <textarea rows={3} value={modalNote} onChange={(e) => setModalNote(e.target.value)} placeholder="Enter details (min 5 characters for approvals)..." className="w-full p-2.5 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" disabled={busy} onClick={() => setModal(null)} className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>Cancel</button>
                <button type="submit" disabled={busy} className="px-3.5 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>{busy ? "Saving..." : "Confirm"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}