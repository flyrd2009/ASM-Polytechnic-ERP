import { useState, useEffect, useRef, useCallback } from "react";
import api, { setAccessToken } from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { AuthAlert, AuthButton } from "./AuthLayout";

export default function QrLoginPanel({ onBack }) {
  const [qr, setQr] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | pending | approved | expired | cancelled | error
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState(false);

  const tokenRef = useRef("");
  const pollTimerRef = useRef(null);
  const tickTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const initCalledRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (tickTimerRef.current) {
      clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

  const cancelPrevious = useCallback((oldToken) => {
    if (!oldToken) return;
    api.post("/auth/qr/cancel", { token: oldToken }).catch(() => {});
  }, []);

  const startQrSession = useCallback(async () => {
    clearTimers();
    const prevToken = tokenRef.current;
    tokenRef.current = "";
    if (prevToken) cancelPrevious(prevToken);

    setStatus("loading");
    setError("");
    setCopied(false);

    try {
      const { data } = await api.post("/auth/qr/init", {
        origin: window.location.origin,
      });
      if (!mountedRef.current) {
        cancelPrevious(data?.token);
        return;
      }
      tokenRef.current = data.token;
      setQr(data);
      setStatus("pending");

      const expMs = new Date(data.expiresAt).getTime();
      const updateTick = () => {
        const left = Math.max(0, Math.ceil((expMs - Date.now()) / 1000));
        setSecondsLeft(left);
        if (left <= 0) {
          clearTimers();
          setStatus((cur) => (cur === "approved" ? cur : "expired"));
        }
      };
      updateTick();
      tickTimerRef.current = setInterval(updateTick, 1000);

      pollTimerRef.current = setInterval(async () => {
        const activeToken = tokenRef.current;
        if (!activeToken) return;
        try {
          const resp = await api.post("/auth/qr/claim", { token: activeToken });
          const d = resp.data || {};
          if (!mountedRef.current) return;

          if (d.accessToken && d.user) {
            clearTimers();
            tokenRef.current = "";
            setStatus("approved");
            setAccessToken(d.accessToken);
            try {
              sessionStorage.setItem("erp_active_session", "1");
              if (d.inactivityMinutes) {
                sessionStorage.setItem("delegated_inactivity_mins", String(d.inactivityMinutes));
              }
              if (d.expiresAt) {
                sessionStorage.setItem("delegated_expires_at", d.expiresAt);
              }
            } catch {}
            // Full reload ensures AuthContext hydrates cleanly from the fresh httpOnly refresh cookie
            setTimeout(() => {
              window.location.replace("/dashboard");
            }, 350);
            return;
          }

          if (d.status === "expired") {
            clearTimers();
            setStatus("expired");
          } else if (d.status === "cancelled") {
            clearTimers();
            setStatus("cancelled");
          }
        } catch (pollErr) {
          const code = pollErr?.response?.status;
          if (code === 404 || code === 409 || code === 403) {
            clearTimers();
            setStatus("error");
            setError(getErrorMessage(pollErr, "QR session is no longer valid. Please refresh."));
          }
        }
      }, 2000);
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus("error");
      setError(getErrorMessage(err, "Could not generate QR code. Make sure the backend server is running."));
    }
  }, [cancelPrevious, clearTimers]);

  useEffect(() => {
    mountedRef.current = true;
    if (!initCalledRef.current) {
      initCalledRef.current = true;
      startQrSession();
    }
    return () => {
      mountedRef.current = false;
      clearTimers();
      if (tokenRef.current) {
        cancelPrevious(tokenRef.current);
        tokenRef.current = "";
      }
    };
  }, [cancelPrevious, clearTimers, startQrSession]);

  async function handleCopyLink() {
    if (!qr?.approveUrl) return;
    try {
      await navigator.clipboard.writeText(qr.approveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed — please select and copy the link manually.");
    }
  }

  return (
    <div className="space-y-3 text-center">
      {error && <AuthAlert type="danger">{error}</AuthAlert>}

      <div className="flex flex-col items-center justify-center">
        <div
          className="relative flex items-center justify-center rounded-2xl p-2.5"
          style={{
            width: "196px",
            height: "196px",
            background: "rgba(255, 255, 255, 0.94)",
            border: "1px solid rgba(255, 255, 255, 0.95)",
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.12)",
          }}
        >
          {status === "loading" && (
            <div className="text-xs font-medium text-slate-600">Generating QR...</div>
          )}

          {status === "pending" && qr?.qrDataUrl && (
            <img
              src={qr.qrDataUrl}
              alt="Scan to approve ERP login"
              className="w-full h-full object-contain rounded-lg select-none"
              draggable={false}
            />
          )}

          {status === "pending" && !qr?.qrDataUrl && (
            <div className="px-2 text-xs text-slate-700">
              Use the 6-digit pair code below to approve login from a signed-in device.
            </div>
          )}

          {status === "approved" && (
            <div className="space-y-1 text-emerald-700">
              <div className="text-2xl font-bold">✓</div>
              <div className="text-xs font-semibold">Approved! Signing in...</div>
            </div>
          )}

          {(status === "expired" || status === "cancelled" || status === "error") && (
            <div className="space-y-2 px-2">
              <div className="text-xs font-semibold text-slate-700">
                {status === "expired"
                  ? "QR Code Expired"
                  : status === "cancelled"
                  ? "Login Request Rejected"
                  : "QR Unavailable"}
              </div>
              <button
                type="button"
                onClick={startQrSession}
                className="px-4 py-2 rounded-full text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                style={{ background: "linear-gradient(90deg, #ff9966, #ff6e3a)", border: "none" }}
              >
                Generate New QR
              </button>
            </div>
          )}
        </div>

        {status === "pending" && qr && (
          <div className="mt-2.5 space-y-1">
            <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Pair Code:{" "}
              <span
                className="font-mono font-bold tracking-widest px-2 py-0.5 rounded-lg"
                style={{
                  background: "rgba(255, 255, 255, 0.72)",
                  color: "#000000",
                  border: "1px solid rgba(6, 86, 147, 0.18)",
                }}
              >
                {qr.displayCode}
              </span>
              <span className="ml-2 text-[11px] font-mono" style={{ color: "var(--text-muted)" }}>
                {secondsLeft}s
              </span>
            </div>
            <p className="text-[11px] max-w-sm mx-auto" style={{ color: "var(--text-secondary)" }}>
              Scan from a signed-in phone/browser, or enter the Pair Code in Account menu → <strong>Link Device (QR)</strong>.
            </p>
            {qr.isLocalhost && (
              <p className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                Testing on this PC? Use Open Approval Page ↗ below.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={startQrSession}
          disabled={status === "loading" || status === "approved"}
          className="px-4 py-2 rounded-full text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
          style={{
            background: "rgba(59, 130, 246, 0.12)",
            color: "#1d4ed8",
            border: "1px solid rgba(59, 130, 246, 0.35)",
          }}
        >
          Refresh QR
        </button>

        {qr?.approveUrl && status === "pending" && (
          <>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                background: "rgba(16, 185, 129, 0.12)",
                color: "#047857",
                border: "1px solid rgba(16, 185, 129, 0.35)",
              }}
            >
              {copied ? "Copied!" : "Copy Link"}
            </button>
            <a
              href={qr.approveUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-full text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 hover:from-orange-600 hover:to-orange-500 shadow-sm transition no-underline cursor-pointer"
              style={{
                background: "linear-gradient(90deg, #f97316, #fb923c)",
                color: "#ffffff",
                border: "1px solid transparent",
                boxShadow: "0 2px 8px rgba(249, 115, 22, 0.28)",
              }}
            >
              Open Approval Page ↗
            </a>
          </>
        )}
      </div>

      <AuthButton type="button" variant="secondary" onClick={onBack}>
        Back to Password
      </AuthButton>
    </div>
  );
}
