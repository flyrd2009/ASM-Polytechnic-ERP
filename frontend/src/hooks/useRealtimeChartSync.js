import { useEffect, useRef, useState, useCallback } from "react";

export function useRealtimeChartSync(entities = [], refreshFn, intervalMs = 10000) {
  const refreshRef = useRef(refreshFn);
  refreshRef.current = refreshFn;

  const entityKey = Array.isArray(entities) ? entities.map((e) => String(e).toLowerCase()).join(",") : "";

  useEffect(() => {
    if (typeof refreshRef.current !== "function") return;
    const watched = new Set(entityKey.split(",").filter(Boolean));
    let debounceTimer = null;

    const scheduleRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        refreshRef.current?.();
      }, 400);
    };

    const matchesEntity = (payload) => {
      if (!watched.size || watched.has("*")) return true;
      const ent = String(payload?.entity || payload?.resource || payload?.model || "").toLowerCase();
      if (!ent) return true;
      return watched.has(ent) || Array.from(watched).some((w) => ent.includes(w));
    };

    const onCustomEvent = (ev) => {
      if (matchesEntity(ev?.detail)) scheduleRefresh();
    };

    const onStorage = (ev) => {
      if (ev.key !== "erp:realtime-broadcast" || !ev.newValue) return;
      try {
        const parsed = JSON.parse(ev.newValue);
        if (matchesEntity(parsed)) scheduleRefresh();
      } catch {
        // ignore malformed payload
      }
    };

    window.addEventListener("erp:realtime-update", onCustomEvent);
    window.addEventListener("storage", onStorage);

    let timer = null;
    if (intervalMs > 0) {
      timer = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          refreshRef.current?.();
        }
      }, intervalMs);
    }

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      window.removeEventListener("erp:realtime-update", onCustomEvent);
      window.removeEventListener("storage", onStorage);
      if (timer) window.clearInterval(timer);
    };
  }, [entityKey, intervalMs]);
}

export function useLiveChartSeries(apiClient, endpoint, entities = ["*"], intervalMs = 10000) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const pull = useCallback(async () => {
    if (!apiClient || !endpoint) return;
    try {
      const { data } = await apiClient.get(endpoint);
      const list = Array.isArray(data)
        ? data
        : data?.leaves || data?.records || data?.students || data?.users || data?.logs ||
          data?.books || data?.complaints || data?.notices || data?.fees || data?.results ||
          data?.sessions || data?.items || data?.rows || [];
      setRows(Array.isArray(list) ? list : []);
    } catch {
      // keep existing rows on transient network error
    } finally {
      setLoading(false);
    }
  }, [apiClient, endpoint]);

  useEffect(() => {
    pull();
  }, [pull]);

  useRealtimeChartSync(entities, pull, intervalMs);

  return { rows, loading, refresh: pull };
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
