import { readTabSession } from "../utils/tabSession";
import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001/api`;

// In-memory only — never localStorage. Access tokens are short-lived (15m);
// the refresh token lives in an httpOnly cookie the browser handles for us.
let accessToken = null;
let sessionTimeoutMinutes = 20;
let onSessionExpired = () => {};

// Request deduplication cache
const pendingRequests = new Map();
const responseCache = new Map();
const CACHE_TTL = 30000; // 30 seconds

export function setAccessToken(token) {
  accessToken = token;
}
export function setSessionTimeoutMinutes(mins) {
  sessionTimeoutMinutes = mins;
}
export function getSessionTimeoutMinutes() {
  return sessionTimeoutMinutes;
}
export function registerSessionExpiredHandler(fn) {
  onSessionExpired = fn;
}

// Clear cache for specific pattern or all
export function clearCache(pattern) {
  if (pattern) {
    for (const key of responseCache.keys()) {
      if (key.includes(pattern)) responseCache.delete(key);
    }
  } else {
    responseCache.clear();
  }
}

// Cache key generator
function getCacheKey(config) {
  const { method, url, params, data } = config;
  return `${method}:${url}:${JSON.stringify(params)}:${JSON.stringify(data)}`;
}

// CSRF token helper
function readCsrfToken() {
  const match = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15000,
  // Enable HTTP/2 multiplexing
  headers: {
    "Accept": "application/json",
    "Content-Type": "application/json",
  },
});

// Request interceptor - attach auth & CSRF, deduplicate
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

api.interceptors.request.use((config) => {
  // Attach access token
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  // Let browser set multipart boundary for FormData uploads
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  // Attach CSRF token for state-changing requests
  if (!SAFE_METHODS.has(config.method?.toUpperCase() || "GET")) {
    const token = readCsrfToken();
    if (token) config.headers["X-CSRF-Token"] = token;
  }

  return config;
});

// Response interceptor - cache GET responses, handle 401, deduplicate
const PUBLIC_AUTH_PATHS = [
  "/auth/login",
  "/auth/otp-login/request",
  "/auth/otp-login/verify",
  "/auth/otp-login/select-account",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/recover-username",
  "/auth/refresh",
  "/auth/logout",
  "/auth/qr/init",
  "/auth/qr/claim",
  "/auth/qr/cancel",
];

let refreshing = null;

api.interceptors.response.use(
  (res) => {
    // Cache successful GET responses
    if ((res.config?.method || "get").toLowerCase() === "get" && res.status === 200) {
      const key = getCacheKey(res.config);
      responseCache.set(key, {
        data: res.data,
        timestamp: Date.now(),
        headers: res.headers,
      });

      // Clean up pending request
      pendingRequests.delete(key);
    }
    return res;
  },
  async (err) => {
    const original = err.config;
    const isPublicAuthCall = PUBLIC_AUTH_PATHS.some((p) => original?.url?.includes(p));

    // Clean up pending request on error
    if (original && (original.method || "get").toLowerCase() === "get") {
      const key = getCacheKey(original);
      pendingRequests.delete(key);
    }

    // Self-heal once if CSRF token cookie is stale or missing
    if (
      err.response?.status === 403 &&
      String(err.response?.data?.error || "").toLowerCase().includes("csrf") &&
      !original?._csrfRetried &&
      !isPublicAuthCall
    ) {
      original._csrfRetried = true;
      try {
        await api.post("/csrf/refresh-csrf");
        const fresh = readCsrfToken();
        if (fresh) original.headers["X-CSRF-Token"] = fresh;
        return api(original);
      } catch {
        return Promise.reject(err);
      }
    }

    // Handle 401 with token refresh
    if (err.response?.status === 401 && !original._retry && !isPublicAuthCall) {
      original._retry = true;
      try {
        if (!refreshing) {
          refreshing = (() => {
            let rt = null;
            try {
              const keys = Object.keys(sessionStorage).filter((k) => k.includes("tab_session") || k.includes("tabSession"));
              if (keys.length) rt = JSON.parse(sessionStorage.getItem(keys[0]) || "null")?.refreshToken || null;
            } catch {}
            return api.post("/auth/refresh", rt ? { refreshToken: rt } : {}, rt ? { headers: { "x-refresh-token": rt } } : undefined);
          })().finally(() => (refreshing = null));
        }
        const { data } = await refreshing;
        setAccessToken(data.accessToken);
        setSessionTimeoutMinutes(data.sessionTimeoutMinutes);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        // Clear cache on token refresh
        clearCache();
        return api(original);
      } catch {
        setAccessToken(null);
        onSessionExpired();
      }
    }

    return Promise.reject(err);
  }
);

// Helper to get cached response
export function getCachedResponse(config) {
  const key = getCacheKey(config);
  const cached = responseCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

// Helper to prefetch data
export async function prefetch(config) {
  const key = getCacheKey(config);
  if (pendingRequests.has(key)) return pendingRequests.get(key);
  if (getCachedResponse(config)) return Promise.resolve(getCachedResponse(config));

  const promise = api(config).then((res) => res.data);
  pendingRequests.set(key, promise);
  return promise;
}

export default api;

// Auto-refresh CSRF token once on 403 CSRF error
(function attachCsrfRetry() {
  const client = typeof api !== "undefined" ? api : (typeof http !== "undefined" ? http : null);
  if (!client || !client.interceptors || !client.interceptors.response) return;
  client.interceptors.response.use(
    (res) => res,
    async (err) => {
      const cfg = err && err.config;
      const status = err && err.response && err.response.status;
      const msg = (err && err.response && err.response.data && err.response.data.error) || "";
      if (status === 403 && /csrf/i.test(msg) && cfg && !cfg._csrfRetried) {
        cfg._csrfRetried = true;
        try {
          await client.post("/auth/refresh-csrf", {}, { withCredentials: true });
          const m = document.cookie.match(/(?:^|;\s*)csrfToken=([^;]*)/);
          if (m) {
            cfg.headers = cfg.headers || {};
            cfg.headers["x-csrf-token"] = decodeURIComponent(m[1]);
          }
          return client.request(cfg);
        } catch (_) {}
      }
      return Promise.reject(err);
    }
  );
})();