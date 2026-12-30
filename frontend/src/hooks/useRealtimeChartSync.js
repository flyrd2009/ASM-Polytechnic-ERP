import { useEffect, useRef } from "react";

/**
 * Keeps chart data synced with real-time ERP mutations:
 * - Listens to `erp:realtime-update` custom events (e.g. { entity, action, id })
 * - Listens to `storage` cross-tab signals
 * - Falls back to a lightweight interval poll when document is visible
 */
export function useRealtimeChartSync(entities = [], refreshFn, intervalMs = 30000) {
  const refreshRef = useRef(refreshFn);
  refreshRef.current = refreshFn;

  const entityKey = Array.isArray(entities) ? entities.map((e) => String(e).toLowerCase()).join(",") : "";

  useEffect(() => {
    if (typeof refreshRef.current !== "function") return;
    const watched = new Set(entityKey.split(",").filter(Boolean));

    const matchesEntity = (payload) => {
      if (!watched.size || watched.has("*")) return true;
      const ent = String(payload?.entity || payload?.resource || payload?.model || "").toLowerCase();
      if (!ent) return true;
      return watched.has(ent) || Array.from(watched).some((w) => ent.includes(w));
    };

    const onCustomEvent = (ev) => {
      if (matchesEntity(ev?.detail)) {
        refreshRef.current();
      }
    };

    const onStorage = (ev) => {
      if (ev.key !== "erp:realtime-broadcast" || !ev.newValue) return;
      try {
        const parsed = JSON.parse(ev.newValue);
        if (matchesEntity(parsed)) refreshRef.current();
      } catch {
        // ignore malformed broadcast payload
      }
    };

    window.addEventListener("erp:realtime-update", onCustomEvent);
    window.addEventListener("storage", onStorage);

    let timer = null;
    if (intervalMs > 0) {
      timer = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          refreshRef.current();
        }
      }, intervalMs);
    }

    return () => {
      window.removeEventListener("erp:realtime-update", onCustomEvent);
      window.removeEventListener("storage", onStorage);
      if (timer) window.clearInterval(timer);
    };
  }, [entityKey, intervalMs]);
}

export function emitRealtimeChartUpdate(entity, action = "updated", id = null) {
  const detail = { entity, action, id, ts: Date.now() };
  window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail }));
  try {
    localStorage.setItem("erp:realtime-broadcast", JSON.stringify(detail));
  } catch {
    // ignore storage quota errors
  }
}
