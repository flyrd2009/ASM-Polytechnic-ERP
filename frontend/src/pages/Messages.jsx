import SearchFilterBar from "../components/SearchFilterBar";
import { useAutoDraft } from "../hooks/useAutoDraft";
import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { matchesSearchQuery } from "../utils/search";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { ErpTrendChart } from "../components/ErpCharts";
import { getLockedFacultyBranch } from "../utils/branchScope";

function fmtTime(ts) {
  if (!ts) return "";
  try { return new Date(ts).toLocaleString(); } catch { return ""; }
}

function roleTag(u) {
  const r = String(u?.role || "").toUpperCase().replace(/_/g, " ");
  const s = u?.subRole ? ` / ${String(u.subRole).toUpperCase()}` : "";
  const d = u?.department ? ` • ${u.department.split("(")[0].trim()}` : "";
  return `${r}${s}${d}`;
}

export default function Messages() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const lockedFacultyBranch = getLockedFacultyBranch(user);
  const [directory, setDirectory] = useState([]);
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [recipientUserId, setRecipientUserId] = useAutoDraft("msg_recipient", "", user?.loginId || user?.id || "anon");
  const [subject, setSubject] = useAutoDraft("msg_subject", "", user?.loginId || user?.id || "anon");
  const [body, setBody] = useAutoDraft("msg_body", "", user?.loginId || user?.id || "anon");
  const [replyText, setReplyText] = useAutoDraft("msg_reply", "", user?.loginId || user?.id || "anon");
  const [attachments, setAttachments] = useState([]);
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [recipientOpen, setRecipientOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([api.get("/messages/meta"), api.get("/messages/threads")]);
      setDirectory(Array.isArray(mRes.data?.directory) ? mRes.data.directory : []);
      setThreads(Array.isArray(tRes.data?.threads) ? tRes.data.threads : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load messages."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);
  useRealtimeSync(["MessageThread", "User"], () => {
    loadAll();
    if (activeThread?.id) openThread(activeThread.id);
  });

  async function openThread(id) {
    setError("");
    try {
      const { data } = await api.get("/messages/threads/" + id);
      setActiveThread(data?.thread || null);
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not open conversation."));
    }
  }

  
  async function handleDownloadAttachment(threadId, messageId, index, filename) {
    try {
      const res = await api.get(
        `/messages/threads/${threadId}/messages/${messageId}/attachments/${index}/download`,
        { responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "attachment";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to download attachment."));
    }
  }

  async function handleStartThread(e) {
    e.preventDefault();
    if (!recipientUserId || !subject.trim() || !body.trim()) {
      setError("Recipient, subject, and message are required.");
      return;
    }
    setSending(true);
    setError("");
    setInfo("");
    try {
      const payload = new FormData();
      payload.append("recipientUserId", recipientUserId);
      payload.append("subject", subject.trim());
      payload.append("body", body.trim());
      for (const file of attachments) payload.append("files", file);
      const { data } = await api.post("/messages/threads", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setInfo("Message sent.");
      notifyLocalTabs(["MessageThread"]);
      setRecipientUserId("");
      setSubject("");
      setBody("");
      setAttachments([]);
      setAttachments([]);
      await loadAll();
      if (data?.thread?.id) openThread(data.thread.id);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to send message."));
    } finally {
      setSending(false);
    }
  }

  async function handleReply(e) {
    e.preventDefault();
    if (!activeThread || (!replyText.trim() && replyAttachments.length === 0)) return;
    setSending(true);
    setError("");
    try {
      const payload = new FormData();
      payload.append("body", replyText.trim());
      for (const file of replyAttachments) payload.append("files", file);
      await api.post("/messages/threads/" + activeThread.id + "/reply", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setReplyText("");
      setReplyAttachments([]);
      setReplyAttachments([]);
      openThread(activeThread.id);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to send reply."));
    } finally {
      setSending(false);
    }
  }

  async function handleClose() {
    if (!activeThread) return;
    try {
      await api.patch("/messages/threads/" + activeThread.id + "/close");
      notifyLocalTabs(["MessageThread"]);
      openThread(activeThread.id);
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to close conversation."));
    }
  }

  const filteredDirectory = directory.filter((u) =>
    matchesSearchQuery(
      [u.fullName, u.loginId, u.role, u.subRole, u.department, u.designation],
      filterText
    )
  );

  return (
    <div className="space-y-6">
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search messages..." className="mb-3" />
      <div>
        <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>Messages</h1>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Direct campus messaging across HODs, Faculty, Students, Director, IMG, T&amp;P Cell, and Admissions. Personal phone/email stay private.
        </p>
      </div>

      {info && <div className="erp-alert erp-alert-info" role="status">{info}</div>}
      {error && <div className="erp-alert erp-alert-danger" role="alert">{error}</div>}

      <form onSubmit={handleStartThread} className="erp-card p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>New Message</h2>
        <div className="relative">
          <input
            type="text"
            required={!recipientUserId}
            value={
              recipientUserId
                ? (() => {
                    const selected = directory.find((u) => String(u.id) === String(recipientUserId));
                    return selected ? `${selected.fullName} — ${roleTag(selected)}` : filterText;
                  })()
                : filterText
            }
            onFocus={() => setRecipientOpen(true)}
            onBlur={() => setTimeout(() => setRecipientOpen(false), 180)}
            onChange={(e) => {
              setRecipientUserId("");
              setFilterText(e.target.value);
              setRecipientOpen(true);
            }}
            placeholder="Recipient: search & select by name, role (HOD, IMG, Director, T&P) or branch..."
            className="erp-input w-full pr-8"
          />
          {(filterText || recipientUserId) && (
            <button
              type="button"
              onClick={() => {
                setRecipientUserId("");
                setFilterText("");
                setRecipientOpen(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs opacity-70"
              aria-label="Clear recipient"
            >
              ✕
            </button>
          )}
          {recipientOpen && (
            <div
              className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border shadow-lg"
              style={{ background: "var(--surface-card, #fff)", borderColor: "var(--border-subtle, #cbd5e1)" }}
            >
              {filteredDirectory.length === 0 ? (
                <div className="px-3 py-2 text-xs opacity-70">No matching recipients</div>
              ) : (
                filteredDirectory.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onMouseDown={() => {
                      setRecipientUserId(u.id);
                      setFilterText("");
                      setRecipientOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:opacity-80"
                  >
                    <span className="font-medium">{u.fullName}</span>
                    <span className="opacity-70">{roleTag(u)}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        <input
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject *"
          className="erp-input w-full"
        />
        <textarea
          required
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your message..."
          className="erp-input w-full"
        />
        <div className="space-y-1">
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      const picked = Array.from(e.target.files || []);
                      if (picked.length) setAttachments((prev) => [...prev, ...picked]);
                      e.target.value = "";
                    }}
                    className="erp-input text-xs"
                  />
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {attachments.map((f, i) => (
                        <button
                          key={`${f.name}-${i}`}
                          type="button"
                          onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                          className="rounded bg-slate-100 px-2 py-0.5 text-slate-800"
                          title="Remove file"
                        >
                          {f.name} ✕
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setAttachments([])}
                        className="underline opacity-75"
                      >
                        Clear ({attachments.length})
                      </button>
                    </div>
                  )}
                </div>
                <button type="submit" disabled={sending} className="erp-btn erp-btn-primary">
          {sending ? "Sending..." : "Send Message"}
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="erp-card p-4 space-y-2 lg:col-span-1">
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Conversations ({threads.length})</h3>
          {loading ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>Loading...</p>
          ) : threads.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No conversations yet.</p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openThread(t.id)}
                className="w-full text-left p-3 rounded-xl transition"
                style={{
                  background: activeThread?.id === t.id ? "var(--glass-bg-strong)" : "transparent",
                  border: "1px solid var(--glass-border)",
                }}
              >
                <div className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>{t.subject}</div>
                <div className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                  {String(t.parentUserId) === String(user?.id) ? t.facultyName : t.parentName}
                </div>
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>{t.status} • {fmtTime(t.lastMessageAt)}</div>
              </button>
            ))
          )}
        </div>

        <div className="erp-card p-4 space-y-3 lg:col-span-2">
          {!activeThread ? (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>Select a conversation to view messages.</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>{activeThread.subject}</h3>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {activeThread.parentName} &harr; {activeThread.facultyName}
                  </p>
                </div>
                {activeThread.status === "open" && (
                  <button type="button" onClick={handleClose} className="erp-btn erp-btn-secondary erp-btn-sm">
                    Close
                  </button>
                )}
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl"
                    style={{
                      background: String(m.senderUserId) === String(user?.id) ? "var(--glass-bg-strong)" : "var(--glass-bg)",
                      border: "1px solid var(--glass-border)",
                    }}
                  >
                    <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                      {m.senderName} ({m.senderRole}) • {fmtTime(m.createdAt)}
                    </div>
                    <div className="text-sm mt-1 whitespace-pre-wrap" style={{ color: "var(--text-primary)" }}>{m.body}
                  {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.attachments.map((att, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleDownloadAttachment(activeThread.id, m.id, idx, att.name)}
                          className="rounded border px-2 py-1 text-xs underline"
                        >
                          Download {att.name || `file-${idx + 1}`}
                        </button>
                      ))}
                    </div>
                  )}</div>
                  </div>
                ))}
              </div>
              {activeThread.status === "open" && (
                <form onSubmit={handleReply} className="flex gap-2">
                <input
                  type="file"
                  multiple
                  onChange={(e) => setReplyAttachments((prev) => [...prev, ...Array.from(e.target.files || [])])}
                  className="erp-input text-xs"
                />
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="erp-input flex-1"
                  />
                  <button type="submit" disabled={sending} className="erp-btn erp-btn-primary">Reply</button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
