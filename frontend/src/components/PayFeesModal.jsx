import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import api from "../api/client";

export default function PayFeesModal({ isOpen, onClose, student, pendingAmount, onSubmitted }) {
  const [tab, setTab] = useState("upi");
  const [config, setConfig] = useState({
    upi: { enabled: true, vpa: "114721520018849@cnrb", payeeName: "ASM Polytechnic Mathura" },
    razorpay: { enabled: false, keyId: null },
  });
  const [amount, setAmount] = useState(String(pendingAmount || ""));
  const [utr, setUtr] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!isOpen) return;
    setAmount(String(pendingAmount || ""));
    setFeedback({ type: "", text: "" });
    api.get("/parent/fees/payments/config")
      .then((res) => setConfig(res.data))
      .catch(() => {});
  }, [isOpen, pendingAmount]);

  if (!isOpen) return null;

  const numericAmount = Number(amount) || 0;
  const upiLink = `upi://pay?pa=${encodeURIComponent(config.upi.vpa)}&pn=${encodeURIComponent(
    config.upi.payeeName
  )}&am=${numericAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
    `Fee ${student?.enrollment_no || student?.id || ""}`
  )}`;

  const handleUpiSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (numericAmount <= 0) return setFeedback({ type: "error", text: "Enter a valid amount." });
    if (utr.trim().length < 6) return setFeedback({ type: "error", text: "Enter a valid UTR / Transaction ID." });

    setSubmitting(true);
    try {
      const { data } = await api.post("/parent/fees/payments/upi-submit", {
        studentId: student.id,
        amount: numericAmount,
        utrNumber: utr.trim(),
        remarks: remarks.trim() || undefined,
      });
      setFeedback({ type: "success", text: data.message || "Payment submitted for verification." });
      setUtr("");
      setRemarks("");
      onSubmitted?.(data);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Could not submit payment. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl shadow-2xl p-5 text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold">Pay Fees</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {student?.name} {student?.enrollment_no ? `• ${student.enrollment_no}` : ""}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10">
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 p-1 mb-4">
          <button
            type="button"
            onClick={() => setTab("upi")}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              tab === "upi" ? "bg-white dark:bg-slate-700 shadow" : "opacity-70"
            }`}
          >
            UPI / QR (₹0 Fee)
          </button>
          <button
            type="button"
            onClick={() => setTab("razorpay")}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              tab === "razorpay" ? "bg-white dark:bg-slate-700 shadow" : "opacity-70"
            }`}
          >
            Razorpay
          </button>
        </div>

        {tab === "upi" ? (
          <form onSubmit={handleUpiSubmit} className="space-y-3">
            <div>
              {children?.length > 1 && (
  <div className="mb-3">
    <label className="block text-xs font-medium text-slate-300 mb-1">Select Student</label>
    <select
      value={selectedChildId || student?.id || children[0]?.id || ""}
      onChange={(e) => setSelectedChildId(e.target.value)}
      className="w-full rounded-lg bg-slate-900/80 border border-slate-700 px-3 py-2 text-sm text-white"
    >
      {children.map((c) => (
        <option key={c.id} value={c.id}>
          {c.User?.fullName || c.enrollmentNo} ({c.enrollmentNo})
        </option>
      ))}
    </select>
  </div>
)}
<label className="block text-xs font-medium mb-1">Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 text-center space-y-2">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <div className="flex flex-col items-center mb-3">
  <img
    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
      `upi://pay?pa=114721520018849@cnrb&pn=A S M POLYTECHNIC MATHURA&cu=INR${amount ? `&am=${amount}` : ""}`
    )}`}
    alt="UPI QR Code"
    className="w-40 h-40 rounded-xl bg-white p-2 shadow-md"
  />
  <span className="text-[11px] text-slate-400 mt-1">Scan with GPay, PhonePe, Paytm, or BHIM</span>
</div>
UPI ID: <span className="font-mono font-semibold">{config.upi.vpa}</span>
              </p>
              <a
                href={numericAmount > 0 ? upiLink : "#"}
                className="inline-block w-full rounded-xl bg-orange-500 hover:bg-orange-600 text-white py-2 text-sm font-semibold transition"
              >
                Open GPay / PhonePe / Paytm
              </a>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                After paying, paste the 12-digit UTR / Transaction ID below.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">UTR / Transaction ID</label>
              <input
                type="text"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 435612345678"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Remarks (optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Semester 3 tuition fee"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 px-3 py-2 text-sm"
              />
            </div>

            {feedback.text && (
              <div
                className={`rounded-xl px-3 py-2 text-xs ${
                  feedback.type === "success"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-red-500/15 text-red-700 dark:text-red-300"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Payment for Verification"}
            </button>
          </form>
        ) : (
          <div className="space-y-3 py-4 text-center">
            {config.razorpay.enabled ? (
              <p className="text-sm">Razorpay is enabled. Wire the checkout button here.</p>
            ) : (
              <>
                <p className="text-sm font-medium">Razorpay Gateway Coming Soon</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add <code className="font-mono">RAZORPAY_KEY_ID</code> and{" "}
                  <code className="font-mono">RAZORPAY_KEY_SECRET</code> to your backend{" "}
                  <code className="font-mono">.env</code> to enable instant checkout.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("upi")}
                  className="rounded-xl bg-orange-500 text-white px-4 py-2 text-sm font-semibold"
                >
                  Use UPI / QR Instead
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  , document.body);
}