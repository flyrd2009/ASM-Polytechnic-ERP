import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api/client";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";

export default function EnrollmentForm() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { token } = useParams();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    branch: "",
    year: "",
    fatherName: "",
    department: "",
    designation: "",
    qualification: "",
  });

  useEffect(() => {
    api.get(`/enrollment/form/${token}`)
      .then((res) => setMeta(res.data))
      .catch((err) => setError(err?.response?.data?.error || "Invalid or expired link."))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await api.post(`/enrollment/form/${token}/submit`, form);
      setSubmitted(true);
    } catch (err) {
      setError(err?.response?.data?.error || "Submission failed.");
    }
  }

  if (loading) return <div className="p-8 text-center">Loading enrollment form...</div>;
  if (error && !meta) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (submitted || meta?.status !== "invited") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
      <div className="erp-card p-8 max-w-md w-full text-center">
          <h2 className="text-xl font-bold mb-2">Form Submitted</h2>
          <p className="opacity-80">Your details have been sent to the Admin for review and approval. You will receive your Login ID and temporary password on your email and WhatsApp once approved.</p>
        </div>
      </div>
    );
  }

  const isStudent = meta.role === "student";

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="erp-card p-8 max-w-lg w-full space-y-4">
        <h1 className="text-2xl font-bold">
          {isStudent ? "Student Enrollment Form" : "Staff / Faculty Onboarding Form"}
        </h1>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <input className="erp-input w-full" placeholder="Full Name *" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className="erp-input w-full" type="email" placeholder="email@example.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="erp-input w-full" placeholder="Phone / WhatsApp Number *" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />

        {isStudent ? (
          <>
            <input className="erp-input w-full" placeholder="Branch (e.g. CSE, ME, EE)" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />
            <input className="erp-input w-full" placeholder="Year / Semester" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            <input className="erp-input w-full" placeholder="Father's Name" value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
          </>
        ) : (
          <>
            <input className="erp-input w-full" placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            <input className="erp-input w-full" placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            <input className="erp-input w-full" placeholder="Highest Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
          </>
        )}

        <button type="submit" className="erp-btn erp-btn-primary w-full">
          Submit for Admin Approval
        </button>
      </form>
    </div>
  );
}