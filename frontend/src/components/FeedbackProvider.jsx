import { createContext, useContext, useState, useCallback, useRef } from "react";

const FeedbackContext = createContext(null);

const TOAST_STYLES = {
  success: { bg: "rgba(22, 163, 74, 0.95)", fg: "#ffffff" },
  error: { bg: "rgba(220, 38, 38, 0.95)", fg: "#ffffff" },
  warning: { bg: "rgba(217, 119, 6, 0.95)", fg: "#ffffff" },
  info: { bg: "rgba(37, 99, 235, 0.95)", fg: "#ffffff" },
};

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const resolverRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message, type = "info", durationMs = 3500) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-4), { id, message: String(message || ""), type }]);
    if (durationMs > 0) {
      setTimeout(() => dismissToast(id), durationMs);
    }
  }, [dismissToast]);

  const confirmDialog = useCallback((options) => {
    const normalized = typeof options === "string"
      ? { title: "Please Confirm", message: options, confirmText: "Confirm", cancelText: "Cancel", danger: false }
      : {
          title: options?.title || "Please Confirm",
          message: options?.message || "Are you sure?",
          confirmText: options?.confirmText || "Confirm",
          cancelText: options?.cancelText || "Cancel",
          danger: Boolean(options?.danger),
        };
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setConfirmState(normalized);
    });
  }, []);

  function handleConfirmResolve(answer) {
    const fn = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    fn?.(answer);
  }

  return (
    <FeedbackContext.Provider value={{ toast, confirmDialog }}>
      {children}

      {/* Non-blocking Toast Stack */}
      <div
        aria-live="polite"
        style={{
          position: "fixed",
          right: "16px",
          bottom: "16px",
          zIndex: 9999,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          maxWidth: "360px",
        }}
      >
        {toasts.map((t) => {
          const st = TOAST_STYLES[t.type] || TOAST_STYLES.info;
          return (
            <div
              key={t.id}
              role="status"
              style={{
                background: st.bg,
                color: st.fg,
                padding: "10px 14px",
                borderRadius: "10px",
                fontSize: "13px",
                fontWeight: 500,
                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", fontWeight: 700 }}
                aria-label="Dismiss notification"
              >
                x
              </button>
            </div>
          );
        })}
      </div>

      {/* In-App Confirmation Modal */}
      {confirmState && (
        <div className="erp-modal-backdrop" onClick={() => handleConfirmResolve(false)} role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: "420px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <div className="erp-modal-header">
              <h3 className="erp-modal-title">{confirmState.title}</h3>
              <button type="button" onClick={() => handleConfirmResolve(false)} className="erp-modal-close">x</button>
            </div>
            <div className="erp-modal-body">
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{confirmState.message}</p>
            </div>
            <div className="erp-modal-footer">
              <button type="button" onClick={() => handleConfirmResolve(false)} className="erp-btn erp-btn-secondary erp-btn-sm">
                {confirmState.cancelText}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmResolve(true)}
                className="erp-btn erp-btn-sm"
                style={{
                  background: confirmState.danger ? "#dc2626" : "var(--brand-primary, #2563eb)",
                  color: "#ffffff",
                }}
              >
                {confirmState.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    return {
      toast: (msg) => console.log("[toast]", msg),
      confirmDialog: (opts) => Promise.resolve(window.confirm(typeof opts === "string" ? opts : opts?.message || "Confirm?")),
    };
  }
  return ctx;
}
