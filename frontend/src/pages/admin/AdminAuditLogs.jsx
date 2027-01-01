import { useState, useEffect, useCallback, useMemo } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { useRealtimeSync } from "../../hooks/useRealtimeSync";

function csvCell(val) {
  let s = String(val == null ? "" : val);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function formatDateTime(val) {
  if (!val) return "-";
  try {
    return new Date(val).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(val);
  }
}

function tryPrettyJson(raw) {
  if (!raw) return "";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return String(raw);
  }
}

const RESOURCE_OPTIONS = [
  "",
  "User",
  "Student",
  "FeeRecord",
  "LibraryBook",
  "LibraryIssue",
  "LeaveApplication",
  "ApprovalRequest",
  "SecuritySetting",
];

const ROLE_OPTIONS = ["", "admin", "faculty", "library", "accounts", "student", "parent"];

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [limit, setLimit] = useState("100");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { limit: Number(limit) || 100 };
      if (actionFilter.trim()) params.action = actionFilter.trim();
      if (resourceFilter) params.resource = resourceFilter;
      if (roleFilter) params.actorRole = roleFilter;
      const { data } = await api.get("/admin/audit-logs", { params });
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
      setLastUpdated(new Date().toLocaleTimeString("en-IN"));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load audit logs."));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, resourceFilter, roleFilter, limit]);

  useRealtimeSync(["User","SeatTenure","Department","LeaveApplication","Subject","Timetable","SyllabusItem"], loadLogs);
  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => {
      const hay = [
        l.action,
        l.resource,
        l.resourceId,
        l.actorLoginId,
        l.actorRole,
        l.actorSubRole,
        l.ip,
        l.detailsJson,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesSearchQuery(hay, q);
    });
  }, [logs, search]);

  function handleExportCsv() {
    const headers = ["Timestamp", "Actor Login ID", "Role", "Sub Role", "Action", "Resource", "Resource ID", "IP", "Details"];
    const rows = filteredLogs.map((l) =>
      [
        l.createdAt,
        l.actorLoginId || "",
        l.actorRole || "",
        l.actorSubRole || "",
        l.action || "",
        l.resource || "",
        l.resourceId || "",
        l.ip || "",
        l.detailsJson || "",
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-erp-audit-logs-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
            System Audit Logs
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
            Immutable trail of sensitive Admin, Financial, Library, Leave, and Approval actions
            {lastUpdated ? " • Updated " + lastUpdated : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadLogs}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            style={{
              background: "var(--glass-bg-strong)",
              border: "1px solid var(--glass-border)",
              color: "var(--text-primary)",
            }}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ background: "var(--brand-primary)", border: "none" }}
          >
            Export CSV ({filteredLogs.length})
          </button>
        </div>
      </div>

      <div
        className="rounded-2xl p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
        style={{
          background: "var(--glass-bg-strong)",
          border: "1px solid var(--glass-border)",
        }}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, IP, details..."
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        />
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Exact action (e.g. fee.create)"
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        />
        <select
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        >
          {RESOURCE_OPTIONS.map((r) => (
            <option key={r || "all"} value={r}>
              {r || "All Resources"}
            </option>
          ))}
        </select>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r || "all"} value={r}>
              {r ? "Role: " + r : "All Roles"}
            </option>
          ))}
        </select>
        <select
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs outline-none"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
            color: "var(--text-primary)",
          }}
        >
          <option value="50">Latest 50</option>
          <option value="100">Latest 100</option>
          <option value="250">Latest 250</option>
          <option value="500">Latest 500</option>
        </select>
      </div>

      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          {error}
        </div>
      )}

      <div
        className="rounded-2xl overflow-hidden"
        style={{
          background: "var(--glass-bg-strong)",
          border: "1px solid var(--glass-border)",
        }}
      >
        <div className="erp-table-container overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-muted)" }}>
                <th className="py-3 px-3 font-semibold">Time</th>
                <th className="py-3 px-3 font-semibold">Actor</th>
                <th className="py-3 px-3 font-semibold">Role</th>
                <th className="py-3 px-3 font-semibold">Action</th>
                <th className="py-3 px-3 font-semibold">Resource</th>
                <th className="py-3 px-3 font-semibold">IP</th>
                <th className="py-3 px-3 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="erp-table-empty py-8 text-center" style={{ color: "var(--text-muted)" }}>
                    Loading audit logs...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="erp-table-empty py-8 text-center" style={{ color: "var(--text-muted)" }}>
                    No audit log entries match the current filters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => {
                  const isOpen = expandedId === l.id;
                  const isBlocked = String(l.action || "").includes("blocked");
                  return (
                    <>
                      <tr key={l.id} style={{ borderBottom: "1px solid var(--glass-border)", color: "var(--text-primary)" }}>
                        <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
                          {formatDateTime(l.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold">{l.actorLoginId || "-"}</td>
                        <td className="py-2.5 px-3 capitalize">
                          {l.actorRole || "-"}
                          {l.actorSubRole ? (
                            <span className="ml-1 text-[10px]" style={{ color: "var(--text-muted)" }}>
                              ({l.actorSubRole})
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{
                              background: isBlocked ? "rgba(239, 68, 68, 0.14)" : "rgba(6, 86, 147, 0.12)",
                              color: isBlocked ? "#ef4444" : "var(--brand-primary)",
                            }}
                          >
                            {l.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium">{l.resource}</div>
                          {l.resourceId ? (
                            <div className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                              {String(l.resourceId).slice(0, 18)}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {l.ip || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {l.detailsJson ? (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : l.id)}
                              className="text-[11px] font-semibold bg-transparent border-0 cursor-pointer underline"
                              style={{ color: "var(--brand-primary)" }}
                            >
                              {isOpen ? "Hide" : "View"}
                            </button>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>-</span>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={l.id + "-detail"} style={{ borderBottom: "1px solid var(--glass-border)", background: "var(--glass-bg)" }}>
                          <td colSpan={7} className="p-3">
                            <pre
                              className="text-[11px] font-mono overflow-x-auto m-0 p-2.5 rounded-xl"
                              style={{
                                background: "rgba(15, 23, 42, 0.08)",
                                color: "var(--text-primary)",
                              }}
                            >
                              {tryPrettyJson(l.detailsJson)}
                            </pre>
                            {l.userAgent ? (
                              <div className="text-[10px] mt-1.5" style={{ color: "var(--text-muted)" }}>
                                User-Agent: {l.userAgent}
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}