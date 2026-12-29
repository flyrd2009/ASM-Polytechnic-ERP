import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { AuthAlert, AuthButton, AuthInput, AuthStepper } from "./AuthLayout";

export default function OtpLoginPanel({ onBack }) {
  const navigate = useNavigate();
  const { requestOtpLogin, verifyOtpLogin, selectAccountLogin } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [stage, setStage] = useState("request"); // request | verify | select
  const [accounts, setAccounts] = useState([]);
  const [selectionToken, setSelectionToken] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const abortRef = useRef(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function redirectAfterLogin() {
    let pendingQr = "";
    try { pendingQr = sessionStorage.getItem("asm_pending_qr_token") || ""; } catch {}
    navigate(pendingQr ? "/qr-approve" : "/dashboard", { replace: true });
  }

  async function handleRequest(e) {
    if (e) e.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Enter your registered email address, WhatsApp mobile number, or ID.");
      return;
    }
    setError("");
    setInfo("");
    setLoading(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const data = await requestOtpLogin(trimmed, "both", { signal: controller.signal });
      setInfo(data?.message || "If that account exists, a 6-digit code was sent to both your registered email and WhatsApp number.");
      setStage("verify");
      setCooldown(30);
    } catch (err) {
      if (err?.name !== "CanceledError" && err?.name !== "AbortError") {
        setError(getErrorMessage(err, "Could not send verification code. Please try again."));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    const code = otp.trim();
    if (code.length < 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await verifyOtpLogin(identifier.trim(), code, "both");
      if (data?.forcePasswordReset) {
        navigate("/reset-password", { state: { userId: data.userId, requiresOtp: true } });
        return;
      }
      if (data?.accessToken && data?.user) {
        redirectAfterLogin();
        return;
      }
      if (Array.isArray(data?.accounts) && data.accounts.length > 0 && data?.selectionToken) {
        setAccounts(data.accounts);
        setSelectionToken(data.selectionToken);
        setStage("select");
      } else {
        setError("No active accounts found for this code.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Invalid or expired code."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectAccount(userId) {
    setError("");
    setLoading(true);
    try {
      const data = await selectAccountLogin(userId, selectionToken);
      if (data?.forcePasswordReset) {
        navigate("/reset-password", { state: { userId: data.userId, requiresOtp: true } });
        return;
      }
      redirectAfterLogin();
    } catch (err) {
      setError(getErrorMessage(err, "Could not sign in to selected account."));
    } finally {
      setLoading(false);
    }
  }

  const steps = stage === "select" ? ["Enter", "Verify", "Select"] : ["Enter", "Verify"];
  const currentStep = stage === "request" ? 1 : stage === "verify" ? 2 : 3;

  return (
    <div className="space-y-5">
      <AuthStepper steps={steps} currentStep={currentStep} />

      {error && <AuthAlert type="danger">{error}</AuthAlert>}
      {info && stage === "verify" && <AuthAlert type="info">{info}</AuthAlert>}

      {stage === "request" && (
        <form onSubmit={handleRequest} className="space-y-5" noValidate>
          <div>
            <label htmlFor="otp-identifier" className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Email ID or WhatsApp Mobile Number
            </label>
            <AuthInput
              id="otp-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter email, mobile number, or ID"
              required
              autoComplete="username"
              disabled={loading}
            />
            <p className="text-xs mt-1.5" style={{ color: "var(--text-muted)" }}>
              Enter either your email or mobile number — we send the same 6-digit code to both registered channels.
            </p>
          </div>

          <AuthButton type="submit" loading={loading}>
            Send Login Code
          </AuthButton>

          {onBack && (
            <div className="text-center">
              <AuthButton variant="ghost" size="xs" type="button" onClick={onBack}>
                Back to Password Sign In
              </AuthButton>
            </div>
          )}
        </form>
      )}

      {stage === "verify" && (
        <form onSubmit={handleVerify} className="space-y-5" noValidate>
          <div>
            <label htmlFor="otp-code" className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              6-Digit Verification Code
            </label>
            <AuthInput
              id="otp-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              required
              autoComplete="one-time-code"
              disabled={loading}
            />
          </div>

          <AuthButton type="submit" loading={loading}>
            Verify &amp; Sign In
          </AuthButton>

          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => { setStage("request"); setOtp(""); setError(""); setInfo(""); }}
              className="font-medium"
              style={{ color: "var(--text-secondary)" }}
              disabled={loading}
            >
              Change email / mobile
            </button>
            <button
              type="button"
              onClick={() => handleRequest()}
              className="font-medium"
              style={{ color: cooldown > 0 ? "var(--text-muted)" : "var(--brand-primary)" }}
              disabled={cooldown > 0 || loading}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </button>
          </div>
        </form>
      )}

      {stage === "select" && (
        <div className="space-y-3">
          <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
            Multiple accounts share this contact. Choose which account to open:
          </p>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => handleSelectAccount(acc.id)}
              disabled={loading}
              className="w-full text-left px-4 py-3 rounded-xl transition flex items-center justify-between gap-3"
              style={{
                background: "var(--glass-bg-strong)",
                border: "1px solid var(--glass-border)",
              }}
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                  {acc.fullName}
                </div>
                <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {acc.loginId} · {String(acc.role || "").toUpperCase()}{acc.subRole ? ` (${String(acc.subRole).toUpperCase()})` : ""}
                </div>
              </div>
              <span className="text-xs font-semibold shrink-0" style={{ color: "var(--brand-primary)" }}>
                Open &rarr;
              </span>
            </button>
          ))}
          <div className="text-center pt-1">
            <AuthButton
              variant="ghost"
              size="xs"
              type="button"
              onClick={() => { setStage("request"); setOtp(""); setAccounts([]); setSelectionToken(""); setError(""); setInfo(""); }}
            >
              Use a different email / mobile
            </AuthButton>
          </div>
        </div>
      )}
    </div>
  );
}
