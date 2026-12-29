import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton } from "../components/AuthLayout";

export const PENDING_QR_STORAGE_KEY = "asm_pending_qr_token";

function extractTokenOrCode(rawInput) {
  const txt = String(rawInput || "").trim();
  if (!txt) return {};
  if (/^https?:\/\//i.test(txt)) {
    try {
      const u = new URL(txt);
      const t = u.searchParams.get("t") || u.searchParams.get("token");
      if (t) return { token: t };
    } catch {}
  }
  const digits = txt.replace(/\D/g, "");
  if (digits.length === 6 && /^[\d\s-]+$/.test(txt)) {
    return { code: digits };
  }
  if (txt.length >= 16) return { token: txt };
  return {};
}

export default function QrApprove() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [inputValue, setInputValue] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [inactivityMinutes, setInactivityMinutes] = useState(15);
  const [activeQuery, setActiveQuery] = useState(null); // { token } | { code }
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doneMsg, setDoneMsg] = useState("");

  const urlToken = params.get("t") || params.get("token") || "";
  const urlCode = params.get("code") || "";

  // Remember scanned token if user needs to sign in first on this device
  useEffect(() => {
    if (urlToken) {
      try { sessionStorage.setItem(PENDING_QR_STORAGE_KEY, urlToken); } catch {}
    }
  }, [urlToken]);

  const fetchPreview = useCallback(async (queryObj) => {
    if (!queryObj || (!queryObj.token && !queryObj.code)) return;
    setBusy(true);
    setError("");
    setDoneMsg("");
    setPreview(null);
    try {
      const { data } = await api.get("/auth/qr/lookup", { params: queryObj });
      setPreview(data);
      setActiveQuery(queryObj);
    } catch (err) {
      setError(getErrorMessage(err, "No active QR login request found."));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    let storedToken = "";
    try { storedToken = sessionStorage.getItem(PENDING_QR_STORAGE_KEY) || ""; } catch {}
    const token = urlToken || storedToken;
    if (token) {
      fetchPreview({ token });
    } else if (urlCode) {
      setInputValue(urlCode);
      fetchPreview({ code: urlCode.replace(/\D/g, "") });
    }
  }, [authLoading, user, urlToken, urlCode, fetchPreview]);

  function clearPendingStorage() {
    try { sessionStorage.removeItem(PENDING_QR_STORAGE_KEY); } catch {}
  }

  async function handleLookupSubmit(e) {
    e.preventDefault();
    const q = extractTokenOrCode(inputValue);
    if (!q.token && !q.code) {
      setError("Enter a valid 6-digit Pair Code or paste the QR approval link.");
      return;
    }
    await fetchPreview(q);
  }

  async function handleApprove() {
    if (!activeQuery) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/qr/approve", { ...activeQuery, durationMinutes: Number(durationMinutes), inactivityMinutes: Number(inactivityMinutes) });
      clearPendingStorage();
      setDoneMsg(data?.message || "Login approved! Check your other screen.");
      setPreview((p) => (p ? { ...p, status: "approved" } : null));
    } catch (err) {
      setError(getErrorMessage(err, "Could not approve QR login."));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!activeQuery) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/qr/reject", activeQuery);
      clearPendingStorage();
      setDoneMsg(data?.message || "QR login request rejected.");
      setPreview((p) => (p ? { ...p, status: "cancelled" } : null));
    } catch (err) {
      setError(getErrorMessage(err, "Could not reject request."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Approve QR Login"
      subtitle="Link another browser or desktop session to your signed-in account"
      showBackLink={true}
    >
      <AuthCard>
        {authLoading ? (
          <div className="text-center text-sm py-6" style={{ color: "var(--text-secondary)" }}>
            Checking your session...
          </div>
        ) : !user ? (
          <div className="space-y-4 text-center">
            <AuthAlert type="info">
              Please sign in to your ERP account on this device first. Once signed in, you will be able to return here and approve the QR login.
            </AuthAlert>
            <Link to="/login" className="block no-underline">
              <AuthButton type="button">Sign In to Continue</AuthButton>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="text-xs px-3 py-2 rounded-xl text-center"
              style={{ background: "rgba(6, 86, 147, 0.10)", color: "var(--text-primary)" }}
            >
              Signed in as <strong>{user.fullName}</strong> ({user.role} • {user.loginId})
            </div>

            {error && <AuthAlert type="danger">{error}</AuthAlert>}
            {doneMsg && <AuthAlert type="info">{doneMsg}</AuthAlert>}

            {!preview && !doneMsg && (
              <form onSubmit={handleLookupSubmit} className="space-y-3">
                <div>
                  <label htmlFor="qrPairCode" className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                    6-Digit Pair Code or Scanned Link
                  </label>
                  <AuthInput
                    id="qrPairCode"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="e.g., 482-915 or paste QR link"
                    disabled={busy}
                  />
                </div>
                <AuthButton type="submit" loading={busy}>
                  Verify Code
                </AuthButton>
              </form>
            )}

            {preview && preview.status === "pending" && !doneMsg && (
              <div className="space-y-4">
                <div
                  className="rounded-2xl p-4 text-left space-y-1.5 text-sm"
                  style={{
                    background: "rgba(255, 255, 255, 0.60)",
                    border: "1px solid rgba(255, 255, 255, 0.85)",
                    color: "#1e293b",
                  }}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    New Sign-In Request
                  </div>
                  <div><strong>Pair Code:</strong> <span className="font-mono">{preview.displayCode}</span></div>
                  <div><strong>Device:</strong> {preview.requesterDevice}</div>
                  <div><strong>IP Address:</strong> <span className="font-mono text-xs">{preview.requesterIp}</span></div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                        Access Duration
                      </label>
                      <select
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value))}
                        className="glass-input w-full text-xs py-1.5"
                      >
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>1 hour</option>
                        <option value={120}>2 hours</option>
                        <option value={480}>8 hours</option>
                        <option value={1440}>24 hours</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                        Auto-Logout (Inactivity)
                      </label>
                      <select
                        value={inactivityMinutes}
                        onChange={(e) => setInactivityMinutes(Number(e.target.value))}
                        className="glass-input w-full text-xs py-1.5"
                      >
                        <option value={5}>5 minutes</option>
                        <option value={10}>10 minutes</option>
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>60 minutes</option>
                      </select>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 pt-1">
                    Only click Approve if you opened this login screen yourself.
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <AuthButton type="button" loading={busy} onClick={handleApprove}>
                    Approve Login
                  </AuthButton>
                  <AuthButton type="button" variant="secondary" disabled={busy} onClick={handleReject}>
                    Reject
                  </AuthButton>
                </div>
              </div>
            )}

            {preview && preview.status !== "pending" && !doneMsg && (
              <div className="space-y-3 text-center">
                <AuthAlert type="info">
                  This QR request is already <strong>{preview.status}</strong>.
                </AuthAlert>
                <AuthButton type="button" variant="secondary" onClick={() => { setPreview(null); clearPendingStorage(); }}>
                  Enter Another Code
                </AuthButton>
              </div>
            )}

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="text-xs font-semibold bg-transparent border-0 cursor-pointer underline"
                style={{ color: "var(--text-secondary)" }}
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
