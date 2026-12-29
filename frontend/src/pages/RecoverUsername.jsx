import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton, AuthTabs, AuthStepper } from "../components/AuthLayout";

const RESEND_COOLDOWN_SECONDS = 30;

export default function RecoverUsername() {
  const [channel, setChannel] = useState("email");
  const [identifier, setIdentifier] = useState("");
  const [stage, setStage] = useState("request"); // "request" | "result"
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" && !navigator.onLine);
  const [cooldown, setCooldown] = useState(0);

  const { requestUsernameRecovery } = useAuth();
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const abortRef = useRef(null);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleRequest(e) {
    e.preventDefault();
    if (submittingRef.current || cooldown > 0) return;

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError(channel === "mobile" ? "Enter your mobile number." : "Enter your email.");
      return;
    }

    submittingRef.current = true;
    setError("");
    setLoading(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await requestUsernameRecovery(trimmed, channel, { signal: controller.signal });
      setAccounts(data.accounts);
      setStage("result");
    } catch (err) {
      const msg = getErrorMessage(err, "No accounts found with that identity.");
      if (msg) setError(msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  const channelTabs = [
    { value: "email", label: "Email" },
    { value: "mobile", label: "WhatsApp" },
  ];

  const identifierPlaceholder = channel === "mobile" ? "Registered mobile number" : "Registered email address";
  const identifierType = channel === "mobile" ? "tel" : "email";

  const handleReset = () => {
    setStage("request");
    setIdentifier("");
    setError("");
    setAccounts([]);
  };

  const steps = ["Request", "Results"];
  const currentStep = stage === "request" ? 1 : 2;

  return (
    <AuthLayout
      title="Recover Username"
      subtitle="Find your login ID using your registered email or mobile"
      showBackLink
      backHref="/login"
      backLabel="Back to login"
      backgroundImage="/college-bg.jpg"
    >
      <AuthCard>
        {offline && (
          <AuthAlert type="warning" className="mb-6">
            You're offline. Reconnect to continue.
          </AuthAlert>
        )}

        <AuthStepper steps={steps} currentStep={currentStep} />

        {stage === "request" ? (
          <form onSubmit={handleRequest} className="space-y-6" noValidate>
            <AuthTabs tabs={channelTabs} activeTab={channel} onChange={(val) => { setChannel(val); setError(""); }} className="mb-2" />

            <AuthInput
              label="Your Identity"
              type={identifierType}
              placeholder={identifierPlaceholder}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              maxLength={100}
              autoFocus
              required
              error={error}
            />

            {error && (
              <AuthAlert type="danger" className="mb-2">{error}</AuthAlert>
            )}

            <AuthButton
              type="submit"
              disabled={loading || offline}
              loading={loading}
            >
              {loading ? "Searching..." : "Find my accounts"}
            </AuthButton>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Accounts Found</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Click an account below to log in with that ID.</p>
            </div>
            <div className="space-y-3 max-h-60 overflow-y-auto erp-scrollbar-thin">
              {accounts.map((acc) => (
                <div
                  key={acc.loginId}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/login?loginId=${encodeURIComponent(acc.loginId)}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate(`/login?loginId=${encodeURIComponent(acc.loginId)}`);
                    }
                  }}
                  className="erp-card-outlined p-4 cursor-pointer"
                  style={{
                    transition: 'all 0.2s ease',
                    background: 'var(--glass-surface-bg)',
                    borderColor: 'var(--glass-surface-border)',
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = 'var(--info-bg)';
                    e.target.style.borderColor = 'var(--info-border)';
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = 'var(--glass-surface-bg)';
                    e.target.style.borderColor = 'var(--glass-surface-border)';
                  }}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className="erp-avatar-sm font-bold text-xs flex items-center justify-center" style={{ background: 'var(--glass-surface-bg)', borderColor: 'var(--glass-surface-border)', color: 'var(--text-muted)' }}>
                        {acc.fullName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{acc.fullName}</p>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Role: {acc.role?.charAt(0).toUpperCase() + acc.role?.slice(1)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Login ID</p>
                      <p className="font-mono text-sm font-bold" style={{ color: 'var(--brand-primary)' }}>{acc.loginId}</p>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--brand-primary)' }}>Log in →</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center pt-2">
              <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>Keep your login ID safe for future logins.</p>
              <AuthButton variant="ghost" size="xs" onClick={handleReset}>
                Search with different email/mobile
              </AuthButton>
            </div>
          </div>
        )}
      </AuthCard>

      <div className="text-center mt-6 space-y-2">
        <Link to="/forgot-password" className="text-sm font-medium block" style={{ color: 'var(--brand-primary)' }}>
          Forgot password instead?
        </Link>
      </div>
    </AuthLayout>
  );
}
