const PREFIX = "asm_erp_tab_session_";

export function getTabSessionId() {
  if (typeof window === "undefined") return "ssr";
  if (!window.name || !window.name.startsWith("ASM_TAB_")) {
    window.name = `ASM_TAB_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return window.name;
}

export function readTabSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREFIX + getTabSessionId());
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeTabSession(payload) {
  if (typeof window === "undefined") return;
  try {
    const key = PREFIX + getTabSessionId();
    if (!payload) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {}
}
