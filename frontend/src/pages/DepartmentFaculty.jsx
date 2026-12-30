import React, { useEffect, useState } from "react";
import SearchFilterBar from "../components/SearchFilterBar";
import api from "../api/client";
import { useRoleScope } from "../hooks/useRoleScope";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

export default function DepartmentFaculty() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
const [searchQuery, setSearchQuery] = useState("");
  const { user, isHod, isAdmin, branch } = useRoleScope();
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [messageText, setMessageText] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const canAccess = isHod || isAdmin;

  useEffect(() => {
    let active = true;
    async function load() {
      if (!canAccess) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await api.get("/faculty-hod/team", {
          params: branch ? { branch } : undefined,
        });
        if (!active) return;
        const rows = Array.isArray(res.data?.faculty) ? res.data.faculty : [];
        setFaculty(rows);
        if (rows.length && !selectedId) setSelectedId(rows[0].id);
      } catch (err) {
        if (!active) return;
        setError(err?.response?.data?.error || "Unable to load department faculty.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [canAccess, branch]);

  async function handleSend(e) {
    e.preventDefault();
    setStatusMsg("");
    setError("");
    if (!selectedId || !messageText.trim()) return;
    try {
      await api.post("/faculty-hod/message", {
        recipientId: selectedId,
        body: messageText.trim(),
      });
      setMessageText("");
      setStatusMsg("Message sent to assigned department faculty.");
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to send message.");
    }
  }

  if (!canAccess) {
    return (
      <div className="erp-card p-6">
      <div className="erp-card p-4 mb-4" data-role-chart="DepartmentFaculty">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = Array.isArray(faculty) ? faculty : [];
          if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>Waiting for live records...</p>;
          const bucketSize = Math.max(1, Math.ceil(rows.length / 6));
          const pts = [];
          for (let i = 0; i < rows.length && pts.length < 6; i += bucketSize) {
            const slice = rows.slice(i, i + bucketSize);
            const numeric = slice
              .map((r) => Number(r?.marksObtained ?? r?.marks ?? r?.score ?? r?.amount ?? NaN))
              .filter((n) => Number.isFinite(n));
            const val = numeric.length
              ? Math.round(numeric.reduce((a, b) => a + b, 0) / numeric.length)
              : slice.length;
            pts.push({ label: `#${i + 1}`, value: val });
          }
          return <ErpTrendChart points={pts} />;
        })()}
      </div>
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search departmentfaculty..." className="mb-3" />
        <h2 className="text-lg font-semibold">Department Faculty</h2>
        <p className="text-sm text-slate-600 mt-1">
          Only your department HOD can view assigned faculty details for {branch || "your branch"}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="erp-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Department Faculty — {branch || user?.branch || "Assigned"}</h1>
          <p className="text-sm text-slate-600">
            View faculty assigned to your branch and send direct department messages.
          </p>
        </div>
        <span className="erp-badge erp-badge-secondary">HOD Scoped</span>
      </div>

      {error && <div className="erp-card p-4 text-sm text-red-600">{error}</div>}
      {statusMsg && <div className="erp-card p-4 text-sm text-emerald-700">{statusMsg}</div>}

      {loading ? (
        <div className="erp-card p-6 text-sm text-slate-600">Loading assigned faculty...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 erp-card p-4 space-y-3">
            {faculty.length === 0 ? (
              <p className="text-sm text-slate-600">No faculty records found for this branch.</p>
            ) : (
              faculty.map((member) => (
                <div
                  key={member.id}
                  onClick={() => setSelectedId(member.id)}
                  className={`p-4 rounded-xl border cursor-pointer flex items-center justify-between ${
                    selectedId === member.id ? "border-blue-500 bg-blue-50/40" : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="font-semibold">
                      {member.name} {member.is_hod ? <span className="erp-badge ml-2">HOD</span> : null}
                    </div>
                    <div className="text-xs text-slate-600">
                      {member.email || "No email"} {member.phone ? `• ${member.phone}` : ""}
                    </div>
                  </div>
                  <span className="text-xs text-slate-500">{member.branch}</span>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="erp-card p-5 space-y-3">
            <h2 className="font-semibold">Message Assigned Faculty</h2>
            <select
              className="erp-input w-full"
              value={selectedId || ""}
              onChange={(e) => setSelectedId(Number(e.target.value))}
            >
              {faculty.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <textarea
              rows={4}
              className="erp-input w-full"
              placeholder="Write a department note or instruction..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
            />
            <button type="submit" className="erp-btn erp-btn-primary w-full" disabled={!selectedId || !messageText.trim()}>
              Send Message
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
