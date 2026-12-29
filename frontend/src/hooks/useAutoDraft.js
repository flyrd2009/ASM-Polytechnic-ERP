import { useState, useEffect, useCallback } from "react";

/**
 * Auto-saves any message/form state to localStorage, scoped by loginId.
 * Usage:
 *   const [message, setMessage, clearDraft] = useAutoDraft("notice_body", "", user?.loginId);
 */
export function useAutoDraft(draftKey, initialValue = "", loginId = "anon") {
  const storageKey = `erp_draft:${loginId || "anon"}:${draftKey}`;

  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved !== null) return JSON.parse(saved);
    } catch {}
    return initialValue;
  });

  // Save to localStorage whenever value changes (debounced 250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (value === "" || value === null || value === undefined) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, JSON.stringify(value));
        }
      } catch {}
    }, 250);
    return () => clearTimeout(timer);
  }, [storageKey, value]);

  // Call this after successfully sending/submitting
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setValue(initialValue);
  }, [storageKey, initialValue]);

  return [value, setValue, clearDraft];
}

/**
 * Helpers for saving and restoring the last working route before hitting an auth page.
 */
const RETURN_ROUTE_KEY = "erp_last_work_route";

export function saveLastWorkRoute(pathname, search = "", loginId = "") {
  try {
    const payload = {
      path: `${pathname}${search}`,
      loginId: loginId || "",
      scrollY: window.scrollY || 0,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(RETURN_ROUTE_KEY, JSON.stringify(payload));
    localStorage.setItem(RETURN_ROUTE_KEY, JSON.stringify(payload));
  } catch {}
}

export function consumeLastWorkRoute(loginId = "") {
  try {
    const raw =
      sessionStorage.getItem(RETURN_ROUTE_KEY) ||
      localStorage.getItem(RETURN_ROUTE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    sessionStorage.removeItem(RETURN_ROUTE_KEY);
    localStorage.removeItem(RETURN_ROUTE_KEY);
    // Only restore if it matches the same user (or no loginId was recorded)
    if (data?.loginId && loginId && data.loginId !== loginId) return null;
    // Ignore snapshots older than 24 hours
    if (Date.now() - (data?.savedAt || 0) > 24 * 60 * 60 * 1000) return null;
    return data?.path || null;
  } catch {
    return null;
  }
}