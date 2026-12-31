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
    const res = await fetch(
      `${apiBase}/api/admin/scope/assignments?academic_session=${encodeURIComponent(form.academic_session)}`,
      { headers, credentials: "include" }
    );
    const data = await res.json();
    if (res.ok) setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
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
    <section className="space-y-6 rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl dark:bg-slate-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Academic Scope & Semester Promotion</h2>
        {statusMsg && <span className="text-sm opacity-90">{statusMsg}</span>}
      </div>

      <form onSubmit={handleAssign} className="grid gap-3 md:grid-cols-6">
        <input
          required
          placeholder="Target User UUID"
          value={form.user_id}
          onChange={(e) => setForm({ ...form, user_id: e.target.value })}
          className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm md:col-span-2"
        />
        <select
          value={form.scope_type}
          onChange={(e) => setForm({ ...form, scope_type: e.target.value })}
          className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm"
        >
          <option value="BRANCH_HOD">BRANCH_HOD</option>
          <option value="FIRST_YEAR_HOD">FIRST_YEAR_HOD</option>
          <option value="SUBJECT_TEACHER">SUBJECT_TEACHER</option>
        </select>
        <select
          value={form.branch_code}
          onChange={(e) => setForm({ ...form, branch_code: e.target.value })}
          className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm md:col-span-2"
        >
          {branches.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        <button
          disabled={busy}
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Assign Scope
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/15">
              <th className="py-2">ID</th>
              <th className="py-2">User</th>
              <th className="py-2">Scope</th>
              <th className="py-2">Branch</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id} className="border-b border-white/10">
                <td className="py-2">{a.id}</td>
                <td className="py-2 font-mono text-xs">{a.user_id}</td>
                <td className="py-2">{a.scope_type}</td>
                <td className="py-2">{a.branch_code || "All"}</td>
                <td className="py-2">
                  <button
                    disabled={busy}
                    onClick={() => handleRevoke(a.id)}
                    className="rounded bg-rose-600/80 px-2.5 py-1 text-xs text-white"
                  >
                    Revoke
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t border-white/15 pt-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <input
            value={promo.academic_session}
            onChange={(e) => setPromo({ ...promo, academic_session: e.target.value })}
            className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            max={6}
            value={promo.from_semester}
            onChange={(e) => setPromo({ ...promo, from_semester: e.target.value })}
            className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm"
          />
          <select
            value={promo.branch_code}
            onChange={(e) => setPromo({ ...promo, branch_code: e.target.value })}
            className="rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm"
          >
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() => runPromotion(true)}
              className="flex-1 rounded-lg border border-white/25 px-3 py-2 text-sm"
            >
              Preview
            </button>
            <button
              disabled={busy || !preview?.dry_run}
              onClick={() => runPromotion(false)}
              className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              Execute
            </button>
          </div>
        </div>

        {preview?.summary && (
          <pre className="overflow-x-auto rounded-xl bg-black/30 p-3 text-xs">
            {JSON.stringify(preview.summary, null, 2)}
          </pre>
        )}
      </div>
    </section>
  );
}
