import SearchFilterBar from "../components/SearchFilterBar";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

function csvCell(val) {
  let s = String(val == null ? "" : val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function fmtMoney(v) {
  const n = Number(v || 0);
  return "Rs. " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (["paid", "approved", "verified", "matched"].includes(s)) {
    return { background: "rgba(16, 185, 129, 0.16)", color: "#10b981" };
  }
  if (["rejected", "flagged", "discrepancy", "cancelled"].includes(s)) {
    return { background: "rgba(239, 68, 68, 0.16)", color: "#ef4444" };
  }
  return { background: "rgba(245, 158, 11, 0.18)", color: "#d97706" };
}

function fmtLabel(s) {
  return String(s || "").replace(/_/g, " ");
}

function fmtDateTime(val) {
  if (!val) return "-";
  try {
    return new Date(val).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    
}
}

export default function FinanceSuite() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const __voRole = String((typeof user !== "undefined" ? user?.role : "") || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const role = String(user?.role || "").toLowerCase();
  const isFacultyOnly = role === "faculty";

  const [tab, setTab] = useState(isFacultyOnly ? "salaries" : "report");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [meta, setMeta] = useState({
    isAdmin: false,
    isAccountsManager: false,
    canManageFinance: !isFacultyOnly,
    expenseManagerLimit: 5000,
    expenseCategories: [],
    adjustmentTypes: [],
    paymentModes: ["Bank Transfer", "UPI", "Cheque", "Cash", "Card"],
    staffOptions: [],
    feeOptions: [],
  });

  const [report, setReport] = useState(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [expSummary, setExpSummary] = useState({ count: 0, pendingTotal: 0, approvedTotal: 0, paidTotal: 0 });
  const [salaries, setSalaries] = useState([]);
  const [salSummary, setSalSummary] = useState({ count: 0, draftTotal: 0, approvedTotal: 0, paidTotal: 0 });
  const [adjustments, setAdjustments] = useState([]);
  const [adjSummary, setAdjSummary] = useState({ count: 0, pendingCount: 0, approvedReversals: 0, approvedRefunds: 0, approvedConcessions: 0 });
  const [recons, setRecons] = useState([]);
  const [reconSummary, setReconSummary] = useState({ total: 0, matched: 0, discrepancy: 0, pendingVerification: 0, verified: 0 });
  const [auditLogs, setAuditLogs] = useState([]);

  // Forms
  const [expForm, setExpForm] = useState({
    category: "Utilities",
    vendorName: "",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Bank Transfer",
    billRef: "",
    description: "",
  });

  const [salForm, setSalForm] = useState({
    userId: "",
    payMonth: new Date().toISOString().slice(0, 7),
    basicPay: "",
    allowances: "0",
    deductions: "0",
    remarks: "",
  });

  const [adjForm, setAdjForm] = useState({
    adjustmentType: "",
    feeId: "",
    amount: "",
    reason: "",
  });

  const [recForm, setRecForm] = useState({
    statementDate: new Date().toISOString().slice(0, 10),
    bankName: "",
    accountLast4: "",
    bankReference: "",
    entryType: "credit",
    bankAmount: "",
    bookAmount: "",
    notes: "",
  });

  // Payslip Modal & Action Remark Modal
  const [payslipTarget, setPayslipTarget] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null); // { kind, target, status }
  const [modalRemark, setModalRemark] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const mRes = await api.get("/finance/meta");
      const m = mRes.data || {};
      setMeta((prev) => ({ ...prev, ...m }));

      if (!m.canManageFinance) {
        const sRes = await api.get("/finance/salaries");
        setSalaries(Array.isArray(sRes.data?.salaries) ? sRes.data.salaries : []);
        if (sRes.data?.summary) setSalSummary(sRes.data.summary);
        return;
      }

      const repParams = {};
      if (dateFrom) repParams.from = dateFrom;
      if (dateTo) repParams.to = dateTo;

      const [rRes, eRes, sRes, aRes, rcRes, auRes] = await Promise.all([
        api.get("/finance/reports/income-expenditure", { params: repParams }),
        api.get("/finance/expenses"),
        api.get("/finance/salaries"),
        api.get("/finance/adjustments"),
        api.get("/finance/reconciliations"),
        api.get("/finance/audit-logs"),
      ]);

      setReport(rRes.data || null);
      setExpenses(Array.isArray(eRes.data?.expenses) ? eRes.data.expenses : []);
      if (eRes.data?.summary) setExpSummary(eRes.data.summary);
      setSalaries(Array.isArray(sRes.data?.salaries) ? sRes.data.salaries : []);
      if (sRes.data?.summary) setSalSummary(sRes.data.summary);
      setAdjustments(Array.isArray(aRes.data?.adjustments) ? aRes.data.adjustments : []);
      if (aRes.data?.summary) setAdjSummary(aRes.data.summary);
      setRecons(Array.isArray(rcRes.data?.reconciliations) ? rcRes.data.reconciliations : []);
      if (rcRes.data?.summary) setReconSummary(rcRes.data.summary);
      setAuditLogs(Array.isArray(auRes.data?.logs) ? auRes.data.logs : []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load finance module."));
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const canApprove = meta.isAdmin || meta.isAccountsManager;

  async function handleCreateExpense(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const { data } = await api.post("/finance/expenses", { ...expForm, amount: Number(expForm.amount) });
      setInfo(data?.message || "Expense submitted.");
      setExpForm((p) => ({ ...p, vendorName: "", amount: "", billRef: "", description: "" }));
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not create expense."));
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkExpensePaid(exp) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/finance/expenses/" + exp.id + "/mark-paid", {});
      setInfo(data?.message || "Expense marked paid.");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not mark expense paid."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSalary(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const { data } = await api.post("/finance/salaries", {
        ...salForm,
        basicPay: Number(salForm.basicPay),
        allowances: Number(salForm.allowances || 0),
        deductions: Number(salForm.deductions || 0),
      });
      setInfo(data?.message || "Salary draft created.");
      setSalForm((p) => ({ ...p, basicPay: "", allowances: "0", deductions: "0", remarks: "" }));
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not create salary entry."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSalaryAction(sal, action) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.patch("/finance/salaries/" + sal.id + "/process", { action });
      setInfo(data?.message || "Salary updated.");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not process salary."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAdjustment(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const { data } = await api.post("/finance/adjustments", {
        adjustmentType: adjForm.adjustmentType,
        feeId: adjForm.feeId || null,
        amount: adjForm.amount ? Number(adjForm.amount) : undefined,
        reason: adjForm.reason.trim(),
      });
      setInfo(data?.message || "Adjustment request submitted.");
      setAdjForm({ adjustmentType: "", feeId: "", amount: "", reason: "" });
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not create adjustment request."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRecon(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const { data } = await api.post("/finance/reconciliations", {
        ...recForm,
        bankAmount: Number(recForm.bankAmount),
        bookAmount: Number(recForm.bookAmount),
      });
      setInfo(data?.message || "Reconciliation logged.");
      setRecForm((p) => ({ ...p, bankReference: "", bankAmount: "", bookAmount: "", notes: "" }));
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not log reconciliation."));
    } finally {
      setBusy(false);
    }
  }

  async function submitDecision(e) {
    e.preventDefault();
    if (!decisionModal) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (decisionModal.kind === "expense") {
        const { data } = await api.patch("/finance/expenses/" + decisionModal.target.id + "/decision", {
          status: decisionModal.status,
          remark: modalRemark.trim() || undefined,
        });
        setInfo(data?.message || "Expense updated.");
      } else if (decisionModal.kind === "recon") {
        const { data } = await api.patch("/finance/reconciliations/" + decisionModal.target.id + "/verify", {
          decision: decisionModal.status,
          remark: modalRemark.trim() || undefined,
        });
        setInfo(data?.message || "Reconciliation updated.");
      }
      setDecisionModal(null);
      setModalRemark("");
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Action failed."));
    } finally {
      setBusy(false);
    }
  }

  function exportReportCsv() {
    if (!report) return;
    const rows = [
      ["Section", "Line Item", "Amount (INR)"],
      ["Income", "Paid Fees", report.income.paidFees],
      ["Income", "Library Fine Income", report.income.libraryFineIncome],
      ["Income", "Gross Income", report.income.grossIncome],
      ["Income", "Pending Receivables (Unpaid)", report.income.pendingReceivables],
      ["Adjustments", "Approved Reversals", -report.adjustments.reversals],
      ["Adjustments", "Approved Refunds", -report.adjustments.refunds],
      ["Adjustments", "Approved Concessions", -report.adjustments.concessions],
      ["Summary", "Net Income", report.netIncome],
      ["Expenditure", "Expenses Paid", report.expenditure.expensesPaid],
      ["Expenditure", "Expenses Approved (Unpaid)", report.expenditure.expensesApprovedUnpaid],
      ["Expenditure", "Salaries Paid", report.expenditure.salariesPaid],
      ["Expenditure", "Total Expenditure", report.expenditure.totalExpenditure],
      ["Summary", "Net Surplus / (Deficit)", report.netSurplus],
    ];
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-income-expenditure-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const tabs = isFacultyOnly
    ? [{ id: "salaries", label: "My Salary Slips (" + salaries.length + ")" }]
    : [
        { id: "report", label: "Income & Expenditure" },
        { id: "expenses", label: "Expenses (" + expenses.length + ")" },
        { id: "salaries", label: "Payroll / Salary (" + salaries.length + ")" },
        { id: "adjustments", label: "Refunds & Concessions (" + adjustments.length + ")" },
        { id: "recon", label: "Bank Reconciliation (" + recons.length + ")" },
        { id: "audit", label: "Financial Audit (" + auditLogs.length + ")" },
      ];

  return (
    <div className="space-y-4">
      <div className="erp-card p-4 mb-4" data-role-chart="FinanceSuite">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Collection & Dues Mix</p>
        {(() => {
          const rows = [];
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search financesuite..." className="mb-3" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold m-0" style={{ color: "var(--text-primary)" }}>
              {isFacultyOnly ? "My Salary Slips" : "Accounts & Financial Suite"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: "rgba(6, 86, 147, 0.12)", color: "var(--brand-primary)" }}>
              {isFacultyOnly ? "Self-Only Confidential View" : meta.isAdmin ? "Admin Oversight + Approve" : meta.isAccountsManager ? "Accounts Manager" : "Accounts Maker (No Self-Approve)"}
            </span>
          </div>
          <p className="text-xs sm:text-sm mt-0.5 mb-0" style={{ color: "var(--text-muted)" }}>
            {isFacultyOnly
              ? "View and print your approved and paid monthly salary slips"
              : "Expenses, payroll, reversals/refunds, bank reconciliation & I&E ledger with strict Maker-Checker controls"}
          </p>
        </div>

        <button type="button" onClick={loadAll} disabled={loading} className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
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

      {/* TAB 1: INCOME & EXPENDITURE */}
      {!isFacultyOnly && tab === "report" && report && (
        <div className="space-y-4">
          <div className="rounded-2xl p-3 flex flex-wrap items-end justify-between gap-2.5 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label htmlFor="finance-date-from" className="block text-[10.5px] font-semibold mb-1" style={{ color: "var(--text-muted)" }}>From</label>
                <input id="finance-date-from" name="dateFrom" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-1.5 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              <div>
                <label htmlFor="finance-date-to" className="block text-[10.5px] font-semibold mb-1" style={{ color: "var(--text-muted)" }}>To</label>
                <input id="finance-date-to" name="dateTo" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-1.5 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              </div>
              {(dateFrom || dateTo) && (
                <button type="button" onClick={() => { setDateFrom(""); setDateTo(""); }} className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>Clear</button>
              )}
            </div>
            <button type="button" onClick={exportReportCsv} className="px-3.5 py-2 rounded-xl font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>
              Export I&amp;E CSV
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Gross Income (Fees + Fines)", val: fmtMoney(report.income.grossIncome), color: "#10b981" },
              { label: "Approved Adjustments (-)", val: fmtMoney(report.adjustments.totalAdjustments), color: "#d97706" },
              { label: "Total Expenditure", val: fmtMoney(report.expenditure.totalExpenditure), color: "#ef4444" },
              { label: "Net Surplus / (Deficit)", val: fmtMoney(report.netSurplus), color: report.netSurplus >= 0 ? "#10b981" : "#ef4444" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl p-4" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
                <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>{k.label}</div>
                <div className="text-lg font-bold mt-1 font-mono" style={{ color: k.color }}>{k.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl p-4 space-y-2" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <h3 className="text-sm font-bold m-0">Income &amp; Adjustments Breakdown</h3>
              <div className="flex justify-between"><span>Paid Student Fees</span><span className="font-mono font-semibold">{fmtMoney(report.income.paidFees)}</span></div>
              <div className="flex justify-between"><span>Library Fines Collected</span><span className="font-mono font-semibold">{fmtMoney(report.income.libraryFineIncome)}</span></div>
              <div className="flex justify-between" style={{ color: "#d97706" }}><span>Approved Reversals</span><span className="font-mono">- {fmtMoney(report.adjustments.reversals)}</span></div>
              <div className="flex justify-between" style={{ color: "#d97706" }}><span>Approved Refunds</span><span className="font-mono">- {fmtMoney(report.adjustments.refunds)}</span></div>
              <div className="flex justify-between" style={{ color: "#d97706" }}><span>Concessions</span><span className="font-mono">- {fmtMoney(report.adjustments.concessions)}</span></div>
              <div className="flex justify-between pt-2 font-bold" style={{ borderTop: "1px solid var(--glass-border)" }}><span>Net Realized Income</span><span className="font-mono">{fmtMoney(report.netIncome)}</span></div>
              <div className="flex justify-between pt-1" style={{ color: "var(--text-muted)" }}><span>Pending Fee Receivables (not counted)</span><span className="font-mono">{fmtMoney(report.income.pendingReceivables)}</span></div>
            </div>

            <div className="rounded-2xl p-4 space-y-2" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <h3 className="text-sm font-bold m-0">Expenditure Breakdown</h3>
              <div className="flex justify-between"><span>Paid Operational Expenses</span><span className="font-mono font-semibold">{fmtMoney(report.expenditure.expensesPaid)}</span></div>
              <div className="flex justify-between"><span>Approved Unpaid Expenses</span><span className="font-mono font-semibold">{fmtMoney(report.expenditure.expensesApprovedUnpaid)}</span></div>
              <div className="flex justify-between"><span>Salaries Paid</span><span className="font-mono font-semibold">{fmtMoney(report.expenditure.salariesPaid)}</span></div>
              <div className="flex justify-between pt-2 font-bold" style={{ borderTop: "1px solid var(--glass-border)" }}><span>Total Expenditure</span><span className="font-mono">{fmtMoney(report.expenditure.totalExpenditure)}</span></div>
              {Object.keys(report.expenditure.byCategory || {}).length > 0 && (
                <div className="pt-2 space-y-1">
                  <div className="text-[10.5px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>By Category</div>
                  {Object.entries(report.expenditure.byCategory).map(([cat, amt]) => (
                    <div key={cat} className="flex justify-between text-[11px]"><span>{cat}</span><span className="font-mono">{fmtMoney(amt)}</span></div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXPENSES */}
      {!isFacultyOnly && tab === "expenses" && (
        <div className="space-y-3">
          <form onSubmit={handleCreateExpense} className="rounded-2xl p-4 space-y-2.5 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Log New Expense <span className="text-[11px] font-normal" style={{ color: "var(--text-muted)" }}>(Above {fmtMoney(meta.expenseManagerLimit)} requires Admin approval)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select value={expForm.category} onChange={(e) => setExpForm((p) => ({ ...p, category: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                {(meta.expenseCategories.length ? meta.expenseCategories : ["Utilities", "Maintenance", "Other"]).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="text" value={expForm.vendorName} onChange={(e) => setExpForm((p) => ({ ...p, vendorName: e.target.value }))} placeholder="Vendor / Payee" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="number" step="0.01" min="1" value={expForm.amount} onChange={(e) => setExpForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Amount (Rs.) *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="date" value={expForm.expenseDate} onChange={(e) => setExpForm((p) => ({ ...p, expenseDate: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <select value={expForm.paymentMode} onChange={(e) => setExpForm((p) => ({ ...p, paymentMode: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                {meta.paymentModes.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <input type="text" value={expForm.billRef} onChange={(e) => setExpForm((p) => ({ ...p, billRef: e.target.value }))} placeholder="Invoice / Bill No." className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="text" value={expForm.description} onChange={(e) => setExpForm((p) => ({ ...p, description: e.target.value }))} placeholder="Description (min 5 chars) *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                Submit Expense
              </button>
            </div>
          </form>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl p-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}><div style={{ color: "var(--text-muted)" }}>Pending Approval</div><div className="font-mono font-bold text-base" style={{ color: "#d97706" }}>{fmtMoney(expSummary.pendingTotal)}</div></div>
            <div className="rounded-2xl p-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}><div style={{ color: "var(--text-muted)" }}>Approved Unpaid</div><div className="font-mono font-bold text-base" style={{ color: "var(--brand-primary)" }}>{fmtMoney(expSummary.approvedTotal)}</div></div>
            <div className="rounded-2xl p-3" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}><div style={{ color: "var(--text-muted)" }}>Paid</div><div className="font-mono font-bold text-base" style={{ color: "#10b981" }}>{fmtMoney(expSummary.paidTotal)}</div></div>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Ref / Date</th>
                    <th className="py-2.5 px-3">Category / Vendor</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Maker</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr><td colSpan={6} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No expense records yet.</td></tr>
                  ) : (
                    expenses.map((ex) => {
                      const isSelf = String(ex.createdById) === String(user?.id);
                      const canDecide = canApprove && !isSelf && (!ex.requiresAdminApproval || meta.isAdmin);
                      return (
                        <tr key={ex.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                          <td className="py-2.5 px-3 font-mono"><div>{ex.expenseRef}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>{ex.expenseDate}</div></td>
                          <td className="py-2.5 px-3"><div className="font-semibold">{ex.category} {ex.vendorName ? "• " + ex.vendorName : ""}</div><div className="text-[10.5px]" style={{ color: "var(--text-secondary)" }}>{ex.description}</div></td>
                          <td className="py-2.5 px-3 font-mono font-semibold">{fmtMoney(ex.amount)}{ex.requiresAdminApproval ? <div className="text-[10px]" style={{ color: "#d97706" }}>Admin Only</div> : null}</td>
                          <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(ex.status)}>{fmtLabel(ex.status)}</span></td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">{ex.createdByLoginId}</td>
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            {ex.status === "pending_approval" && canDecide && (
                              <>
                                <button type="button" onClick={() => { setDecisionModal({ kind: "expense", target: ex, status: "approved" }); setModalRemark(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>Approve</button>
                                <button type="button" onClick={() => { setDecisionModal({ kind: "expense", target: ex, status: "rejected" }); setModalRemark(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#ef4444", border: "none" }}>Reject</button>
                              </>
                            )}
                            {ex.status === "pending_approval" && isSelf && <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Self-approve blocked</span>}
                            {ex.status === "approved" && (
                              <button type="button" disabled={busy} onClick={() => handleMarkExpensePaid(ex)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>Mark Paid</button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAYROLL / SALARY */}
      {tab === "salaries" && (
        <div className="space-y-3">
          {!isFacultyOnly && (
            <form onSubmit={handleCreateSalary} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
              <select value={salForm.userId} onChange={(e) => setSalForm((p) => ({ ...p, userId: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                <option value="">Select Employee *</option>
                {meta.staffOptions.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>)}
              </select>
              <input type="month" value={salForm.payMonth} onChange={(e) => setSalForm((p) => ({ ...p, payMonth: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="number" step="0.01" min="0" value={salForm.basicPay} onChange={(e) => setSalForm((p) => ({ ...p, basicPay: e.target.value }))} placeholder="Basic Pay *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="number" step="0.01" min="0" value={salForm.allowances} onChange={(e) => setSalForm((p) => ({ ...p, allowances: e.target.value }))} placeholder="Allowances" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <input type="number" step="0.01" min="0" value={salForm.deductions} onChange={(e) => setSalForm((p) => ({ ...p, deductions: e.target.value }))} placeholder="Deductions" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
                Create Draft
              </button>
            </form>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Payslip</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3">Net Pay</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {salaries.length === 0 ? (
                    <tr><td colSpan={6} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>{isFacultyOnly ? "No approved or paid salary slips available yet." : "No salary entries created yet."}</td></tr>
                  ) : (
                    salaries.map((s) => {
                      const isSelf = String(s.createdById) === String(user?.id);
                      return (
                        <tr key={s.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                          <td className="py-2.5 px-3 font-mono font-semibold">{s.payslipNo}</td>
                          <td className="py-2.5 px-3"><div>{s.employeeName}</div><div className="text-[10px] capitalize" style={{ color: "var(--text-muted)" }}>{s.employeeRole} • {s.employeeLoginId}</div></td>
                          <td className="py-2.5 px-3 font-mono">{s.payMonth}</td>
                          <td className="py-2.5 px-3 font-mono font-bold">{fmtMoney(s.netPay)}</td>
                          <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(s.status)}>{fmtLabel(s.status)}</span></td>
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" onClick={() => setPayslipTarget(s)} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>Payslip</button>
                            {!isFacultyOnly && s.status === "draft" && canApprove && !isSelf && (
                              <button type="button" disabled={busy} onClick={() => handleSalaryAction(s, "approve")} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>Approve</button>
                            )}
                            {!isFacultyOnly && s.status === "approved" && (
                              <button type="button" disabled={busy} onClick={() => handleSalaryAction(s, "mark_paid")} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>Mark Paid</button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REFUNDS & CONCESSIONS */}
      {!isFacultyOnly && tab === "adjustments" && (
        <div className="space-y-3">
          {meta.isAdmin || role === "admin" ? (
            <div className="rounded-2xl p-3 text-xs font-medium" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-secondary)" }}>Admin Read-Only: Refund and concession requests can only be submitted by Accounts.</div>
          ) : (
          <form onSubmit={handleCreateAdjustment} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <select value={adjForm.adjustmentType} onChange={(e) => setAdjForm((p) => ({ ...p, adjustmentType: e.target.value }))} className="px-3 py-2 rounded-xl outline-none capitalize" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <option value="">-- Select Adjustment Type --</option>
              {(["refund", "concession"]).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={adjForm.feeId} onChange={(e) => setAdjForm((p) => ({ ...p, feeId: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <option value="">Linked Fee Record (optional)</option>
              {meta.feeOptions.map((f) => <option key={f.id} value={f.id}>{f.enrollmentNo || "Fee"} • {f.feeType} ({fmtMoney(f.amount)})</option>)}
            </select>
            <input type="number" step="0.01" min="0" value={adjForm.amount} onChange={(e) => setAdjForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Amount (Rs.) *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <input type="text" value={adjForm.reason} onChange={(e) => setAdjForm((p) => ({ ...p, reason: e.target.value }))} placeholder="Reason (min 5 chars) *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
              Request Approval
            </button>
          </form>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Ref</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Enrollment / Txn</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustments.length === 0 ? (
                    <tr><td colSpan={6} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No refund or concession entries yet.</td></tr>
                  ) : (
                    adjustments.map((a) => (
                      <tr key={a.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3 font-mono font-semibold">{a.adjustmentRef}</td>
                        <td className="py-2.5 px-3 capitalize font-semibold">{a.adjustmentType}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">{a.studentEnrollmentNo || "-"}{a.originalTransactionId ? <div style={{ color: "var(--text-muted)" }}>{a.originalTransactionId}</div> : null}</td>
                        <td className="py-2.5 px-3 font-mono font-bold" style={{ color: "#d97706" }}>- {fmtMoney(a.amount)}</td>
                        <td className="py-2.5 px-3" style={{ color: "var(--text-secondary)" }}>{a.reason}</td>
                        <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(a.status)}>{fmtLabel(a.status)}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Pending requests appear in <strong>Admin &rarr; Approvals Queue</strong> ({adjSummary.pendingCount} pending). Financial records cannot be deleted.
          </div>
        </div>
      )}

      {/* TAB 5: BANK RECONCILIATION */}
      {!isFacultyOnly && tab === "recon" && (
        <div className="space-y-3">
          <form onSubmit={handleCreateRecon} className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <input type="date" value={recForm.statementDate} onChange={(e) => setRecForm((p) => ({ ...p, statementDate: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <input type="text" value={recForm.bankName} onChange={(e) => setRecForm((p) => ({ ...p, bankName: e.target.value }))} placeholder="Bank Name *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <input type="text" maxLength={4} value={recForm.accountLast4} onChange={(e) => setRecForm((p) => ({ ...p, accountLast4: e.target.value }))} placeholder="A/c Last 4" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <input type="text" value={recForm.bankReference} onChange={(e) => setRecForm((p) => ({ ...p, bankReference: e.target.value }))} placeholder="UTR / Statement Ref *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <select value={recForm.entryType} onChange={(e) => setRecForm((p) => ({ ...p, entryType: e.target.value }))} className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
              <option value="credit">Credit (Inflow)</option>
              <option value="debit">Debit (Outflow)</option>
            </select>
            <input type="number" step="0.01" min="0" value={recForm.bankAmount} onChange={(e) => setRecForm((p) => ({ ...p, bankAmount: e.target.value }))} placeholder="Bank Amount *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <input type="number" step="0.01" min="0" value={recForm.bookAmount} onChange={(e) => setRecForm((p) => ({ ...p, bookAmount: e.target.value }))} placeholder="Book Amount *" className="px-3 py-2 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: "var(--brand-primary)", border: "none" }}>
              Log Entry
            </button>
          </form>

          <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                    <th className="py-2.5 px-3">Ref / Date</th>
                    <th className="py-2.5 px-3">Bank / UTR</th>
                    <th className="py-2.5 px-3">Bank vs Book</th>
                    <th className="py-2.5 px-3">Match</th>
                    <th className="py-2.5 px-3">Verification</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recons.length === 0 ? (
                    <tr><td colSpan={6} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No reconciliation records yet. ({reconSummary.total})</td></tr>
                  ) : (
                    recons.map((rc) => {
                      const isSelf = String(rc.createdById) === String(user?.id);
                      return (
                        <tr key={rc.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                          <td className="py-2.5 px-3 font-mono"><div>{rc.reconRef}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>{rc.statementDate}</div></td>
                          <td className="py-2.5 px-3"><div className="font-semibold">{rc.bankName} {rc.accountLast4 ? "••••" + rc.accountLast4 : ""}</div><div className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>{rc.bankReference} ({rc.entryType})</div></td>
                          <td className="py-2.5 px-3 font-mono">{fmtMoney(rc.bankAmount)} / {fmtMoney(rc.bookAmount)}<div className="text-[10px]">Diff: {fmtMoney(rc.variance)}</div></td>
                          <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(rc.matchStatus)}>{rc.matchStatus}</span></td>
                          <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize" style={pillStyle(rc.verificationStatus)}>{fmtLabel(rc.verificationStatus)}</span></td>
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            {rc.verificationStatus === "pending_verification" && canApprove && !isSelf && (
                              <>
                                <button type="button" onClick={() => { setDecisionModal({ kind: "recon", target: rc, status: "verified" }); setModalRemark(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#10b981", border: "none" }}>Verify</button>
                                <button type="button" onClick={() => { setDecisionModal({ kind: "recon", target: rc, status: "flagged" }); setModalRemark(""); }} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: "#ef4444", border: "none" }}>Flag</button>
                              </>
                            )}
                            {rc.verificationStatus === "pending_verification" && isSelf && <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Maker cannot verify</span>}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: FINANCIAL AUDIT */}
      {!isFacultyOnly && tab === "audit" && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}>
          <div className="erp-table-container overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Resource</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr><td colSpan={5} className="erp-table-empty py-6 text-center" style={{ color: "var(--text-muted)" }}>No financial audit entries recorded yet.</td></tr>
                ) : (
                  auditLogs.map((l) => (
                    <tr key={l.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                      <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>{fmtDateTime(l.createdAt)}</td>
                      <td className="py-2.5 px-3 font-mono">{l.actorLoginId || "-"} ({l.actorRole})</td>
                      <td className="py-2.5 px-3 font-mono font-semibold">{l.action}</td>
                      <td className="py-2.5 px-3">{l.resource}</td>
                      <td className="py-2.5 px-3 font-mono text-[10.5px]" style={{ color: "var(--text-muted)" }}>{l.detailsJson || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYSLIP MODAL */}
      {payslipTarget && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPayslipTarget(null)}>
          <div className="w-full max-w-md rounded-2xl p-5 space-y-3 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="erp-modal-title text-base font-bold m-0">ASM Polytechnic Payslip</h3>
              <span className="font-mono font-bold" style={{ color: "var(--brand-primary)" }}>{payslipTarget.payslipNo}</span>
            </div>
            <div className="space-y-1 p-3 rounded-xl" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)" }}>
              <div><strong>Employee:</strong> {payslipTarget.employeeName} ({payslipTarget.employeeLoginId})</div>
              <div><strong>Role / Dept:</strong> <span className="capitalize">{payslipTarget.employeeRole}</span> {payslipTarget.department ? "• " + payslipTarget.department : ""}</div>
              <div><strong>Pay Month:</strong> {payslipTarget.payMonth}</div>
              <div><strong>Status:</strong> <span className="capitalize font-semibold">{payslipTarget.status}</span> {payslipTarget.paymentRef ? "• Ref: " + payslipTarget.paymentRef : ""}</div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between"><span>Basic Pay</span><span className="font-mono">{fmtMoney(payslipTarget.basicPay)}</span></div>
              <div className="flex justify-between"><span>Allowances</span><span className="font-mono">{fmtMoney(payslipTarget.allowances)}</span></div>
              <div className="flex justify-between" style={{ color: "#ef4444" }}><span>Deductions</span><span className="font-mono">- {fmtMoney(payslipTarget.deductions)}</span></div>
              <div className="flex justify-between pt-2 font-bold text-sm" style={{ borderTop: "1px solid var(--glass-border)" }}><span>Net Pay</span><span className="font-mono">{fmtMoney(payslipTarget.netPay)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl font-semibold text-white cursor-pointer" style={{ background: "var(--brand-primary)", border: "none" }}>Print</button>
              <button type="button" onClick={() => setPayslipTarget(null)} className="px-3.5 py-2 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* DECISION / VERIFY MODAL */}
      {decisionModal && (
        <div className="erp-modal-backdrop" role="dialog" aria-modal="true" onClick={() => !busy && setDecisionModal(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5 space-y-3 text-xs" style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} onClick={(e) => e.stopPropagation()}>
            <h3 className="erp-modal-title text-base font-bold m-0 capitalize">
              {decisionModal.kind === "expense" ? decisionModal.status + " Expense" : decisionModal.status + " Reconciliation"}
            </h3>
            <form onSubmit={submitDecision} className="space-y-3">
              <textarea rows={3} value={modalRemark} onChange={(e) => setModalRemark(e.target.value)} placeholder="Enter audit remark (required for reject/flag/discrepancy)..." className="w-full p-2.5 rounded-xl outline-none" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }} />
              <div className="flex justify-end gap-2">
                <button type="button" disabled={busy} onClick={() => setDecisionModal(null)} className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer" style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>Cancel</button>
                <button type="submit" disabled={busy} className="px-3.5 py-1.5 rounded-xl font-semibold text-white cursor-pointer disabled:opacity-50" style={{ background: ["approved", "verified"].includes(decisionModal.status) ? "#10b981" : "#ef4444", border: "none" }}>
                  {busy ? "Saving..." : "Confirm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}