import React, { useEffect, useState } from "react";
import "../styles/academic-scope-panel.css";

const FALLBACK_BRANCHES = [
  "Computer Science & Engineering (BTE Code-1695)",
  "Electrical Engineering (BTE Code-1695)",
  "Electronics & Communication Engineering (BTE Code-1634)",
  "Mechanical Engineering (BTE Code-1634)",
  "Civil Engineering (BTE Code-1695)",
  "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "Mechanical Engineering (Production) (BTE Code-1695)",
];

const SCOPE_LABELS = {
  BRANCH_HOD: "Branch HOD (Own Department)",
  FIRST_YEAR_HOD: "1st-Year Coordinator (All Branches)",
  SUBJECT_TEACHER: "Subject Faculty (Assigned Subjects)",
};

export default function AcademicScopePromotionPanel({ apiBase = "", token, session = "2026-27" }) {
  const [activeTab, setActiveTab] = useState("access");
  const [branches, setBranches] = useState(FALLBACK_BRANCHES);
  const [staffOptions, setStaffOptions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [form, setForm] = useState({
    user_id: "",
    academic_session: session,
    scope_type: "BRANCH_HOD",
    branch_code: FALLBACK_BRANCHES[3],
    year_num: 1,
    semester_num: 1,
  });
  const [promo, setPromo] = useState({
    academic_session: session,
    from_semester: 1,
    branch_code: FALLBACK_BRANCHES[3],
  });
  const [preview, setPreview] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ybOverrides, setYbOverrides] = useState({});

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  async function loadDepartmentsAndStaff() {
    const byId = new Map();

    try {
      const res = await fetch(`${apiBase}/api/departments`, { headers, credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data) ? data : data.departments;
        if (Array.isArray(rows) && rows.length > 0) {
          const names = rows.map((d) => d.name).filter(Boolean);
          if (names.length > 0) setBranches(names);
          for (const d of rows) {
            if (d.hod_user_id) {
              byId.set(String(d.hod_user_id), {
                id: String(d.hod_user_id),
                name: d.hod_name || "HOD",
                meta: d.code || d.name || "Department HOD",
                branch: d.name || "",
              });
            }
          }
        }
      }
    } catch (_) {}

    try {
      const res = await fetch(`${apiBase}/api/admin/users?limit=200`, { headers, credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data) ? data : (data.users || data.data || []);
        for (const u of rows) {
          if (!u?.id) continue;
          const role = String(u.role || "").toLowerCase();
          if (["student", "parent"].includes(role)) continue;
          const id = String(u.id);
          if (!byId.has(id)) {
            byId.set(id, {
              id,
              name: u.full_name || u.name || u.login_id || "Staff",
              meta: u.role || "staff",
              branch: u.department || "",
            });
          }
        }
      }
    } catch (_) {}

    const list = Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
    setStaffOptions(list);
    if (list.length > 0 && !form.user_id) {
      setForm((prev) => ({
        ...prev,
        user_id: list[0].id,
        branch_code: list[0].branch || prev.branch_code,
      }));
    }
  }

  async function loadAssignments() {
    try {
      const res = await fetch(
        `${apiBase}/api/admin/scope/assignments?academic_session=${encodeURIComponent(form.academic_session)}`,
        { headers, credentials: "include" }
      );
      const data = await res.json();
      if (res.ok) setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
    } catch (_) {}
  }

  useEffect(() => {
    loadDepartmentsAndStaff().catch(() => {});
  }, []);

  useEffect(() => {
    loadAssignments().catch(() => {});
  }, [form.academic_session]);

  function userLabel(userId) {
    const found = staffOptions.find((u) => u.id === String(userId));
    return found ? `${found.name} (${found.meta})` : userId;
  }

  function handleUserChange(e) {
    const id = e.target.value;
    const picked = staffOptions.find((u) => u.id === id);
    setForm((prev) => ({
      ...prev,
      user_id: id,
      branch_code: picked?.branch || prev.branch_code,
    }));
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (!form.user_id) return;
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch(`${apiBase}/api/admin/scope/assignments`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          ...form,
          year_num: Number(form.year_num),
          semester_num: Number(form.semester_num),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save access rule");
      setStatusMsg(`Saved access rule #${data.assignment?.id ?? ""}`);
      await loadAssignments();
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(id) {
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch(`${apiBase}/api/admin/scope/assignments/${id}`, {
        method: "DELETE",
        headers,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to revoke access rule");
      setStatusMsg(`Revoked access rule #${id}`);
      await loadAssignments();
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  function toggleYbOverride(studentId, checked) {
    const sid = String(studentId ?? "").trim();
    setYbOverrides((prev) => ({
      ...prev,
      [sid]: {
        student_id: sid,
        override_year_back: Boolean(checked),
        outcome_status: checked ? "PROMOTED" : "DETAINED",
      },
    }));
  }

  async function runPromotion(dryRun) {
    setBusy(true);
    setStatusMsg("");
    try {
      const endpoint = dryRun ? "/api/admin/promotions/preview" : "/api/admin/promotions/execute";
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          academic_session: promo.academic_session,
          from_semester: Number(promo.from_semester),
          branch_code: promo.branch_code,
          backlog_year_back_threshold: 5,
          overrides: Object.values(ybOverrides),
          dry_run: dryRun,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Promotion request failed");
      setPreview(data);
      setStatusMsg(
        dryRun
          ? `Preview ready: ${data.summary?.total_students ?? 0} student(s) matched.`
          : `Promoted: updated ${data.result?.updated ?? 0} student record(s).`
      );
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="asm-scope-panel space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Access Rules &amp; Semester Rollover
          </h2>
          <p className="text-xs opacity-75">
            {activeTab === "access"
              ? "Affects: which branch/cohort records each HOD or staff member can manage in the active session."
              : "Affects: batch semester progression (e.g. Sem 1 -> Sem 2), history records, and audit logs."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {statusMsg && (
            <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3.5 py-1 text-xs font-medium">
              {statusMsg}
            </span>
          )}
          <div className="inline-flex rounded-xl border border-slate-300/70 bg-white/60 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("access")}
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "access"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-white/80"
              }`}
            >
              Access Rules
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("promotion")}
              className={`rounded-lg px-3 py-1.5 transition ${
                activeTab === "promotion"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-700 hover:bg-white/80"
              }`}
            >
              Semester Promotion
            </button>
          </div>
        </div>
      </div>

      {activeTab === "access" ? (
        <div className="space-y-6">
          <form onSubmit={handleAssign} className="grid gap-4 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-4">
              <label className="asm-scope-label">Staff / HOD</label>
              <select
                required
                value={form.user_id}
                onChange={handleUserChange}
                className="asm-scope-input"
              >
                {staffOptions.length === 0 ? (
                  <option value="">No staff loaded yet</option>
                ) : (
                  staffOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.meta}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="lg:col-span-3">
              <label className="asm-scope-label">Access Level</label>
              <select
                value={form.scope_type}
                onChange={(e) => setForm({ ...form, scope_type: e.target.value })}
                className="asm-scope-input"
              >
                <option value="BRANCH_HOD">{SCOPE_LABELS.BRANCH_HOD}</option>
                <option value="FIRST_YEAR_HOD">{SCOPE_LABELS.FIRST_YEAR_HOD}</option>
                <option value="SUBJECT_TEACHER">{SCOPE_LABELS.SUBJECT_TEACHER}</option>
              </select>
            </div>
            <div className="lg:col-span-3">
              <label className="asm-scope-label">Allowed Department</label>
              <select
                value={form.branch_code}
                onChange={(e) => setForm({ ...form, branch_code: e.target.value })}
                className="asm-scope-input"
              >
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <button
                disabled={busy || !form.user_id}
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
              >
                Grant Access
              </button>
            </div>
          </form>

          <div className="asm-scope-table-wrap">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="asm-scope-thead text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Staff / HOD</th>
                  <th className="px-4 py-3">Access Level</th>
                  <th className="px-4 py-3">Allowed Department</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {assignments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm opacity-75">
                      No active access rules for session {form.academic_session}.
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-500/5">
                      <td className="px-4 py-3 font-medium">{a.id}</td>
                      <td className="px-4 py-3">{userLabel(a.user_id)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-slate-500/15 px-2 py-0.5 text-xs font-medium">
                          {SCOPE_LABELS[a.scope_type] || a.scope_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">{a.branch_code || "All Departments"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          disabled={busy}
                          onClick={() => handleRevoke(a.id)}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-500 disabled:opacity-50"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-2">
              <label className="asm-scope-label">Academic Session</label>
              <input
                value={promo.academic_session}
                onChange={(e) => setPromo({ ...promo, academic_session: e.target.value })}
                className="asm-scope-input"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="asm-scope-label">Current Semester</label>
              <input
                type="number"
                min={1}
                max={6}
                value={promo.from_semester}
                onChange={(e) => setPromo({ ...promo, from_semester: e.target.value })}
                className="asm-scope-input"
              />
            </div>
            <div className="lg:col-span-5">
              <label className="asm-scope-label">Branch to Promote</label>
              <select
                value={promo.branch_code}
                onChange={(e) => setPromo({ ...promo, branch_code: e.target.value })}
                className="asm-scope-input"
              >
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2.5 lg:col-span-3">
              <button
                disabled={busy}
                onClick={() => runPromotion(true)}
                className="asm-scope-preview-btn disabled:opacity-50"
              >
                Preview
              </button>
              <button
                disabled={busy || !preview?.dry_run}
                onClick={() => runPromotion(false)}
                className="flex-1 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Execute
              </button>
            </div>
          </div>

          {preview?.summary && (
            <div className="space-y-3">
              <pre className="overflow-x-auto rounded-2xl border border-slate-200/40 bg-slate-950 p-4 text-xs text-emerald-300">
                {JSON.stringify(preview.summary, null, 2)}
              </pre>
              {Array.isArray(preview.items) && preview.items.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-slate-200/40">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/40 opacity-80">
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">Branch</th>
                        <th className="px-3 py-2">Backlogs</th>
                        <th className="px-3 py-2">Transition</th>
                        <th className="px-3 py-2">Outcome</th>
                        <th className="px-3 py-2">YB Override</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.items.map((item) => {
                        const sid = String(item.student_id ?? "").trim();
                        const backCount = Number(item.backlog_count ?? 0);
                        const isYb = Boolean(item.year_back_triggered || backCount >= 5);
                        const ov = ybOverrides[sid];
                        const checked = ov ? Boolean(ov.override_year_back) : false;
                        return (
                          <tr key={sid} className="border-b border-slate-200/20">
                            <td className="px-3 py-2 font-medium">{item.login_id || sid}</td>
                            <td className="px-3 py-2">{item.branch_code || "-"}</td>
                            <td className="px-3 py-2">
                              <span>{backCount}</span>
                              {isYb && <span className="yb-badge ml-2">Year Back (5+)</span>}
                            </td>
                            <td className="px-3 py-2">
                              Sem {item.from_semester} -&gt; {item.to_semester}
                              {item.handoff_to_branch_hod && (
                                <span className="handoff-badge ml-2">Branch HOD Handoff</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {checked ? "PROMOTED (Override)" : item.outcome_status}
                            </td>
                            <td className="px-3 py-2">
                              {isYb ? (
                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => toggleYbOverride(sid, e.target.checked)}
                                  />
                                  <span>Override</span>
                                </label>
                              ) : (
                                <span className="opacity-50">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
