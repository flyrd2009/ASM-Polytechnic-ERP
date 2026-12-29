import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useRealtimeEvent, reconnectRealtimeStream } from "../hooks/useRealtimeSync";
import { Icon } from "./GlassIcons";
import {
  getNotifPrefs,
  saveNotifPrefs,
  unlockAudio,
  announceNotification,
  stopAllVoice,
} from "../utils/voiceNotifier";

function timeAgo(iso) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function NotificationBell() {
  const { user } = useAuth() || {};
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const seenIdsRef = useRef(new Set());
  const prevUserIdRef = useRef(user?.id || null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [prefs, setPrefs] = useState(() => getNotifPrefs());
  const [toasts, setToasts] = useState([]);

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data } = await api.get("/notifications", { params: { limit: 25 } });
      const list = Array.isArray(data?.notifications) ? data.notifications : [];
      setItems(list);
      setUnreadCount(Number(data?.unreadCount || 0));
      list.forEach((n) => seenIdsRef.current.add(n.id));
    } catch {
      // keep existing UI quiet on transient failure
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // Initial load & reconnect SSE cleanly if user ID switches in-tab
  useEffect(() => {
    if (!user?.id) {
      setItems([]);
      setUnreadCount(0);
      setToasts([]);
      seenIdsRef.current.clear();
      return;
    }
    if (prevUserIdRef.current && String(prevUserIdRef.current) !== String(user.id)) {
      seenIdsRef.current.clear();
      reconnectRealtimeStream();
    }
    prevUserIdRef.current = user.id;
    fetchNotifications();
  }, [user?.id, fetchNotifications]);

  // Handle live pushed notification strictly for the active user
  useRealtimeEvent(["notification"], (_topic, payload) => {
    if (!payload || !payload.id || !user?.id) return;
    if (payload.recipientUserId && String(payload.recipientUserId) !== String(user.id)) return;
    if (seenIdsRef.current.has(payload.id)) return;
    seenIdsRef.current.add(payload.id);

    setItems((prev) => [payload, ...prev.filter((i) => i.id !== payload.id)].slice(0, 30));
    if (!payload.isRead) setUnreadCount((c) => c + 1);

    setToasts((prev) => [payload, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== payload.id));
    }, 6500);

    announceNotification(payload);
  });

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function markOneRead(item) {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${item.id}/read`)
        .then(({ data }) => {
          if (typeof data?.unreadCount === "number") setUnreadCount(data.unreadCount);
        })
        .catch(() => {});
    }
    setOpen(false);
    setToasts((prev) => prev.filter((t) => t.id !== item.id));
    if (item.link) navigate(item.link);
  }

  async function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.patch("/notifications/read-all");
    } catch {
      fetchNotifications();
    }
  }

  function changeMode(mode) {
    if (mode !== "silent") unlockAudio();
    else stopAllVoice();
    setPrefs(saveNotifPrefs({ mode }));
  }

  function changeLang(lang) {
    unlockAudio();
    setPrefs(saveNotifPrefs({ lang }));
  }

  return (
    <>
      <div className="relative" ref={wrapperRef}>
        <button
          type="button"
          onClick={() => {
            unlockAudio();
            setOpen((o) => !o);
          }}
          className="glass-icon-btn relative"
          title="Live Notifications"
          aria-label="Notifications"
        >
          <Icon name="bell" size={18} />
          {unreadCount > 0 && (
            <span
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center leading-none shadow-sm"
              style={{ background: "#ef4444", color: "#ffffff" }}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div
            className="glass-popover absolute right-0 mt-2 w-[330px] sm:w-[370px] z-50 rounded-2xl overflow-hidden shadow-xl"
            style={{
              background: "var(--glass-bg-strong, rgba(255,255,255,0.92))",
              border: "1px solid var(--glass-border, rgba(148,163,184,0.35))",
            }}
          >
            <div
              className="px-4 py-3 flex items-center justify-between gap-2"
              style={{ borderBottom: "1px solid var(--glass-border, rgba(148,163,184,0.25))" }}
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  Live Notifications
                </div>
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {unreadCount} unread
                </div>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-semibold px-2 py-1 rounded-lg border-0 bg-transparent cursor-pointer hover:bg-slate-500/10"
                  style={{ color: "var(--accent, #2563eb)" }}
                >
                  Mark all read
                </button>
              )}
            </div>

            {/* Voice + Language Controls */}
            <div
              className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              style={{
                background: "rgba(148, 163, 184, 0.12)",
                borderBottom: "1px solid var(--glass-border, rgba(148,163,184,0.2))",
              }}
            >
              <div className="flex items-center gap-1">
                {[
                  { id: "voice", label: "Voice" },
                  { id: "chime", label: "Chime" },
                  { id: "silent", label: "Mute" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => changeMode(m.id)}
                    className="px-2 py-1 rounded-md font-medium border-0 cursor-pointer transition-colors"
                    style={{
                      background: prefs.mode === m.id ? "#2563eb" : "transparent",
                      color: prefs.mode === m.id ? "#ffffff" : "var(--text-secondary)",
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={prefs.lang}
                  onChange={(e) => changeLang(e.target.value)}
                  className="glass-input text-[11px] py-0.5 px-1.5"
                  style={{ width: "auto" }}
                  aria-label="Voice language"
                >
                  <option value="en-IN">EN</option>
                  <option value="hi-IN">HI</option>
                </select>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {loading && items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                  Loading notifications...
                </div>
              ) : items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                  No notifications yet.
                </div>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markOneRead(n)}
                    className="w-full text-left px-4 py-3 border-0 cursor-pointer transition-colors block hover:bg-slate-500/10"
                    style={{
                      background: n.isRead ? "transparent" : "rgba(37, 99, 235, 0.08)",
                      borderBottom: "1px solid var(--glass-border, rgba(148,163,184,0.16))",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                        {!n.isRead && (
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                            style={{ background: n.priority === "high" || n.priority === "urgent" ? "#ef4444" : "#2563eb" }}
                          />
                        )}
                        {n.title}
                      </div>
                      <span className="text-[10px] shrink-0" style={{ color: "var(--text-muted)" }}>
                        {timeAgo(n.createdAt)}
                      </span>
                    </div>
                    <div className="text-[11px] mt-1 line-clamp-2" style={{ color: "var(--text-secondary)" }}>
                      {n.message}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div
              className="px-4 py-2 text-center"
              style={{ borderTop: "1px solid var(--glass-border, rgba(148,163,184,0.2))" }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/notices");
                }}
                className="text-xs font-semibold border-0 bg-transparent cursor-pointer"
                style={{ color: "var(--accent, #2563eb)" }}
              >
                Open Notices &amp; Updates
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Toast Stack (top-right) */}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-[9998] flex flex-col gap-2 w-[300px] sm:w-[340px] pointer-events-none no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto rounded-2xl p-3 shadow-xl cursor-pointer transition-transform hover:scale-[1.01]"
              style={{
                background: "var(--glass-bg-strong, rgba(255,255,255,0.95))",
                border: t.priority === "high" || t.priority === "urgent"
                  ? "1px solid rgba(239, 68, 68, 0.55)"
                  : "1px solid var(--glass-border, rgba(148,163,184,0.35))",
                backdropFilter: "blur(16px)",
              }}
              onClick={() => markOneRead(t)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                  {t.title}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setToasts((prev) => prev.filter((x) => x.id !== t.id));
                  }}
                  className="text-xs border-0 bg-transparent cursor-pointer px-1"
                  style={{ color: "var(--text-muted)" }}
                  aria-label="Dismiss notification"
                >
                  x
                </button>
              </div>
              <div className="text-[11px] mt-1 leading-snug" style={{ color: "var(--text-secondary)" }}>
                {t.message}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}