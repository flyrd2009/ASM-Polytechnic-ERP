import SearchFilterBar from "../components/SearchFilterBar";
import { useEffect, useState, useCallback } from "react";
import { useFeedback } from "../components/FeedbackProvider";
import { useParams, Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import Avatar from "../components/Avatar";
import PhotoUploader from "../components/PhotoUploader";
import AvailabilityHint from "../components/AvailabilityHint";

import { ASM_BRANCH_NAMES as BRANCHES } from "../constants/branches";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
import { getLockedFacultyBranch } from "../utils/branchScope";
const STATUSES = ["active", "on_leave", "graduated", "dropped_out"];
const DOC_TYPES = ["10th_certificate", "12th_certificate", "transfer_certificate", "id_proof", "photo", "other"];

export default function ManageStudent() {
  const lockedFacultyBranch = getLockedFacultyBranch(typeof user !== "undefined" ? user : null);
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
const [searchQuery, setSearchQuery] = useState("");
  const { studentId } = useParams();
  const { user: currentUser } = useAuth();
  const { confirmDialog } = useFeedback();
  const isAdmin = currentUser?.role === "admin";

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const [accountForm, setAccountForm] = useState(null);
  const [academicForm, setAcademicForm] = useState(null);
  const [taken, setTaken] = useState({});
  const mark = (field) => (available) => setTaken((t) => ({ ...t, [field]: available === false }));
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingAcademic, setSavingAcademic] = useState(false);

  const [newDoc, setNewDoc] = useState({ docType: DOC_TYPES[0], fileName: "", fileUrl: "" });
  const [addingDoc, setAddingDoc] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/students/${studentId}`);
      setStudent(data.student);
      setAccountForm({
        fullName: data.student.User?.fullName || "",
        loginId: data.student.User?.loginId || "",
        email: data.student.User?.email || "",
        phone: data.student.User?.phone || "",
      });
      setAcademicForm({
        enrollmentNo: data.student.enrollmentNo,
        branch: data.student.branch,
        batchYear: data.student.batchYear,
        currentSemester: data.student.currentSemester,
        admissionStatus: data.student.admissionStatus,
      });
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load student.") || "Could not load student.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveAccount() {
    setSavingAccount(true);
    setMsg("");
    try {
      const { data } = await api.patch(`/admin/users/${student.User.id}`, accountForm);
      setMsg(data.message);
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Could not save account details.") || "Could not save account details.");
    } finally {
      setSavingAccount(false);
    }
  }

  async function saveAcademic() {
    setSavingAcademic(true);
    setMsg("");
    try {
      await api.patch(`/students/${studentId}`, academicForm);
      setMsg("Academic profile updated.");
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Could not save academic profile.") || "Could not save academic profile.");
    } finally {
      setSavingAcademic(false);
    }
  }

  async function handleResetPassword() {
    if (!(await confirmDialog({ title: "Please Confirm", message: `Force a password reset for ${student.User.fullName} on next login?`, confirmText: "Confirm", danger: false }))) return;
    try {
      const { data } = await api.post(`/admin/users/${student.User.id}/reset-password`);
      setMsg(`${data.message} Temp password: ${data.tempPassword}`);
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Action failed.") || "Action failed.");
    }
  }

  async function handleUnlock() {
    if (!(await confirmDialog({ title: "Please Confirm", message: `Unlock ${student.User.fullName}'s account?`, confirmText: "Confirm", danger: false }))) return;
    try {
      const { data } = await api.post(`/admin/users/${student.User.id}/unlock`);
      setMsg(`${data.message} Temp password: ${data.tempPassword}`);
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Action failed.") || "Action failed.");
    }
  }

  async function handleStatus(status) {
    const verb = status === "disabled" ? "disable" : "enable";
    if (!(await confirmDialog({ title: "Please Confirm", message: `${verb === "disable" ? "Disable" : "Enable"} this account?`, confirmText: "Confirm", danger: true }))) return;
    try {
      const { data } = await api.patch(`/admin/users/${student.User.id}/status`, { status });
      setMsg(data.message);
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Action failed.") || "Action failed.");
    }
  }

  async function handleAddDocument(e) {
    e.preventDefault();
    if (!newDoc.fileName) return;
    setAddingDoc(true);
    try {
      await api.post(`/students/${studentId}/documents`, newDoc);
      setNewDoc({ docType: DOC_TYPES[0], fileName: "", fileUrl: "" });
      setMsg("Document added.");
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Could not add document.") || "Could not add document.");
    } finally {
      setAddingDoc(false);
    }
  }

  async function verifyDoc(docId, verified) {
    try {
      await api.patch(`/students/documents/${docId}/verify`, { verified });
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Update failed.") || "Update failed.");
    }
  }

  async function updateCertRequest(requestId, status) {
    try {
      await api.patch(`/students/certificate-requests/${requestId}`, { status });
      setMsg(`Request marked ${status.replace("_", " ")}.`);
      load();
    } catch (err) {
      setMsg(getErrorMessage(err, "Update failed.") || "Update failed.");
    }
  }

  if (loading) return <div className="p-6" style={{ color: 'var(--text-muted)' }}>Loading...</div>;
  if (error) return (
    <div className="p-6 erp-alert erp-alert-danger" role="alert" style={{ color: 'var(--danger-text)' }}>
      <div className="erp-card p-4 mb-4" data-role-chart="ManageStudent">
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search managestudent..." className="mb-3" />
      <span className="erp-alert-icon">⚠</span>
      <div className="erp-alert-content">
        <div className="erp-alert-message">{error}</div>
      </div>
    </div>
  );

  const isLocked = student.User?.status === "locked";
  const isDisabled = student.User?.status === "disabled";

  return (
    <div className="max-w-3xl p-6 space-y-6">
      <Link to="/students" className="text-sm hover:underline" style={{ color: 'var(--brand-primary)' }}>&larr; Back to students</Link>

      {/* Photo + identity header */}
      <div className="erp-card-elevated p-6 flex items-center gap-4">
        <Avatar photoUrl={student.User?.photoUrl} name={accountForm.fullName} size="w-16 h-16" text="text-xl" />
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{accountForm.fullName}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {student.enrollmentNo} · {accountForm.loginId} · {accountForm.email}
          </p>
          <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full erp-badge ${
            student.User?.status === "active" ? "erp-badge-success" :
            isLocked ? "erp-badge-warning" : "erp-badge-neutral"
          }`}>
            {student.User?.status}
          </span>
        </div>
      </div>

      {msg && (
        <div className={`erp-alert ${msg.includes("failed") ? "erp-alert-danger" : "erp-alert-success"}`} role="alert">
          <span className="erp-alert-icon">{msg.includes("failed") ? "⚠" : "✓"}</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{msg}</div>
          </div>
        </div>
      )}

      {/* Account identity + password/lock actions — admin only */}
      {isAdmin && (
        <div className="erp-card p-6">
          <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Account & Login</h2>
          <div className="grid grid-cols-2 gap-4 text-sm mb-4">
            <label className="flex flex-col gap-1">
              <span className="erp-label">Full Name</span>
              <input value={accountForm.fullName} onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                className="glass-input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="erp-label">Login ID</span>
              <input value={accountForm.loginId} onChange={(e) => setAccountForm({ ...accountForm, loginId: e.target.value })}
                className="glass-input" />
              <AvailabilityHint field="loginId" value={accountForm.loginId} original={student.User?.loginId} excludeUserId={student.User?.id} onResult={mark("loginId")} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="erp-label">Email</span>
              <input type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                className="glass-input" />
              <AvailabilityHint field="email" value={accountForm.email} original={student.User?.email} excludeUserId={student.User?.id} onResult={mark("email")} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="erp-label">Phone</span>
              <input value={accountForm.phone} onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                className="glass-input" />
              <AvailabilityHint field="phone" value={accountForm.phone} original={student.User?.phone} excludeUserId={student.User?.id} onResult={mark("phone")} />
            </label>
          </div>
          <button onClick={saveAccount} disabled={savingAccount || taken.loginId || taken.email || taken.phone}
            className="erp-btn erp-btn-primary" style={{ color: 'white' }}>
            {savingAccount ? "Saving..." : "Save account details"}
          </button>

          <div className="flex flex-wrap gap-2 mt-4 pt-4" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
            {isLocked && (
              <button onClick={handleUnlock} className="erp-btn erp-btn-ghost erp-btn-sm">Unlock account</button>
            )}
            <button onClick={handleResetPassword} className="erp-btn erp-btn-ghost erp-btn-sm">Force password reset</button>
            {isDisabled ? (
              <button onClick={() => handleStatus("active")} className="erp-btn erp-btn-ghost erp-btn-sm" style={{ color: 'var(--success-text)', borderColor: 'var(--success-border)' }}>Enable account</button>
            ) : (
              <button onClick={() => handleStatus("disabled")} className="erp-btn erp-btn-ghost erp-btn-sm" style={{ color: 'var(--danger-text)', borderColor: 'var(--danger-border)' }}>Disable account</button>
            )}
          </div>
        </div>
      )}

      {/* Profile photo — admin or faculty */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Profile Photo</h2>
        <PhotoUploader
          endpoint={`/students/${studentId}/photo`}
          currentUrl={student.User?.photoUrl}
          name={accountForm.fullName}
          onUploaded={(url) => setStudent((st) => ({ ...st, User: { ...st.User, photoUrl: url } }))}
        />
      </div>

      {/* Academic profile */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Academic Profile</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <label className="flex flex-col gap-1">
            <span className="erp-label">Enrollment No.</span>
            <input value={academicForm.enrollmentNo} onChange={(e) => setAcademicForm({ ...academicForm, enrollmentNo: e.target.value })}
              className="glass-input" />
            <AvailabilityHint field="enrollmentNo" value={academicForm.enrollmentNo} original={student.enrollmentNo} excludeStudentId={studentId} onResult={mark("enrollmentNo")} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="erp-label">Batch Year</span>
            <input type="number" value={academicForm.batchYear} onChange={(e) => setAcademicForm({ ...academicForm, batchYear: Number(e.target.value) })}
              className="glass-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="erp-label">Branch</span>
            {!lockedFacultyBranch && (<select value={academicForm.branch} onChange={(e) => setAcademicForm({ ...academicForm, branch: e.target.value })}
              className="glass-input">
              <option value="">Select Branch</option>
              {BRANCHES.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
            </select>)}
          </label>
          <label className="flex flex-col gap-1">
            <span className="erp-label">Semester</span>
            <input type="number" min="1" max="8" value={academicForm.currentSemester}
              onChange={(e) => setAcademicForm({ ...academicForm, currentSemester: Number(e.target.value) })}
              className="glass-input" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="erp-label">Status</span>
            <select value={academicForm.admissionStatus} onChange={(e) => setAcademicForm({ ...academicForm, admissionStatus: e.target.value })}
              className="glass-input">
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
            </select>
          </label>
        </div>
        <button onClick={saveAcademic} disabled={savingAcademic || taken.enrollmentNo}
          className="mt-4 btn erp-btn-primary" style={{ color: 'white' }}>
          {savingAcademic ? "Saving..." : "Save academic profile"}
        </button>
      </div>

      {/* Documents */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Documents</h2>
        {student.StudentDocuments?.length ? (
          <ul className="text-sm space-y-2 mb-4">
            {student.StudentDocuments.map((d) => (
              <li key={d.id} className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--glass-surface-border)', paddingBottom: '0.5rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{d.fileName} <span style={{ color: 'var(--text-muted)' }}>({d.docType.replace(/_/g, " ")})</span></span>
                <button
                  onClick={() => verifyDoc(d.id, !d.verified)}
                  className={`text-xs px-2 py-0.5 rounded-full erp-badge ${d.verified ? "erp-badge-success" : "erp-badge-warning"}`}
                >
                  {d.verified ? "Verified" : "Mark verified"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>No documents on file.</p>
        )}

        <form onSubmit={handleAddDocument} className="flex flex-wrap gap-2 items-end" style={{ borderTop: '1px solid var(--glass-surface-border)', paddingTop: '1rem' }}>
          <label className="flex flex-col gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Type
            <select value={newDoc.docType} onChange={(e) => setNewDoc({ ...newDoc, docType: e.target.value })}
              className="glass-input text-sm">
              {DOC_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs flex-1 min-w-[140px]" style={{ color: 'var(--text-muted)' }}>
            File name
            <input required value={newDoc.fileName} onChange={(e) => setNewDoc({ ...newDoc, fileName: e.target.value })}
              placeholder="e.g. birth_certificate.pdf"
              className="glass-input text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs flex-1 min-w-[140px]" style={{ color: 'var(--text-muted)' }}>
            Link (optional)
            <input value={newDoc.fileUrl} onChange={(e) => setNewDoc({ ...newDoc, fileUrl: e.target.value })}
              placeholder="https://..."
              className="glass-input text-sm" />
          </label>
          <button type="submit" disabled={addingDoc}
            className="erp-btn erp-btn-primary erp-btn-sm" style={{ color: 'white' }}>
            {addingDoc ? "Adding..." : "Add"}
          </button>
        </form>
      </div>

      {/* Certificate requests */}
      <div className="erp-card p-6">
        <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Certificate Requests</h2>
        {student.CertificateRequests?.length ? (
          <ul className="text-sm space-y-2">
            {student.CertificateRequests.map((r) => (
              <li key={r.id} className="flex justify-between items-center" style={{ borderBottom: '1px solid var(--glass-surface-border)', paddingBottom: '0.5rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{r.certType.replace(/_/g, " ")} <span style={{ color: 'var(--text-muted)' }}>— {r.status.replace("_", " ")}</span></span>
                {r.status === "pending" && (
                  <div className="space-x-2">
                    <button onClick={() => updateCertRequest(r.id, "approved")} className="text-xs hover:underline" style={{ color: 'var(--success-text)' }}>Approve</button>
                    <button onClick={() => updateCertRequest(r.id, "rejected")} className="text-xs hover:underline" style={{ color: 'var(--danger-text)' }}>Reject</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No requests yet.</p>
        )}
      </div>
    </div>
  );
}
