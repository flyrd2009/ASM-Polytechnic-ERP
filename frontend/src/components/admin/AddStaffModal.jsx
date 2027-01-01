import { useState, useEffect, useMemo } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { ASM_BRANCHES } from "../../constants/branches";
import { notifyLocalTabs } from "../../hooks/useRealtimeSync";

const STAFF_META_KEY = "asm_erp_staff_meta";

export const STAFF_DEPARTMENTS = [
  ...ASM_BRANCHES.map((b) => b?.name || String(b)),
  "Applied Sciences & Humanities",
  "Accounts & Finance",
  "Administration",
  "Library",
];

const EMPLOYMENT_TYPES = ["Permanent", "Contract", "Guest Faculty"];
const CATEGORIES = ["GEN", "OBC", "SC", "ST"];

function readStaffStore() {
  try {
    return JSON.parse(localStorage.getItem(STAFF_META_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveStaffMeta(loginId, email, meta) {
  try {
    const store = readStaffStore();
    if (loginId) store[String(loginId).trim().toLowerCase()] = meta;
    if (email) store[String(email).trim().toLowerCase()] = meta;
    localStorage.setItem(STAFF_META_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

function dbFirstMerge(legacy, record) {
  if (!legacy) return record;
  const merged = { ...legacy };
  for (const [k, v] of Object.entries(record || {})) {
    if (v !== null && v !== undefined && v !== "") {
      merged[k] = v;
    } else if (!(k in merged)) {
      merged[k] = v;
    }
  }
  return merged;
}

export function mergeStaffMeta(user) {
  if (!user) return user;
  const store = readStaffStore();
  const keys = [user.loginId, user.email].filter(Boolean);
  for (const k of keys) {
    const found = store[String(k).trim().toLowerCase()];
    if (found) return dbFirstMerge(found, user);
  }
  return user;
}

export function generateLoginId(role, department, existingCount = 0, form) {
  const facId = formatFacultyLoginId({ role, department, joiningDate: form?.joiningDate, existingUsers: form?.existingUsers || [] });
  if (facId) return facId;
  const year = String(new Date().getFullYear()).slice(-2);
  let code = "1695GN";
  if (role === "accounts") {
    code = "1695AC";
  } else if (role === "admin") {
    code = "1695AD";
  } else {
    const matched = ASM_BRANCHES.find((b) => (b?.name || String(b)) === department);
    if (matched?.code) code = matched.code;
  }
  const seq = String(existingCount + 1).padStart(3, "0");
  return `EMP${year}-${code}-${seq}`;
}


function getFacultyBranchCode(deptOrBranch) {
  const s = String(deptOrBranch || "").toUpperCase();
  if (s.includes("CSE") || s.includes("COMPUTER") || /\bCS\b/.test(s)) return "CS";
  if (s.includes("MECH") || /\bME\b/.test(s)) return "ME";
  if (s.includes("ELEC") && s.includes("ENG") || /\bEE\b/.test(s)) return "EE";
  if (s.includes("CIVIL") || /\bCE\b/.test(s)) return "CE";
  if (s.includes("ELECTRON") || s.includes("ECE") || /\bEC\b/.test(s)) return "EC";
  if (/\bIT\b|INFO/.test(s)) return "IT";
  const m = s.match(/\b(CS|ME|EE|CE|EC|IT)\b/);
  return m ? m[1] : "CS";
}

function formatFacultyLoginId({ role, department, branch, joiningDate, existingUsers = [] }) {
  const r = String(role || "").toLowerCase();
  if (!r.includes("faculty") && r !== "teacher") return null;
  const d = joiningDate ? new Date(joiningDate) : new Date();
  const yy = String(Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear()).slice(-2);
  const code = getFacultyBranchCode(department || branch);
  const prefix = `${yy}ASM${code}FA`;
  const used = new Set(
    (Array.isArray(existingUsers) ? existingUsers : [])
      .map((u) => String(u?.loginId || u?.login_id || "").toUpperCase())
  );
  for (let n = 1; n <= 99; n++) {
    const id = `${prefix}${String(n).padStart(2, "0")}`;
    if (!used.has(id)) return id;
  }
  return `${prefix}99`;
}

export default function AddStaffModal({
  isOpen = true,
  existingUsers = [],
  onClose,
  onCreated,
}) {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [role, setRole] = useState("faculty");
  const [department, setDepartment] = useState(STAFF_DEPARTMENTS[0] || "Administration");
  const [loginId, setLoginId] = useState(() =>
    generateLoginId("faculty", STAFF_DEPARTMENTS[0], existingUsers.length)
  );
  const [fullName, setFullName] = useState("");
  const [designation, setDesignation] = useState("Lecturer");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [qualification, setQualification] = useState("");
  const [employmentType, setEmploymentType] = useState("Permanent");
  const [category, setCategory] = useState("GEN");
  const [joiningDate, setJoiningDate] = useState(todayStr);
  const [address, setAddress] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [error, setError] = useState("");
  const [createdInfo, setCreatedInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !submitting) onClose?.();
    }
    const prevOverflow = document.body.style.overflow; document.body.style.overflow = "hidden"; window.addEventListener("keydown", onKeyDown); return () => { window.removeEventListener("keydown", onKeyDown); document.body.style.overflow = prevOverflow; };
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  function handleRoleChange(nextRole) {
    setRole(nextRole);
    const nextDept =
      nextRole === "accounts"
        ? "Accounts & Finance"
        : nextRole === "library"
        ? "Library"
        : nextRole === "admin"
        ? "Administration"
        : STAFF_DEPARTMENTS[0] || "Computer Science & Engineering";
    setDepartment(nextDept);
    setDesignation(
      nextRole === "accounts"
        ? "Accountant"
        : nextRole === "library"
        ? "Librarian"
        : nextRole === "admin"
        ? "ERP Administrator"
        : "Lecturer"
    );
    const roleCount = existingUsers.filter((u) => String(u.role || "").toLowerCase() === nextRole).length;
    setLoginId(formatFacultyLoginId({ role: nextRole, department: nextDept, joiningDate, existingUsers }) || generateLoginId(nextRole, nextDept, roleCount));
  }

  function handleDepartmentChange(nextDept) {
    setDepartment(nextDept);
    if (role === "faculty") {
      const roleCount = existingUsers.filter((u) => String(u.role || "").toLowerCase() === role).length;
      setLoginId(formatFacultyLoginId({ role, department: nextDept, joiningDate, existingUsers }) || generateLoginId(role, nextDept, roleCount));
    }
  }

  function handleRegenerateId() {
    const rand = Math.floor(10 + Math.random() * 89);
    const base = generateLoginId(role, department, existingUsers.length);
    setLoginId(formatFacultyLoginId({ role, department, joiningDate, existingUsers }) || `${base}${rand}`);
  }

  function resetForAnother() {
    setReviewMode(false);
    setCreatedInfo(null);
    setCopied(false);
    setFullName("");
    setEmail("");
    setPhone("");
    setQualification("");
    setAddress("");
    setError("");
    setLoginId(formatFacultyLoginId({ role, department, joiningDate, existingUsers }) || generateLoginId(role, department, existingUsers.length + 1));
  }

  async function handleCopyCredentials() {
    if (!createdInfo) return;
    const text = `ASM Polytechnic ERP Login\nLogin ID: ${createdInfo.loginId}\nEmail: ${createdInfo.email}\nRole: ${createdInfo.role}${createdInfo.tempPassword ? `\nTemp Password: ${createdInfo.tempPassword}` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!reviewMode) {
      const cleanId = loginId.trim();
      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanId || !cleanName || !cleanEmail) {
        setError("Login ID, Full Name, and Email are required.");
        return;
      }
      setError("");
      setReviewMode(true);
      return;
    }
    setError("");

    const cleanId = loginId.trim();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, "");

    if (!cleanId || !cleanName || !cleanEmail) {
      setError("Login ID, Full Name, and Email are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (cleanPhone && cleanPhone.length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        loginId: cleanId,
        fullName: cleanName,
        role,
        email: cleanEmail,
        phone: cleanPhone,
        designation: designation.trim(),
        department: department.trim(),
        qualification: qualification.trim(),
        employmentType,
        category,
        joiningDate,
        address: address.trim(),
      };

      const { data } = await api.post("/admin/users", payload);

      const meta = {
        designation: designation.trim(),
        department: department.trim(),
        qualification: qualification.trim(),
        employmentType,
        category,
        joiningDate,
        address: address.trim(),
      };
      saveStaffMeta(cleanId, cleanEmail, meta);

      const tempPassword = data?.tempPassword || data?.temporaryPassword || "";
      const info = {
        loginId: cleanId,
        fullName: cleanName,
        email: cleanEmail,
        role,
        department,
        designation,
        tempPassword,
        user: data?.user || null,
      };
      setCreatedInfo(info);

      try {
        notifyLocalTabs("User");
      } catch {
        // ignore if realtime helper unavailable
      }

      const summaryMsg = `${role.toUpperCase()} account created for ${cleanName} (ID: ${cleanId})${tempPassword ? ` | Temp Password: ${tempPassword}` : ""}`;
      onCreated?.(data?.user || null, summaryMsg);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create staff / faculty account."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="erp-modal-backdrop" style={{ overflowY: "auto" }}
      onClick={() => !submitting && onClose?.()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="erp-modal" style={{ maxWidth: "680px", width: "100%", maxHeight: "calc(100vh - 32px)", display: "flex", flexDirection: "column", overflow: "hidden" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Add Staff / Faculty</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Create Faculty, Accounts, Library, or Admin portal account using Login ID
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            className="erp-modal-close"
            aria-label="Close modal"
          >×</button>
        </div>

        {createdInfo ? (
          <>
            <div className="erp-modal-body space-y-2.5" style={{ overflowY: "auto", flex: "1 1 auto", minHeight: 0, padding: "14px 20px 96px", scrollPaddingBottom: "96px" }}>
              <div className="erp-alert erp-alert-info">
                <span>OK</span>
                <div>
                  The {createdInfo.role.toUpperCase()} account for <strong>{createdInfo.fullName}</strong> has been created successfully.
                </div>
              </div>

              <div
                className="p-4 rounded-xl border space-y-2 text-sm"
                style={{ borderColor: "var(--glass-surface-border)" }}
              >
                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--text-muted)" }}>Login ID:</span>
                  <span className="font-mono font-semibold">{createdInfo.loginId}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--text-muted)" }}>Email:</span>
                  <span className="font-mono text-xs">{createdInfo.email}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--text-muted)" }}>Role / Dept:</span>
                  <span className="capitalize">
                    {createdInfo.role} - {createdInfo.department}
                  </span>
                </div>
                {createdInfo.tempPassword ? (
                  <div className="flex justify-between gap-2 pt-2 border-t" style={{ borderColor: "var(--glass-surface-border)" }}>
                    <span style={{ color: "var(--text-muted)" }}>Temporary Password:</span>
                    <span className="font-mono font-bold" style={{ color: "var(--brand-primary)" }}>
                      {createdInfo.tempPassword}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs pt-1" style={{ color: "var(--text-muted)" }}>
                    The login password has been sent via email, or you can use Reset Password from the Users list.
                  </div>
                )}
              </div>
            </div>

            <div className="erp-modal-footer flex-wrap justify-between" style={{ position: "sticky", bottom: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", padding: "12px 20px", flexShrink: 0, background: "var(--glass-bg-strong, #ffffff)", borderTop: "1px solid var(--glass-border, rgba(0,0,0,0.12))", zIndex: 20 }}>
              <button
                type="button"
                onClick={handleCopyCredentials}
                className="erp-btn erp-btn-secondary erp-btn-sm"
              >
                {copied ? "Copied!" : "Copy Credentials"}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetForAnother}
                  className="erp-btn erp-btn-secondary erp-btn-sm"
                >
                  + Add Another Staff
                </button>
                <button
                  type="button"
                  onClick={() => onClose?.()}
                  className="erp-btn erp-btn-primary erp-btn-sm"
                >
                  Done
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0 }}>
            <div className="erp-modal-body space-y-2.5" style={{overflowY: "auto", flex: "1 1 auto", minHeight: 0, padding: "14px 20px", paddingBottom: "88px"}}>
              {error && (
                <div className="erp-alert erp-alert-danger" role="alert">
                  <span>!</span>
                  <div>{error}</div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="erp-label">Role *</label>
                  <select
                    value={role}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="glass-input"
                  >
                    <option value="faculty">Faculty / Teacher</option>
                    <option value="accounts">Accounts Staff</option>
                  <option value="library">Library Staff (Librarian)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="erp-label">Department / Branch *</label>
                  <select
                    value={department}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="glass-input"
                  >
                    {STAFF_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Login ID *</label>
                  <div className="flex gap-2">
                    <input
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="e.g., EMP26-1695CS-001"
                      className="glass-input font-mono flex-1"
                      required
                    />
                    <button
                      type="button"
                      onClick={handleRegenerateId}
                      className="erp-btn erp-btn-secondary erp-btn-sm shrink-0"
                      title="Generate new Login ID"
                    >
                      Auto
                    </button>
                  </div>
                </div>

                <div>
                  <label className="erp-label">Full Name *</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Sandeep Tiwari"
                    className="glass-input"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Email *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="glass-input"
                    required
                  />
                </div>

                <div>
                  <label className="erp-label">Mobile Number *</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    placeholder="10-digit mobile number"
                    className="glass-input font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="erp-label">Designation</label>
                  <input
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="HOD / Lecturer / Lab Instructor"
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="erp-label">Qualification</label>
                  <input
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="M.Tech / B.Tech / M.Com"
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="erp-label">Employment Type</label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="glass-input"
                  >
                    {EMPLOYMENT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="erp-label">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="glass-input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="erp-label">Joining Date</label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="erp-label">Address (Optional)</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Mathura, UP" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.form?.requestSubmit?.(); } }} className="glass-input"
                  />
                </div>
              </div>

              {reviewMode && (
  <div className="p-4 rounded-xl border space-y-2.5 text-xs mb-4" style={{ borderColor: "var(--brand-primary, #2563eb)", background: "var(--glass-card-bg, rgba(255,255,255,0.96))", color: "var(--text-primary, #0f172a)" }}>
    <div className="flex items-center justify-between">
      <span className="font-semibold text-sm">Review & Confirm Account Details</span>
      <button type="button" onClick={() => setReviewMode(false)} className="underline font-medium">Edit Fields</button>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      <div><span style={{ color: "var(--text-muted)" }}>Role:</span> <strong>{role}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Login ID:</span> <strong className="font-mono">{loginId}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Full Name:</span> <strong>{fullName || "-"}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Department:</span> <strong>{department || "-"}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Email:</span> <strong>{email || "-"}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Mobile:</span> <strong>{phone || "-"}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Designation:</span> <strong>{designation || "-"}</strong></div>
      <div><span style={{ color: "var(--text-muted)" }}>Joining Date:</span> <strong>{joiningDate || "-"}</strong></div>
    </div>
  </div>
)}
<div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Note: The backend automatically generates a temporary password and displays it here to copy after submission.
              </div>
            </div>

            <div className="erp-modal-footer" style={{ position: "sticky", bottom: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", padding: "12px 20px", flexShrink: 0, background: "var(--glass-bg-strong, #ffffff)", borderTop: "1px solid var(--glass-border, rgba(0,0,0,0.12))", zIndex: 20 }}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => onClose?.()}
                className="erp-btn erp-btn-secondary erp-btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="erp-btn erp-btn-primary erp-btn-sm"
              >
                {submitting ? "Creating..." : reviewMode ? "Confirm & Create Account" : "Review & Confirm"}
              </button>
            </div>
          </form>
      )}
      </div>
    </div>
  );
}