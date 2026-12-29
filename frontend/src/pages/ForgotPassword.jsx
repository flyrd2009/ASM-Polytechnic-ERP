import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import api from "../api/client";
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton, AuthStepper } from "../components/AuthLayout";

const RESEND_COOLDOWN_SECONDS = 30;

export default function ForgotPassword() {
  const channel = "both";
  const [identifier, setIdentifier] = useState("");
  const [stage, setStage] = useState("request"); // "request" | "sent"
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" && !navigator.onLine);
  const [cooldown, setCooldown] = useState(0);
  const [sentChannel, setSentChannel] = useState(null);

  const navigate = useNavigate();

  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const navigateTimerRef = useRef(null);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      abortRef.current?.abort();
      clearTimeout(navigateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submittingRef.current || cooldown > 0) return;

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Enter your registered email, WhatsApp mobile number, enrollment number, or employee ID.");
      return;
    }

    submittingRef.current = true;
    setError("");
    setLoading(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data } = await api.post("/auth/forgot-password", { identifier: trimmed, channel }, { signal: controller.signal });
      setStage("sent");
      setSentChannel(channel);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      if (data.userId) {
        navigateTimerRef.current = setTimeout(
          () => navigate("/reset-password", { state: { userId: data.userId, requiresOtp: true } }),
          1500
        );
      }
    } catch (err) {
      const msg = getErrorMessage(err, "Something went wrong. Please try again.");
      if (msg) setError(msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  const handleResend = () => {
    handleSubmit({ preventDefault: () => {} });
  };

  const handleBack = () => {
    setStage("request");
    setIdentifier("");
    setError("");
    setSentChannel(null);
  };

  const identifierPlaceholder = "Email, WhatsApp mobile number, enrollment no., or employee ID";
  const identifierType = "text";
  const identifierAutoComplete = "username";

  const steps = ["Request", "Verify"];
  const currentStep = stage === "request" ? 1 : 2;

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter your details to receive a reset code"
      showBackLink
      backHref="/login"
      backLabel="Back to login"
      backgroundImage="/college-bg.jpg"
    >
      <AuthCard>
        {offline && (
          <AuthAlert type="warning" className="mb-6">
            You're offline. Reconnect before requesting a code.
          </AuthAlert>
        )}

        <AuthStepper steps={steps} currentStep={currentStep} />

        {stage === "request" ? (
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            <p className="text-xs mb-2" style={{ color: "var(--text-muted)" }}>
              Enter either your email or mobile number — we send the reset code to both registered channels.
            </p>

            <AuthInput
              label="Identification"
              type={identifierType}
              placeholder={identifierPlaceholder}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              maxLength={100}
              autoComplete={identifierAutoComplete}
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
              {loading ? "Sending..." : "Send reset code"}
            </AuthButton>
          </form>
        ) : (
          <div className="space-y-4 text-center">
            <AuthAlert type="success" className="mb-4">
              If that account exists, a reset code has been sent to both your registered email and WhatsApp number. Check your email inbox (and spam folder) and WhatsApp.
            </AuthAlert>
            <AuthButton
              variant="ghost"
              size="sm"
              onClick={handleResend}
              disabled={cooldown > 0 || loading || offline}
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
            </AuthButton>
            <AuthButton variant="ghost" size="sm" onClick={handleBack} className="mt-2">
              Use a different email/mobile
            </AuthButton>
          </div>
        )}
      </AuthCard>

      <div className="text-center mt-6 space-y-2">
        <Link to="/recover-username" className="text-sm font-medium block" style={{ color: 'var(--brand-primary)' }}>
          Forgot username / Login ID instead?
        </Link>
      </div>
    </AuthLayout>
  );
}
