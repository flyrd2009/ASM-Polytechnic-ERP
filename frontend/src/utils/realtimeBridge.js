import { emitRealtimeChartUpdate } from "../hooks/useRealtimeChartSync";

let source = null;
let reconnectTimer = null;
let attachedApi = null;

function inferEntityFromUrl(url = "") {
  const u = String(url).toLowerCase();
  if (u.includes("leave")) return "leaveapplication";
  if (u.includes("attendance")) return "attendance";
  if (u.includes("fee") || u.includes("finance") || u.includes("invoice") || u.includes("payment")) return "fee";
  if (u.includes("library") || u.includes("book") || u.includes("loan")) return "library";
  if (u.includes("result") || u.includes("performance") || u.includes("marks")) return "result";
  if (u.includes("complaint") || u.includes("ticket")) return "complaint";
  if (u.includes("notice")) return "notice";
  if (u.includes("homework")) return "homework";
  if (u.includes("session") || u.includes("audit") || u.includes("security")) return "audit";
  if (u.includes("user") || u.includes("student") || u.includes("faculty") || u.includes("hod")) return "user";
  return "*";
}

export function attachRealtimeMutationBridge(apiClient) {
  if (!apiClient?.interceptors?.response || attachedApi === apiClient) return;
  attachedApi = apiClient;

  apiClient.interceptors.response.use(
    (response) => {
      const method = String(response?.config?.method || "").toLowerCase();
      if (["post", "put", "patch", "delete"].includes(method)) {
        const entity = inferEntityFromUrl(response?.config?.url || "");
        const id = response?.data?.id ?? response?.data?.leave?.id ?? null;
        emitRealtimeChartUpdate(entity, method, id);
      }
      return response;
    },
    (error) => Promise.reject(error)
  );
}

export function connectRealtimeStream(streamUrl = "/api/realtime/stream") {
  if (typeof window === "undefined" || typeof EventSource === "undefined") return;
  if (source) return;

  const open = () => {
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken") || "";
      const url = token ? `${streamUrl}?token=${encodeURIComponent(token)}` : streamUrl;
      source = new EventSource(url);

      source.onmessage = (ev) => {
        try {
          const payload = JSON.parse(ev.data);
          const entity = payload?.entity || payload?.resource || payload?.model || "*";
          emitRealtimeChartUpdate(entity, payload?.action || "updated", payload?.id ?? null);
        } catch {
          // ignore keepalive comments
        }
      };

      source.onerror = () => {
        if (source) {
          source.close();
          source = null;
        }
        if (!reconnectTimer) {
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            open();
          }, 5000);
        }
      };
    } catch {
      // SSE optional; polling/mutation bridge still works
    }
  };

  open();
}
