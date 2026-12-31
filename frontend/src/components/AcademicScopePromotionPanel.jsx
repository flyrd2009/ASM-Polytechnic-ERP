import React, { useEffect, useState } from "react";

const FALLBACK_BRANCHES = [
  "Computer Science & Engineering (BTE Code-1695)",
  "Electrical Engineering (BTE Code-1695)",
  "Electronics & Communication Engineering (BTE Code-1634)",
  "Mechanical Engineering (BTE Code-1634)",
  "Civil Engineering (BTE Code-1695)",
  "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "Mechanical Engineering (Production) (BTE Code-1695)",
];

const inputClass =
  "w-full rounded-xl border border-slate-300/80 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/15 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-400";

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";

export default function AcademicScopePromotionPanel({ apiBase = "", token, session = "2026-27" }) {
  const [branches, setBranches] = useState(FALLBACK_BRANCHES);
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

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  async function loadDepartments() {
    try {
      const res = await fetch(`${apiBase}/api/departments`, { headers, credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      const rows = Array.isArray(data) ? data : data.departments;
      if (Array.isArray(rows) && rows.length > 0) {
        const names = rows.map((d) => d.name).filter(Boolean);
        if (names.length > 0) setBranches(names);
      }
    } catch (_) {}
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
    loadDepartments().catch(() => {});
  }, []);

  useEffect(() => {
    loadAssignments().catch(() => {});
  }, [form.academic_session]);

  async function handleAssign(e) {
    e.preventDefault();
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
      if (!res.ok) throw new Error(data.error || "Failed to save assignment");
      setStatusMsg(`Saved scope assignment #${data.assignment?.id ?? ""}`);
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
      if (!res.ok) throw new Error("Failed to revoke assignment");
      setStatusMsg(`Revoked assignment #${id}`);
      await loadAssignments();
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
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
          dry_run: dryRun,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Promotion request failed");
      setPreview(data);
      setStatusMsg(
        dryRun
          ? `Dry-run ready: ${data.summary?.total_students ?? 0} student(s) matched.`
          : `Executed: updated ${data.result?.updated ?? 0} student record(s).`
      );
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6 rounded-3xl border border-slate-200/80 bg-white/75 p-6 text-slate-900 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/10">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Academic Scope &amp; Semester Promotion
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage RBAC scope assignments and preview/execute semester promotions using exact BTE department names.
          </p>
        </div>
        {statusMsg && (
          <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
            {statusMsg}
          </span>
        )}
      </div>

      <form onSubmit={handleAssign} className="grid gap-4 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <label className={labelClass}>Target User UUID</label>
          <input
            required
            placeholder="e.g. 2dfa7863-f15a-423d-802e-94d2e6de1aba"
            value={form.user_id}
            onChange={(e) => setForm({ ...form, user_id: e.target.value })}
            className={inputClass}
          />
        </div>
        <div className="lg:col-span-2">
          <label className={labelClass}>Scope Type</label>
          <select
            value={form.scope_type}
            onChange={(e) => setForm({ ...form, scope_type: e.target.value })}
            className={inputClass}
          >
            <option value="BRANCH_HOD">BRANCH_HOD</option>
            <option value="FIRST_YEAR_HOD">FIRST_YEAR_HOD</option>
            <option value="SUBJECT_TEACHER">SUBJECT_TEACHER</option>
          </select>
        </div>
        <div className="lg:col-span-4">
          <label className={labelClass}>Department / Branch</label>
          <select
            value={form.branch_code}
            onChange={(e) => setForm({ ...form, branch_code: e.target.value })}
            className={inputClass}
          >
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <button
            disabled={busy}
            type="submit"
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
          >
            Assign Scope
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200/80 bg-slate-100/90 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-300">
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Branch</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
            {assignments.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  No active scope assignments for session {form.academic_session}.
                </td>
              </tr>
            ) : (
              assignments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                  <td className="px-4 py-3 font-medium">{a.id}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">{a.user_id}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-xs font-medium dark:bg-white/10">
                      {a.scope_type}
                    </span>
                  </td>
                  <td className="px-4 py-3">{a.branch_code || "All Branches"}</td>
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

      <div className="space-y-4 border-t border-slate-200/80 pt-5 dark:border-white/10">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-2">
            <label className={labelClass}>Academic Session</label>
            <input
              value={promo.academic_session}
              onChange={(e) => setPromo({ ...promo, academic_session: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="lg:col-span-2">
            <label className={labelClass}>From Semester</label>
            <input
              type="number"
              min={1}
              max={6}
              value={promo.from_semester}
              onChange={(e) => setPromo({ ...promo, from_semester: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="lg:col-span-5">
            <label className={labelClass}>Target Branch</label>
            <select
              value={promo.branch_code}
              onChange={(e) => setPromo({ ...promo, branch_code: e.target.value })}
              className={inputClass}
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
              className="flex-1 rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
            >
              Preview
            </button>
            <button
              disabled={busy || !preview?.dry_run}
              onClick={() => runPromotion(false)}
              className="flex-1 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Execute
            </button>
          </div>
        </div>

        {preview?.summary && (
          <pre className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-950 p-4 text-xs text-emerald-300 dark:border-white/10">
            {JSON.stringify(preview.summary, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
}
