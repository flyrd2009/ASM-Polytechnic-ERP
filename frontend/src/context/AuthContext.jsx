import { readTabSession, writeTabSession } from "../utils/tabSession";
import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import api, {
  setAccessToken,
  setSessionTimeoutMinutes,
  getSessionTimeoutMinutes,
  registerSessionExpiredHandler,
  clearCache,
} from "../api/client";

const AuthContext = createContext(null);

const ACTIVITY_EVENTS = ["mousemove", "keydown", "click", "scroll", "touchstart"];
const WARNING_BEFORE_MS = 60 * 1000; // show "still there?" modal 60s before timeout
const ACTIVITY_THROTTLE_MS = 1000;
const ACTIVE_SESSION_KEY = "erp_active_session";
const LAST_ACTIVITY_KEY = "erp_last_activity";
const LOGOUT_REASON_KEY = "erp_logout_reason";
const LOGOUT_BROADCAST_KEY = "erp_force_logout_at";
const AUTO_LOGOUT_ON_REFRESH = false; // Keep session alive on same-tab refresh

function getSafeTimeoutMs(overrideMins) {
  const raw = Number(overrideMins ?? getSessionTimeoutMinutes());
  const mins = Number.isFinite(raw) && raw > 0 ? raw : 20;
  return mins * 60 * 1000;
}

function readLastActivity() {
  try {
    const val = Number(sessionStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function writeLastActivity(ts) {
  try {
    sessionStorage.setItem(LAST_ACTIVITY_KEY, String(ts));
  } catch {
    // ignore storage errors
        const fallback = readTabSession();
        if (fallback?.user) {
          setUser(fallback.user);
        }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readTabSession()?.user || null);
  const [loading, setLoading] = useState(true);
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);

  const idleTimer = useRef(null);
  const warningTimer = useRef(null);
  const lastActivity = useRef(readLastActivity() || Date.now());
  const lastActivityWrite = useRef(0);
  const isInitialRefresh = useRef(true);
  const initialCheckDone = useRef(false);
  const isLoggingOut = useRef(false);
  const lastLoginAtRef = useRef(0);
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const clearTimers = useCallback(() => {
    clearTimeout(idleTimer.current);
    clearTimeout(warningTimer.current);
  }, []);

  const forceLogout = useCallback(
    (message, skipRedirect = false, fromRemote = false, skipServerCall = false) => {
      if (isLoggingOut.current) return;
      isLoggingOut.current = true;
      clearTimers();

      if (!skipServerCall && userRef.current) {
        api.post("/auth/logout").catch(() => {});
      }

      setAccessToken(null);
      clearCache();
      setUser(null);
      writeTabSession(null);
    writeTabSession(null);
      userRef.current = null;
      setShowTimeoutWarning(false);

      try {
        sessionStorage.removeItem(ACTIVE_SESSION_KEY);
        sessionStorage.removeItem(LAST_ACTIVITY_KEY);
        if (message) sessionStorage.setItem(LOGOUT_REASON_KEY, message);
        if (!fromRemote && userRef.current?.loginId) localStorage.setItem(LOGOUT_BROADCAST_KEY, JSON.stringify({ loginId: userRef.current.loginId, ts: Date.now() }));
      } catch {
        // ignore storage errors
        const sess = readTabSession();
        if (sess?.user) {
          setUser(sess.user);
          if (sess.accessToken) setAccessToken(sess.accessToken);
        }
      }

      if (!skipRedirect && window.location.pathname !== "/login") {
        window.location.href = "/login";
      } else {
        isLoggingOut.current = false;
      }
    },
    [clearTimers]
  );

  const scheduleTimers = useCallback(() => {
    clearTimers();
    const timeoutMs = getSafeTimeoutMs();
    const elapsed = Date.now() - lastActivity.current;
    const remainingMs = timeoutMs - elapsed;

    if (remainingMs <= 0) {
      forceLogout("Session expired due to inactivity.");
      return;
    }

    const warningWindow = timeoutMs > WARNING_BEFORE_MS ? WARNING_BEFORE_MS : Math.floor(timeoutMs * 0.25);
    const warnInMs = remainingMs - warningWindow;

    if (warnInMs <= 0) {
      setShowTimeoutWarning(true);
    } else {
      setShowTimeoutWarning(false);
      warningTimer.current = setTimeout(() => setShowTimeoutWarning(true), warnInMs);
    }

    idleTimer.current = setTimeout(() => forceLogout("Session expired due to inactivity."), remainingMs);
  }, [clearTimers, forceLogout]);

  // Resets the idle countdown on tracked user interaction or "Stay logged in"
  const resetIdleTimer = useCallback(() => {
    const now = Date.now();
    lastActivity.current = now;
    lastActivityWrite.current = now;
    writeLastActivity(now);
    setShowTimeoutWarning(false);
    scheduleTimers();
  }, [scheduleTimers]);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      if (Date.now() - lastLoginAtRef.current < 4000) return;
      forceLogout("Session expired. Please log in again.");
    });
  }, [forceLogout]);

  // Cross-tab logout sync + bfcache check without logging out active sessions
  useEffect(() => {
    const handlePageShow = (evt) => {
      if (evt.persisted && userRef.current) {
        scheduleTimers();
      }
    };
    const handleStorage = (evt) => {
      if (evt.key !== LOGOUT_BROADCAST_KEY || !evt.newValue || !userRef.current) return;
      try {
        const payload = JSON.parse(evt.newValue);
        if (payload?.loginId && payload.loginId === userRef.current.loginId) {
          forceLogout("You were logged out from another tab.", false, true, true);
        }
      } catch {}
    };
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("storage", handleStorage);
    };
  }, [forceLogout, scheduleTimers]);

  useEffect(() => {
    if (!user) return;
    try {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
        const fallback = readTabSession();
        if (fallback?.user) {
          setUser(fallback.user);
          if (fallback.accessToken) setAccessToken(fallback.accessToken);
        }
    }

    const handleActivity = (evt) => {
      const now = Date.now();
      if ((evt.type === "mousemove" || evt.type === "scroll") && now - lastActivityWrite.current < ACTIVITY_THROTTLE_MS) {
        return;
      }
      resetIdleTimer();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      scheduleTimers();
    };

    ACTIVITY_EVENTS.forEach((evt) => window.addEventListener(evt, handleActivity));
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);
    scheduleTimers();

    return () => {
      ACTIVITY_EVENTS.forEach((evt) => window.removeEventListener(evt, handleActivity));
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      clearTimers();
    };
  }, [user, resetIdleTimer, scheduleTimers, clearTimers]);

  // Restore same session on refresh via httpOnly refresh cookie (single call guarded for StrictMode)
  useEffect(() => {
    if (initialCheckDone.current) return;
    initialCheckDone.current = true;
    isInitialRefresh.current = true;

    (async () => {
      try {
        if (AUTO_LOGOUT_ON_REFRESH) {
          await api.post("/auth/logout").catch(() => {});
          setAccessToken(null);
          clearCache();
          setUser(null);
    writeTabSession(null);
          return;
        }

        // Only restore session if THIS tab already had an active session (new tabs start at /login)
        let hasTabSession = false;
        try { hasTabSession = sessionStorage.getItem(ACTIVE_SESSION_KEY) === "1"; } catch {}
        if (!hasTabSession) {
          setAccessToken(null);
          return;
        }

        const tabSess = readTabSession();
                if (!tabSess?.refreshToken && !tabSess?.user) {
                  setAccessToken(null);
                  setUser(null);
                  isInitialRefresh.current = false;
                  return;
                }
                const bodyPayload = tabSess?.refreshToken ? { refreshToken: tabSess.refreshToken } : {};
                const { data } = await api.post("/auth/refresh", bodyPayload);
        try {
          sessionStorage.setItem(ACTIVE_SESSION_KEY, "1");
        } catch {}
        const savedTs = readLastActivity();
        const timeoutMs = getSafeTimeoutMs(data.sessionTimeoutMinutes);

        if (savedTs && Date.now() - savedTs >= timeoutMs) {
          await api.post("/auth/logout").catch(() => {});
          forceLogout("Session expired due to inactivity.", false, false, true);
          return;
        }

        const effectiveTs = savedTs || Date.now();
        lastActivity.current = effectiveTs;
        writeLastActivity(effectiveTs);

        lastLoginAtRef.current = Date.now();
    setAccessToken(data.accessToken);
        setSessionTimeoutMinutes(data.sessionTimeoutMinutes);
        setUser(data.user || null);
        if (data?.user) writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });

      } catch {
        // No active session; user will sign in
      } finally {
        isInitialRefresh.current = false;
        setLoading(false);
      }
    })();
  }, [forceLogout]);

  async function login(identifier, password, options = {}) {
    const { data } = await api.post("/auth/login", { identifier, password }, { signal: options.signal });
    if (data.forcePasswordReset) return data;
    isLoggingOut.current = false;
    const now = Date.now();
    lastActivity.current = now;
    writeLastActivity(now);
    try {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
    }
    lastLoginAtRef.current = Date.now();
    setAccessToken(data.accessToken);
    setSessionTimeoutMinutes(data.sessionTimeoutMinutes);
    setUser(data.user);
        writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    return data;
  }

  async function requestOtpLogin(identifier, channel = "both", options = {}) {
    const { data } = await api.post("/auth/otp-login/request", { identifier, channel }, { signal: options.signal });
    return data;
  }

  async function verifyOtpLogin(identifier, otp, channel = "both", options = {}) {
    const { data } = await api.post("/auth/otp-login/verify", { identifier, otp, channel }, { signal: options.signal });
    if (data?.accessToken && data?.user) {
      isLoggingOut.current = false;
      const now = Date.now();
      lastActivity.current = now;
      writeLastActivity(now);
      try {
        sessionStorage.setItem(ACTIVE_SESSION_KEY, "1");
      } catch {}
      lastLoginAtRef.current = Date.now();
    setAccessToken(data.accessToken);
      setSessionTimeoutMinutes(data.sessionTimeoutMinutes);
      setUser(data.user);
        writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    }
    return data;
  }

  async function selectAccountLogin(userId, selectionToken, options = {}) {
    const { data } = await api.post("/auth/otp-login/select-account", { userId, selectionToken }, { signal: options.signal });
    if (data.forcePasswordReset) return data;
    isLoggingOut.current = false;
    const now = Date.now();
    lastActivity.current = now;
    writeLastActivity(now);
    try {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
    }
    lastLoginAtRef.current = Date.now();
    setAccessToken(data.accessToken);
    setSessionTimeoutMinutes(data.sessionTimeoutMinutes);
    setUser(data.user);
        writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    writeTabSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken ?? readTabSession()?.refreshToken ?? null });
    return data;
  }

  async function requestUsernameRecovery(identifier, channel, options = {}) {
    const { data } = await api.post("/auth/recover-username", { identifier, channel }, { signal: options.signal });
    return data;
  }

  async function logout() {
    await api.post("/auth/logout").catch(() => {});
    forceLogout(null, false, false, true);
  }

  async function logoutAllDevices() {
    await api.post("/auth/logout-all").catch(() => {});
    forceLogout(null, false, false, true);
  }

  async function getNotices() {
    const { data } = await api.get("/notices");
    return data.notices;
  }

  async function createNotice(noticeData) {
    const { data } = await api.post("/notices", noticeData);
    return data;
  }

  async function deleteNotice(noticeId) {
    const { data } = await api.delete(`/notices/${noticeId}`);
    return data;
  }

  async function getHomework() {
    const { data } = await api.get("/homework");
    return data.homeworks;
  }

  async function createHomework(homeworkData) {
    const { data } = await api.post("/homework", homeworkData);
    return data;
  }

  async function deleteHomework(homeworkId) {
    const { data } = await api.delete(`/homework/${homeworkId}`);
    return data;
  }

  async function requestLeave(leaveData) {
    const { data } = await api.post("/leaves/request", leaveData);
    return data;
  }

  async function getMyLeaves() {
    const { data } = await api.get("/leaves/my");
    return data.leaves;
  }

  async function getPendingLeaves() {
    const { data } = await api.get("/leaves/pending");
    return data.leaves;
  }

  async function getAllLeaves() {
    const { data } = await api.get("/leaves");
    return data.leaves || data.allLeaves || [];
  }

  async function processLeave(leaveId, processData) {
    const { data } = await api.patch(`/leaves/${leaveId}/process`, processData);
    return data;
  }

  async function getMyFees() {
    const { data } = await api.get("/fees/my");
    return data.fees;
  }

  async function createFee(feeData) {
    const { data } = await api.post("/fees", feeData);
    return data;
  }

  async function markFeeAsPaid(feeId, paymentData) {
    const { data } = await api.patch(`/fees/${feeId}/pay`, paymentData);
    return data;
  }

  function stayLoggedIn() {
    resetIdleTimer();
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        requestOtpLogin,
        verifyOtpLogin,
        selectAccountLogin,
        requestUsernameRecovery,
        logout,
        logoutAllDevices,
        getNotices,
        createNotice,
        deleteNotice,
        getHomework,
        createHomework,
        deleteHomework,
        requestLeave,
        getMyLeaves,
        getPendingLeaves,
        getAllLeaves,
        processLeave,
        getMyFees,
        createFee,
        markFeeAsPaid,
        showTimeoutWarning,
        stayLoggedIn,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}