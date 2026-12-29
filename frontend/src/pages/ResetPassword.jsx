import { useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton } from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";

const RULES = [
  { key: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "lower", label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { key: "upper", label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "number", label: "One number", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "One special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

// A verification code is now required for every reset — first login,
// admin unlock, or forgot-password — not just the forgot-password path.
// The code is always emailed by the backend the moment this screen becomes
// necessary (see authController: login/verifyOtpLogin send it as soon as
// they detect forcePasswordReset), so it's always waiting by the time
// someone lands here.
export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = location.state?.userId;

  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  const passedRules = RULES.filter((r) => r.test(newPassword));
  const strength = passedRules.length;

  if (!userId) {
    return (
      <AuthLayout
        title="Invalid Access"
        subtitle="This page can only be reached from the login flow"
        showBackLink
        backHref="/login"
        backLabel="Back to login"
        backgroundImage="/college-bg.jpg"
      >
        <AuthCard>
          <AuthAlert type="warning" className="mb-4">
            This page can only be reached from the login flow.
          </AuthAlert>
          <AuthButton variant="ghost" size="sm" onClick={() => navigate("/login")}>
            Back to login
          </AuthButton>
        </AuthCard>
      </AuthLayout>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submittingRef.current) return;
    setError("");

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit code sent to your email.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (strength < RULES.length) {
      setError("Password does not meet all requirements below.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      await api.post("/auth/reset-password", {
        userId,
        newPassword,
        otp: otp.trim(),
      });
      setSuccess(true);
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      const msg = getErrorMessage(err, "Could not reset password. Try again.");
      if (msg) setError(msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Set New Password"
      subtitle="We've emailed you a verification code. Enter it below along with your new password."
      showBackLink
      backHref="/login"
      backLabel="Cancel"
      backgroundImage="/college-bg.jpg"
    >
      <AuthCard>
        {success ? (
          <div className="text-center py-4">
            <AuthAlert type="success">
              Password updated. Redirecting to login...
            </AuthAlert>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <AuthInput
              label="Verification Code"
              type="text"
              inputMode="numeric"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              required
              autoFocus
              placeholder="000000"
              error={error}
            />

            <PasswordInput
              label="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              maxLength={200}
              required
              autoComplete="new-password"
              error={error}
            />

            <PasswordInput
              label="Confirm New Password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              maxLength={200}
              required
              autoComplete="new-password"
              error={confirm && newPassword !== confirm ? "Passwords do not match" : undefined}
            />

            <ul className="text-xs space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
              {RULES.map((r) => (
                <li key={r.key} className="flex items-center gap-2" style={{ color: r.test(newPassword) ? 'var(--success-text)' : 'var(--text-muted)' }}>
                  <span style={{ fontSize: '12px' }}>{r.test(newPassword) ? '✓' : '○'}</span>
                  {r.label}
                </li>
              ))}
            </ul>

            {error && (
              <AuthAlert type="danger" className="mb-2">{error}</AuthAlert>
            )}

            <AuthButton
              type="submit"
              disabled={loading}
              loading={loading}
            >
              {loading ? "Updating..." : "Update password"}
            </AuthButton>
            <AuthButton
              variant="ghost"
              size="md"
              onClick={() => navigate("/login")}
            >
              Cancel
            </AuthButton>
          </form>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
