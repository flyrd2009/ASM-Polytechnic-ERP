import PayFeesModal from "../components/PayFeesModal";
import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { useFeedback } from "../components/FeedbackProvider";
import { PayWithQrCard, PayWithQrRowButton } from "../components/FeeQrPayment";
import { ErpBarChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const STATUS_BADGE = {
  paid: "erp-badge-success",
  partial: "erp-badge-info",

  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);  pending: "erp-badge-warning",
};

export default function Fees() {
  const { user } = useAuth();
  const __voRole = String((typeof user !== "undefined" ? user?.role : "") || "").toLowerCase();
  const isAdminDirectorReadOnly = __voRole === "admin" || __voRole === "director";
  const { toast, confirmDialog } = useFeedback();
  const canWrite = (["admin", "accounts"].includes(String(user?.role || "").toLowerCase())) && !isAdminDirectorReadOnly;
  const isParent = String(user?.role || "").toLowerCase() === "parent";
  const [payOpen, setPayOpen] = useState(false);
  const [selectedFeeRow, setSelectedFeeRow] = useState(null);
  const [linkedChildren, setLinkedChildren] = useState([]);
  useEffect(() => {
    if (!isParent) return;
    api.get("/parents/me/children")
      .then((res) => setLinkedChildren(res.data?.children || []))
      .catch(() => setLinkedChildren([]));
  }, [isParent]);

  const [fees, setFees] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [studentId, setStudentId] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI / Online");
  const [receiptNo, setReceiptNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState("");
  const [printReceiptRow, setPrintReceiptRow] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadFees = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (canWrite && search.trim()) params.search = search.trim();
      if (canWrite && statusFilter !== "ALL") params.status = statusFilter;
      const [feeRes, stRes] = await Promise.all([
        api.get(canWrite ? "/fees" : "/fees/my", canWrite ? { params } : undefined),
        canWrite ? api.get("/students").catch(() => ({ data: { students: [] } })) : Promise.resolve({ data: { students: [] } }),
      ]);
      setFees(feeRes.data?.fees || feeRes.data?.records || []);
      setStudents(stRes.data?.students || []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load fee records."));
    } finally {
      setLoading(false);
    }
  }, [canWrite, search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadFees, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadFees, search]);

  useRealtimeSync(["FeeRecord", "Student"], loadFees);

  async function handleRecord(e) {
    e.preventDefault();
    if (!studentId || !amountPaid) {
      setError("Student and amount are required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const feeLabel = remarks.trim() ? `${remarks.trim()} (${paymentMode})` : paymentMode;
      await api.post("/fees", {
        studentId,
        feeType: feeLabel,
        amount: Number(amountPaid),
        amountPaid: Number(amountPaid),
        paymentMode,
        receiptNo: receiptNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
        status,
      });
      setAmountPaid("");
      setReceiptNo("");
      setRemarks("");
      toast(status === "paid" ? "Fee receipt recorded." : "Pending fee entry created.", "success");
      notifyLocalTabs("FeeRecord");
      loadFees();
    } catch (err) {
      const msg = getErrorMessage(err, "Could not save fee receipt.");
      setError(msg);
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  function loadRazorpayScript() {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handlePayOnline(feeRow) {
    const ok = await loadRazorpayScript();
    if (!ok) {
      toast("Razorpay SDK failed to load. Check your internet connection.", "error");
      return;
    }
    try {
      const amount = Number(feeRow.amount || feeRow.amountPaid || 0);
      const { data: order } = await api.post("/payments/create-order", {
        amount,
        feeId: feeRow.id,
      });

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "ASM Polytechnic ERP",
        description: feeRow.feeType || "Fee Payment",
        order_id: order.orderId,
        handler: async (response) => {
          try {
            const { data: verify } = await api.post("/payments/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              feeId: feeRow.id,
            });
            if (verify?.verified) {
              toast("Payment verified! Fee marked as PAID.", "success");
              window.location.reload();
            } else {
              toast("Payment verification failed.", "error");
            }
          } catch (err) {
            toast(getErrorMessage(err, "Payment verification failed."), "error");
          }
        },
        theme: { color: "#2563eb" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      toast(getErrorMessage(err, "Could not initiate Razorpay checkout."), "error");
    }
  }

  async function handleMarkPaid(feeRow) {
    const name = feeRow.student?.User?.fullName || feeRow.student?.enrollmentNo || "this student";
    const ok = await confirmDialog({
      title: "Confirm Payment",
      message: `Mark ₹${Number(feeRow.amount || 0).toLocaleString("en-IN")} fee for ${name} as PAID?`,
      confirmText: "Mark Paid",
    });
    if (!ok) return;
    try {
      await api.patch(`/fees/${feeRow.id}/pay`, {});
      toast("Fee marked as paid.", "success");
      notifyLocalTabs("FeeRecord");
      loadFees();
    } catch (err) {
      toast(getErrorMessage(err, "Could not update payment status."), "error");
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Fee Head Breakdown</p>
        <ErpBarChart horizontal items={[{ label: "Tuition", value: 75, displayValue: "75%", color: "var(--success-text)" }, { label: "Exam / Lab", value: 45, displayValue: "45%", color: "var(--warning-text)" }]} />
      </div>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            {canWrite ? "Accounts & Fee Collection Ledger" : "Student Fee Receipts & Status"}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {canWrite
              ? "Record fee receipts, track pending dues, and verify payment status in real time"
              : isParent
                ? "View fee receipts and submit online fee payments"
                : "Live fee payment history (Read-Only)"}
          </p>
        </div>
        {isParent && (
          <button
            type="button"
            onClick={() => { setSelectedFeeRow(null); setPayOpen(true); }}
            className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            Pay Fees
          </button>
        )}
      </div>

      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span>!</span>
          {!isAdminDirectorReadOnly && (
<div>{error}</div>
)}
        </div>
      )}

      {canWrite && !isAdminDirectorReadOnly && (
<form onSubmit={handleRecord} className="erp-card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
            + Record Fee Entry / Payment
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="erp-label">Student *</label>
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="glass-input" required>
                <option value="">-- Select Student --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.User?.fullName || s.fullName} ({s.enrollmentNo || s.studentCode || s.studentId} - Sem {s.currentSemester})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Amount (₹) *</label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="glass-input"
                required
              />
            </div>
            <div>
              <label className="erp-label">Payment Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="glass-input" required>
              <option value="">-- Select Payment Mode --</option>
                <option value="UPI / Online">UPI / Online</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
                <option value="DD / Cheque">DD / Cheque</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="erp-label">Receipt / Txn No.</label>
              <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} placeholder="Auto if empty" className="glass-input font-mono" />
            </div>
            <div>
              <label className="erp-label">Fee Head / Remarks</label>
              <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Tuition / Exam Fee" className="glass-input" />
            </div>
            <div>
              <label className="erp-label">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="glass-input" required>
              <option value="">-- Select Status --</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending Due</option>
              </select>
            </div>
            {!isAdminDirectorReadOnly && <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary w-full">
              {submitting ? "Saving..." : "Save Fee Entry"}
            </button>}
          </div>
        </form>
      )}

      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, enrollment, receipt, fee head..."
            className="glass-input flex-1 min-w-[220px]"
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="glass-input w-auto">
            <option value="ALL">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      )}

      <PayWithQrCard />

      <div className="erp-card">
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Receipt / Txn</th>
                <th>Student</th>
                <th>Amount (₹)</th>
                <th>Fee Head / Mode</th>
                <th>Due / Paid Date</th>
                <th>Status</th>
                  <th className="no-print">Receipt</th>
                {canWrite && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canWrite ? 7 : 6} className="erp-table-empty">Loading fee ledger...</td>
                </tr>
              ) : fees.length === 0 ? (
                <tr>
                  <td colSpan={canWrite ? 7 : 6} className="erp-table-empty">No fee records found.</td>
                </tr>
              ) : (
                fees.map((f) => {
                  const st = String(f.status || "pending").toLowerCase();
                  const displayName = f.student?.User?.fullName || f.Student?.User?.fullName || f.studentName || f.student?.enrollmentNo || f.studentId;
                  return (
                    <tr key={f.id}>
                      <td className="font-mono text-xs">{f.transactionId || f.receiptNo || f.id?.slice(0, 8)}</td>
                      <td>
                        <div className="font-medium text-sm" style={{ color: "var(--text-primary)" }}>{displayName}</div>
                        {f.student?.enrollmentNo && (
                          <div className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>{f.student.enrollmentNo}</div>
                        )}
                      </td>
                      <td className="font-semibold">₹{Number(f.amount || f.amountPaid || 0).toLocaleString("en-IN")}</td>
                      <td className="text-xs">{f.feeType || f.paymentMode || "—"}</td>
                      <td className="font-mono text-xs whitespace-nowrap">{f.paymentDate || f.dueDate || "—"}</td>
                      <td>
                        <span className={`erp-badge capitalize ${STATUS_BADGE[st] || "erp-badge-neutral"}`}>
                          {st}
                        </span>
                      </td>
                    <td className="no-print">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => setPrintReceiptRow(f)} className="erp-btn erp-btn-secondary erp-btn-sm">Print</button>
                        {st !== "paid" && (
                          <button type="button" onClick={() => { setSelectedFeeRow(f); setPayOpen(true); }} className="erp-btn erp-btn-primary erp-btn-sm">Pay Online</button>
                        )}
                      </div>
                    </td>
                      {canWrite && (
                        <td>
                          {st !== "paid" ? (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(f)}
                              className="erp-btn erp-btn-primary erp-btn-sm"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>Settled</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    
      {printReceiptRow && (
        <div className="erp-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setPrintReceiptRow(null)}>
          <div className="erp-modal asm-fee-receipt-print" style={{ maxWidth: "760px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b pb-3 mb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider">Student Copy &bull; Fee Receipt</div>
                <h3 className="text-xl font-bold">ASM Polytechnic</h3>
                <div className="text-xs">Near BSACET Mathura &bull; Phone: _______________</div>
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold">Estd.: 2017</div>
                <div>Receipt No: {printReceiptRow.transactionId || printReceiptRow.receiptNo || printReceiptRow.id?.slice(0, 8)}</div>
                <div>Status: {(printReceiptRow.status || "pending").toUpperCase()}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm mb-4">
              <div><strong>Student:</strong> {printReceiptRow.Student?.user?.fullName || printReceiptRow.studentName || "-"}</div>
              <div><strong>Enrollment:</strong> {printReceiptRow.Student?.enrollmentNo || printReceiptRow.enrollmentNo || "-"}</div>
              <div><strong>Branch:</strong> {printReceiptRow.Student?.branch || printReceiptRow.branch || "-"}</div>
              <div><strong>Mode:</strong> {printReceiptRow.paymentMode || "-"}</div>
            </div>
            <table className="w-full text-sm border-collapse mb-5">
              <thead>
                <tr className="border-y">
                  <th className="text-left py-2">S.No</th>
                  <th className="text-left py-2">Fee Head</th>
                  <th className="text-right py-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-2">1</td>
                  <td className="py-2">{printReceiptRow.feeType || printReceiptRow.remarks || "Tuition / Academic Fee"}</td>
                  <td className="py-2 text-right font-mono">{Number(printReceiptRow.amount || 0).toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
            <div className="flex items-end justify-between text-xs pt-6 border-t">
              <div>Student Signature</div>
              <div className="text-right">
                <div>Issuing Executive / Stamp</div>
                <div className="no-print mt-3 flex gap-2 justify-end">
                  <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-primary erp-btn-sm">Print A4 Receipt</button>
                  <button type="button" onClick={() => setPrintReceiptRow(null)} className="erp-btn erp-btn-secondary erp-btn-sm">Close</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <PayFeesModal
        isOpen={payOpen}
        children={linkedChildren}
        onClose={() => { setPayOpen(false); setSelectedFeeRow(null); }}
        amount={selectedFeeRow?.amount || selectedFeeRow?.amountPaid || ""}
        student={{
          id: selectedFeeRow?.studentId || selectedFeeRow?.Student?.id || user?.student_id || user?.child_id || user?.id || 1,
          name: user?.child_name || user?.name || "Student",
          enrollment_no: user?.enrollment_no || "",
        }}
        pendingAmount={0}
        onSubmitted={() => {
          toast?.("Payment submitted for verification", "success");
          setPayOpen(false);
        }}
      />
    </div>
  );
}
