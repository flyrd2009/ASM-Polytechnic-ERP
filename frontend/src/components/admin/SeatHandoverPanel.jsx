import { useEffect, useState } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { useRealtimeSync, notifyLocalTabs } from "../../hooks/useRealtimeSync";

const ROLE_OPTIONS = [
  { value: "faculty", label: "Faculty / HOD" },
  { value: "director", label: "Director" },
  { value: "admissions", label: "Admission Cell" },
  { value: "img", label: "IMG Cell" },
  { value: "tp_cell", label: "T&P Cell" },
  { value: "accounts", label: "Accounts" },
  { value: "library", label: "Library" },
];

const BRANCH_OPTIONS = [
  "Mechanical Engineering (BTE Code-1634)",
  "Electronics & Communication Engineering (BTE Code-1634)",
  "Civil Engineering (BTE Code-1695)",
  "Electrical Engineering (BTE Code-1695)",
  "Computer Science & Engineering (BTE Code-1695)",
  "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "Mechanical Engineering (Production) (BTE Code-1695)",
];

export default function SeatHandoverPanel({ onSuccess }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("handover"); // handover | tenures
  const [tenures, setTenures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [form, setForm] = useState({
    seatCode: "",
    role: "faculty",
    subRole: "hod",
    department: BRANCH_OPTIONS[0],
    fullName: "",
    email: "",
    phone: "",
    reason: "Handover / replacement",
    handoverNotes: "",
    tempPassword: "",
  });

  async function loadTenures() {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/seats/tenures");
      setTenures(Array.isArray(data?.tenures) ? data.tenures : []);
    } catch (e) {
      setErr(getErrorMessage(e, "Could not load seat tenure history."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open && tab === "tenures") loadTenures();
  }, [open, tab]);
  useRealtimeSync(["SeatTenure", "User"], () => {
    if (open && tab === "tenures") loadTenures();
  });

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    setErr("");
    try {
      const payload = {
        ...form,
        seatCode: form.seatCode.trim().toUpperCase(),
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        subRole: form.role === "faculty" && form.subRole ? form.subRole : null,
        department: form.role === "faculty" ? form.department : null,
        tempPassword: form.tempPassword.trim() || null,
      };
      const { data } = await api.post("/admin/seats/handover", payload);
      setMsg(data?.message || "Seat handover completed.");
      notifyLocalTabs(["SeatTenure", "User", "Department"]);
      setForm((p) => ({ ...p, fullName: "", email: "", phone: "", handoverNotes: "", tempPassword: "" }));
      if (typeof onSuccess === "function") onSuccess();
    } catch (e) {
      setErr(getErrorMessage(e, "Handover failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="erp-card p-4 space-y-3 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
            Plug &amp; Play Seat Handover (Audit-Safe Offboard &amp; Re-seat)
          </h2>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Safely archives a resigned holder, preserves all audit logs, and seats the replacement with the same permanent ID (e.g. HOD-1695CS).
          </p>
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="erp-btn erp-btn-secondary erp-btn-sm">
          {open ? "Hide" : "Open Handover Panel"}
        </button>
      </div>

      {open && (
        <div className="space-y-4 pt-2 border-t" style={{ borderColor: "var(--glass-border)" }}>
          <div className="flex gap-2">
            <button type="button" onClick={() => setTab("handover")} className={`erp-btn erp-btn-sm ${tab === "handover" ? "erp-btn-primary" : "erp-btn-secondary"}`}>
              Assign / Replace Seat
            </button>
            <button type="button" onClick={() => setTab("tenures")} className={`erp-btn erp-btn-sm ${tab === "tenures" ? "erp-btn-primary" : "erp-btn-secondary"}`}>
              Tenure History
            </button>
          </div>

          {msg && <div className="erp-alert erp-alert-success" role="status">{msg}</div>}
          {err && <div className="erp-alert erp-alert-danger" role="alert">{err}</div>}

          {tab === "handover" ? (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required className="erp-input" placeholder="Seat / Login ID (e.g. HOD-1695CS)" value={form.seatCode} onChange={(e) => setForm({ ...form, seatCode: e.target.value })} />
              <select className="erp-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              {form.role === "faculty" ? (
                <select className="erp-input" value={form.subRole} onChange={(e) => setForm({ ...form, subRole: e.target.value })}>
                  <option value="hod">HOD (Branch Supreme)</option>
                  <option value="senior_faculty">Senior Faculty</option>
                  <option value="junior_faculty">Junior Faculty</option>
                  <option value="lab_instructor">Lab Instructor</option>
                </select>
              ) : (
                <div />
              )}
              {form.role === "faculty" && (
                <select className="erp-input md:col-span-3" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                  {BRANCH_OPTIONS.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
                </select>
              )}
              <input required className="erp-input" placeholder="Incoming Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              <input required type="email" className="erp-input" placeholder="Incoming Real Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input type="tel" className="erp-input" placeholder="Incoming WhatsApp Mobile" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <input className="erp-input" placeholder="Reason (e.g. Resignation)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              <input className="erp-input" placeholder="Handover Notes (optional)" value={form.handoverNotes} onChange={(e) => setForm({ ...form, handoverNotes: e.target.value })} />
              <input type="password" className="erp-input" placeholder="Temp Password (blank = auto-generate)" value={form.tempPassword} onChange={(e) => setForm({ ...form, tempPassword: e.target.value })} />
              <div className="md:col-span-3">
                <button type="submit" disabled={loading} className="erp-btn erp-btn-primary">
                  {loading ? "Processing..." : "Execute Handover & Notify"}
                </button>
              </div>
            </form>
          ) : (
            <div className="erp-table-container overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="text-left p-2">Seat</th>
                    <th className="text-left p-2">Holder</th>
                    <th className="text-left p-2">Role / Dept</th>
                    <th className="text-left p-2">Status</th>
                    <th className="text-left p-2">Started</th>
                    <th className="text-left p-2">Ended / Reason</th>
                    <th className="text-left p-2">Replaced By</th>
                  </tr>
                </thead>
                <tbody>
                  {tenures.length === 0 ? (
                    <tr><td colSpan={7} className="p-3 text-center" style={{ color: "var(--text-muted)" }}>{loading ? "Loading..." : "No tenure records found."}</td></tr>
                  ) : (
                    tenures.map((t) => (
                      <tr key={t.id} className="border-t" style={{ borderColor: "var(--glass-border)" }}>
                        <td className="p-2 font-mono">{t.seat_code}</td>
                        <td className="p-2">{t.holder_name}</td>
                        <td className="p-2">{t.role}{t.sub_role ? `/${t.sub_role}` : ""} {t.branch_code ? `(${t.branch_code})` : ""}</td>
                        <td className="p-2">{t.status}</td>
                        <td className="p-2">{String(t.started_at || "").slice(0, 10)}</td>
                        <td className="p-2">{t.ended_at ? `${String(t.ended_at).slice(0, 10)} • ${t.end_reason || ""}` : "—"}</td>
                        <td className="p-2">{t.replaced_by_name || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
