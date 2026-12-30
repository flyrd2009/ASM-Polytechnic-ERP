import { useEffect, useState } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { useAuth } from "../context/AuthContext";
import Avatar from "../components/Avatar";
import ActiveSessionsCard from "../components/ActiveSessionsCard";
import SelfCredentialsCard from "../components/SelfCredentialsCard";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const CERT_TYPES = [
  { value: "bonafide", label: "Bonafide Certificate" },
  { value: "transfer_certificate", label: "Transfer Certificate" },
  { value: "migration_certificate", label: "Migration Certificate" },
  { value: "provisional_marksheet", label: "Provisional Marksheet" },
];

export default function MyProfile() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
const { user } = useAuth();
  const role = String(user?.role || "").toLowerCase();
  const isStudent = role === "student";

  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(isStudent);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!isStudent) {
      setStudent(null);
      setError("");
      setLoading(false);
      return;
    }
    load();
  }, [isStudent]);

  async function load() {
    if (!isStudent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get("/students/me");
      setStudent(data.student);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your profile.") || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }

  async function requestCertificate(certType, reason) {
    try {
      await api.post("/students/me/certificate-requests", { certType, reason });
      setMsg("Certificate request submitted.");
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Request failed.") || "Request failed.");
    }
  }

  if (!isStudent) {
    const profileFields = [
      { label: "Full Name", value: user?.fullName },
      { label: "Login ID", value: user?.loginId },
      { label: "Role", value: role ? role.replace(/_/g, " ") : "", capitalize: true },
      { label: "Sub-Role", value: user?.subRole ? String(user.subRole).replace(/_/g, " ") : "", capitalize: true },
      { label: "Employee ID", value: user?.employeeId },
      { label: "Email", value: user?.email },
      { label: "Phone", value: user?.phone },
      { label: "Department", value: user?.department },
      { label: "Designation", value: user?.designation },
      { label: "Account Status", value: user?.status ? String(user.status).replace(/_/g, " ") : "", capitalize: true },
    ].filter((f) => f.value !== undefined && f.value !== null && String(f.value).trim() !== "");

    return (
      <div className="w-full p-6 space-y-6">
      <div className="erp-card p-4 mb-4" data-role-chart="MyProfile">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = [];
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
        <div className="erp-card-elevated p-6">
          <div className="flex items-center gap-4 mb-5">
            <Avatar photoUrl={user?.photoUrl} name={user?.fullName} size="w-20 h-20" text="text-2xl" />
            <div>
              <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>My Profile</h1>
              <p className="text-sm mt-1 capitalize" style={{ color: "var(--text-secondary)" }}>
                {[user?.loginId, role ? role.replace(/_/g, " ") : ""].filter(Boolean).join(" \u2022 ")}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 text-sm w-full">
            {profileFields.map((field) => (
              <div key={field.label} className="flex flex-col gap-1">
                <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                  {field.label}
                </dt>
                <dd
                  className={`font-medium ${field.capitalize ? "capitalize" : ""}`}
                  style={{ color: "var(--text-primary)" }}
                >
                  {field.value}
                </dd>
              </div>
            ))}
          </div>
        </div>
        <SelfCredentialsCard />
      <ActiveSessionsCard />
      </div>
    );
  }

  if (loading) return <div className="p-6 flex items-center justify-center min-h-[300px]" style={{ color: 'var(--text-muted)' }}>Loading...</div>;
  if (error) return (
    <div className="p-6 text-sm erp-alert erp-alert-danger" role="alert" style={{ color: 'var(--danger-text)' }}>
      <span className="erp-alert-icon">⚠</span>
      <div className="erp-alert-content">
        <div className="erp-alert-message">{error}</div>
      </div>
    </div>
  );

  if (!student) return (
    <div className="space-y-6">
      <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>No student profile found for this account yet.</div>
      <SelfCredentialsCard />
      <ActiveSessionsCard />
    </div>
  );

  return (
    <div className="w-full p-6 space-y-6">
      {/* Profile Header Card */}
      <div className="erp-card-elevated p-6">
        <div className="flex items-center gap-4 mb-5">
          <Avatar photoUrl={user?.photoUrl} name={user?.fullName} size="w-20 h-20" text="text-2xl" />
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>My Profile</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{user?.loginId} • {user?.role}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 text-sm w-full">
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Enrollment No.</dt>
            <dd className="font-medium" style={{ color: 'var(--text-primary)' }}>{student.enrollmentNo}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Branch</dt>
            <dd className="font-medium" style={{ color: 'var(--text-primary)' }}>{student.branch}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Batch Year</dt>
            <dd className="font-medium" style={{ color: 'var(--text-primary)' }}>{student.batchYear}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Current Semester</dt>
            <dd className="font-medium" style={{ color: 'var(--text-primary)' }}>{student.currentSemester}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Status</dt>
            <dd className="font-medium capitalize" style={{ color: 'var(--text-primary)' }}>{student.admissionStatus?.replace("_", " ")}</dd>
          </div>
        </div>
      </div>

      {/* Success/Error Messages */}
      {msg && (
        <div className={`erp-alert ${msg.includes("failed") ? "erp-alert-danger" : "erp-alert-success"}`} role="alert">
          <span className="erp-alert-icon">{msg.includes("failed") ? "⚠" : "✓"}</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{msg}</div>
          </div>
        </div>
      )}

      {/* Documents Section */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <span className="stat-icon-backdrop blue">📄</span>
          Documents
        </h2>
        {student.StudentDocuments?.length ? (
          <div className="erp-table-container" role="grid">
            <table className="erp-table">
              <thead>
                <tr>
                  <th scope="col">File Name</th>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {student.StudentDocuments.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium" style={{ color: 'var(--text-primary)' }}>{d.fileName}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{d.docType.replace(/_/g, " ")}</td>
                    <td>
                      <span className={`erp-badge ${d.verified ? "erp-badge-success" : "erp-badge-warning"}`}>
                        {d.verified ? "Verified" : "Pending"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">📁</div>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No documents on file yet.</p>
          </div>
        )}
      </div>

      {/* Certificate Requests Section */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-5 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <span className="stat-icon-backdrop amber">📜</span>
          Certificate Requests
        </h2>

        <CertificateRequestForm onSubmit={requestCertificate} />

        {student.CertificateRequests?.length > 0 && (
          <div className="mt-6 pt-6" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
            <h3 className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>Your Requests</h3>
            <div className="erp-table-container" role="grid">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th scope="col">Certificate Type</th>
                    <th scope="col">Status</th>
                    <th scope="col">Requested</th>
                  </tr>
                </thead>
                <tbody>
                  {student.CertificateRequests.map((r) => (
                    <tr key={r.id}>
                      <td className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {CERT_TYPES.find((c) => c.value === r.certType)?.label || r.certType}
                      </td>
                      <td>
                        <span className={`erp-badge ${getStatusBadgeClass(r.status)}`}>
                          {r.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="text-sm" style={{ color: 'var(--text-secondary)' }}>{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      <SelfCredentialsCard />
      <ActiveSessionsCard />
    </div>
  );
}

function getStatusBadgeClass(status) {
  switch (status) {
    case "approved":
    case "completed":
      return "erp-badge-success";
    case "pending":
    case "processing":
      return "erp-badge-warning";
    case "rejected":
    case "failed":
      return "erp-badge-danger";
    default:
      return "erp-badge-primary";
  }
}

function CertificateRequestForm({ onSubmit }) {
  const [certType, setCertType] = useState(CERT_TYPES[0].value);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(certType, reason);
      setReason("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="erp-card-outlined p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-1">
          <label htmlFor="cert-type" className="erp-label required">Certificate Type</label>
          <select
            id="cert-type"
            value={certType}
            onChange={(e) => setCertType(e.target.value)}
            className="glass-input"
            disabled={submitting}
          >
            {CERT_TYPES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="cert-reason" className="erp-label">Reason (optional)</label>
          <input
            id="cert-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Applying for higher education, visa, etc."
            className="glass-input"
            disabled={submitting}
          />
        </div>
      </div>
      <div className="flex justify-end pt-2" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
        <button type="submit" disabled={submitting} className="erp-btn erp-btn-primary" aria-busy={submitting}>
          {submitting ? "Submitting..." : "Request Certificate"}
        </button>
      </div>
    </form>
  );
}
