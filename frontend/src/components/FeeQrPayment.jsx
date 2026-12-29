import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { FEE_UPI_CONFIG } from "../config/feeUpiConfig";

function buildUpiDeepLink(fee) {
  const base = FEE_UPI_CONFIG.upiUri;
  if (!fee || FEE_UPI_CONFIG.hasSignature) return base;

  const amt = Number(fee.amount || fee.amountPaid || 0);
  if (!(amt > 0)) return base;

  const qIdx = base.indexOf("?");
  if (qIdx < 0) return base;
  const params = new URLSearchParams(base.slice(qIdx + 1));
  params.set("am", amt.toFixed(2));
  const noteParts = ["ASM Fee"];
  if (fee.feeType) noteParts.push(String(fee.feeType));
  if (fee.receiptNo || fee.transactionId) noteParts.push(String(fee.receiptNo || fee.transactionId));
  params.set("tn", noteParts.join(" - ").slice(0, 60));
  return base.slice(0, qIdx + 1) + params.toString();
}

function FeeQrModal({ fee = null, onClose }) {
  const [copiedField, setCopiedField] = useState("");
  const amt = fee ? Number(fee.amount || fee.amountPaid || 0) : 0;
  const refCode = fee ? (fee.transactionId || fee.receiptNo || fee.id?.slice(0, 8) || "") : "";
  const upiLink = buildUpiDeepLink(fee);

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedField(label);
      setTimeout(() => setCopiedField(""), 1800);
    } catch {
      // Fallback for older/non-HTTPS clipboard contexts
      const ta = document.createElement("textarea");
      ta.value = String(text);
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopiedField(label);
      setTimeout(() => setCopiedField(""), 1800);
    }
  }

  return (
    <div
      className="erp-modal-backdrop no-print"
      style={{ zIndex: 9999 }}
      role="dialog"
      aria-modal="true"
      aria-label="Pay fee with QR code"
      onClick={onClose}
    >
      <div
        className="erp-modal"
        style={{ maxWidth: "460px", width: "100%" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Pay with QR Code</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {FEE_UPI_CONFIG.bankName} &bull; BHIM UPI / Digital Rupee
            </p>
          </div>
          <button type="button" onClick={onClose} className="erp-modal-close" aria-label="Close">
            x
          </button>
        </div>

        <div className="erp-modal-body space-y-4 text-center">
          <div
            className="inline-flex flex-col items-center p-4 rounded-2xl shadow-sm"
            style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}
          >
            <div className="text-xs font-bold tracking-wide uppercase mb-2" style={{ color: "#0f172a" }}>
              {FEE_UPI_CONFIG.payeeName}
            </div>
            <img
              src={FEE_UPI_CONFIG.qrImagePath}
              alt="ASM Polytechnic Mathura Fee UPI QR Code"
              className="w-56 h-56 sm:w-64 sm:h-64 object-contain"
            />
            <div className="text-[11px] font-medium mt-2" style={{ color: "#475569" }}>
              Scan &amp; Pay via PhonePe, Google Pay, Paytm, BHIM, Cred, or Canara ai1
            </div>
          </div>

          <div
            className="rounded-xl p-3 text-left text-xs space-y-2"
            style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div style={{ color: "var(--text-muted)" }}>UPI ID</div>
                <div className="font-mono font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {FEE_UPI_CONFIG.upiId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(FEE_UPI_CONFIG.upiId, "upi")}
                className="erp-btn erp-btn-secondary erp-btn-sm shrink-0"
              >
                {copiedField === "upi" ? "Copied!" : "Copy UPI ID"}
              </button>
            </div>

            {fee && (
              <div className="pt-2 flex items-center justify-between gap-2" style={{ borderTop: "1px solid var(--glass-border)" }}>
                <div>
                  <div style={{ color: "var(--text-muted)" }}>
                    {fee.feeType || "Fee Payment"}{refCode ? ` • Ref ${refCode}` : ""}
                  </div>
                  <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    ₹{amt.toLocaleString("en-IN")}
                  </div>
                </div>
                {amt > 0 && (
                  <button
                    type="button"
                    onClick={() => copyText(amt.toFixed(2), "amount")}
                    className="erp-btn erp-btn-secondary erp-btn-sm shrink-0"
                  >
                    {copiedField === "amount" ? "Copied!" : "Copy Amount"}
                  </button>
                )}
              </div>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-left" style={{ color: "var(--text-secondary)" }}>
            Before confirming, verify the payee name shows <strong>{FEE_UPI_CONFIG.payeeName}</strong>.
            After payment, share the <strong>UTR / Transaction ID</strong> with the Accounts Office so your fee receipt can be updated to Paid.
          </p>
        </div>

        <div className="erp-modal-footer flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <a
              href={upiLink}
              className="erp-btn erp-btn-primary erp-btn-sm inline-flex items-center"
            >
              Open UPI App
            </a>
            <a
              href={FEE_UPI_CONFIG.qrImagePath}
              download="ASM-Polytechnic-Fee-UPI-QR.png"
              className="erp-btn erp-btn-secondary erp-btn-sm inline-flex items-center"
            >
              Download QR
            </a>
          </div>
          <button type="button" onClick={onClose} className="erp-btn erp-btn-secondary erp-btn-sm">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function PayWithQrCard() {
  const { user } = useAuth() || {};
  const [open, setOpen] = useState(false);

  if (String(user?.role || "").toLowerCase() !== "student") return null;

  return (
    <>
      <div
        className="erp-card p-4 mb-4 no-print flex flex-wrap items-center justify-between gap-4"
        style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-16 h-16 rounded-xl p-1.5 shrink-0 cursor-pointer"
            style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}
            onClick={() => setOpen(true)}
            title="Click to enlarge QR code"
          >
            <img
              src={FEE_UPI_CONFIG.qrImagePath}
              alt="Fee UPI QR thumbnail"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Pay with QR Code (UPI / Digital Rupee)
            </div>
            <div className="text-xs mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
              {FEE_UPI_CONFIG.payeeName} &bull; {FEE_UPI_CONFIG.bankName}
            </div>
            <div className="font-mono text-[11px] mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
              UPI ID: {FEE_UPI_CONFIG.upiId}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="erp-btn erp-btn-primary erp-btn-sm shrink-0"
        >
          Pay with QR Code
        </button>
      </div>

      {open && <FeeQrModal onClose={() => setOpen(false)} />}
    </>
  );
}

export function PayWithQrRowButton({ fee }) {
  const { user } = useAuth() || {};
  const [open, setOpen] = useState(false);

  if (String(user?.role || "").toLowerCase() !== "student") return null;
  if (String(fee?.status || "").toLowerCase() === "paid") return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="erp-btn erp-btn-primary erp-btn-sm"
      >
        Pay QR
      </button>
      {open && <FeeQrModal fee={fee} onClose={() => setOpen(false)} />}
    </>
  );
}