import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

export default function SessionTimeoutModal() {
  const { showTimeoutWarning, stayLoggedIn, logout } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState(60);

  useEffect(() => {
    if (!showTimeoutWarning) {
      setSecondsLeft(60);
      return;
    }
    const interval = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [showTimeoutWarning]);

  if (!showTimeoutWarning) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: 'var(--modal-backdrop)', backdropFilter: 'blur(4px)' }}>
      <div className="glass-card-elevated p-6 max-w-sm w-full mx-4 animate-scale-in">
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>Are you still there?</h2>
        <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
          You'll be logged out in <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{secondsLeft}s</span> due to inactivity.
        </p>
        <div className="flex gap-3 mt-5">
          <button
            onClick={stayLoggedIn}
            className="flex-1 erp-btn erp-btn-primary"
          >
            Stay logged in
          </button>
          <button
            onClick={logout}
            className="flex-1 erp-btn erp-btn-secondary"
          >
            Log out now
          </button>
        </div>
      </div>
    </div>
  );
}