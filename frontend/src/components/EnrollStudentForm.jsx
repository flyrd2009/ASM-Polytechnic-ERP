import { useState, useEffect, useRef } from "react";
import { normalizeId, isValidEnrollmentNo, isValidRollNo } from "../utils/enrollmentValidator";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";

export { ASM_BRANCHES };

const CATEGORIES = ["GEN", "OBC", "SC", "ST"];
const RESIDENCE_TYPES = ["Day Scholar", "Hosteller"];
const PARENT_RELATIONS = ["Father", "Mother", "Guardian", "Other"];
const REG_STORAGE_KEY = "asm_erp_student_registration_meta";

function readMetaStore() {
  try {
    return JSON.parse(localStorage.getItem(REG_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveMetaRecord(key, meta) {
  if (!key) return;
  try {
    const store = readMetaStore();
    store[String(key).toLowerCase()] = meta;
    localStorage.setItem(REG_STORAGE_KEY, JSON.stringify(store));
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

export function mergeStudentRegistrationMeta(student) {
  if (!student) return student;
  const store = readMetaStore();
  const lookupKeys = [
    student.enrollmentNo,
    student.studentCode,
    student.studentId,
    student.User?.loginId,
    student.loginId,
  ].filter(Boolean);

  let matchedMeta = null;
  for (const k of lookupKeys) {
    if (store[String(k).toLowerCase()]) {
      matchedMeta = store[String(k).toLowerCase()];
      break;
    }
  }

  return matchedMeta ? dbFirstMerge(matchedMeta, student) : student;
}

function deriveBranchCode(branchName) {
  const raw = String(branchName || "GEN").toUpperCase();
  if (raw.includes("CS") || raw.includes("COMPUTER")) return "CS";
  if (raw.includes("ME") || raw.includes("MECHANICAL")) return "ME";
  if (raw.includes("EE") || raw.includes("ELECTRICAL")) return "EE";
  if (raw.includes("EC") || raw.includes("ELECTRONICS")) return "EC";
  if (raw.includes("CE") || raw.includes("CIVIL")) return "CE";
  if (raw.includes("IT") || raw.includes("INFORMATION")) return "IT";
  return raw.match(/\b(CS|ME|EE|EC|CE|IT)\b/)?.[1] || raw.replace(/[^A-Z]/g, "").slice(0, 2) || "GEN";
}

function swapBranchInStudentId(currentId, nextBranch, fallbackYear, fallbackSerial) {
  const code = deriveBranchCode(nextBranch);
  const norm = normalizeId(currentId);
  const match = norm.match(/^(\d{2}ASM)[A-Z]{2,6}(\d+)$/);
  if (match) return `${match[1]}${code}${match[2]}`;
  return generateStudentId(nextBranch, 0, fallbackYear, fallbackSerial);
}



export function generateStudentId(branchName, existingCount = 0, batchYearInput = null, rollNoInput = null) {
  const yy = String(batchYearInput ?? new Date().getFullYear()).replace(/\D/g, "").slice(-2).padStart(2, "0");
  const branchCode = deriveBranchCode(branchName);
  const rawSerial = String(rollNoInput ?? (existingCount + 1)).replace(/\D/g, "") || "1";
  const serial = rawSerial.padStart(3, "0");
  return normalizeId(`${yy}ASM${branchCode}${serial}`);
}

export default function EnrollStudentForm({
  isOpen = true,
  existingStudents = [],
  onEnrolled,
  onClose,
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const photoInputRef = useRef(null);

  const [form, setForm] = useState(() => {
    const initialBranch = ASM_BRANCHES[0].name;
    const branchCount = (existingStudents || []).filter((s) => s.branch === initialBranch).length;
    const initialStudentId = generateStudentId(initialBranch, branchCount);
    return {
      registrationDate: todayStr,
      studentId: initialStudentId,
      fullName: "",
      fatherName: "",
      branch: initialBranch,
      year: "1st Year",
      currentSemester: 1,
      enrollmentNo: "",
      category: "GEN",
      permanentAddress: "",
      permanentPin: "",
      sameAsPermanent: false,
      communicationAddress: "",
      communicationPin: "",
      phone: "",
      guardianPhone: "",
      email: "",
      residenceType: "Day Scholar",
      course: "Diploma in Engineering",
      batch: "2026-2029",
      promotionSem: "1st",
      undertakingAccepted: true,

      // Merged Parent Enrollment Fields
      enrollParent: true,
      parentLoginId: `P-${initialStudentId}`,
      parentFullName: "",
      parentRelation: "Father",
      parentPhone: "",
    altMobileSelf: "",
    altMobileParent: "",
      parentAlternatePhone: "",
      parentEmail: "",
      parentOccupation: "",
      parentNameSynced: true,
      parentPhoneSynced: true,
    };
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [studentIdManual, setStudentIdManual] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [isPreviewFrozen, setIsPreviewFrozen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [mailWarning, setMailWarning] = useState("");

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  function handleBranchChange(newBranch) {
    const branchCount = (existingStudents || []).filter((s) => s.branch === newBranch).length;
    const generatedId = generateStudentId(newBranch, branchCount);
    setForm((prev) => {
      const nextStudentId = studentIdManual ? prev.studentId : generatedId;
      const nextParentLoginId = prev.enrollParent && (!prev.parentLoginId || prev.parentLoginId.startsWith("P-"))
        ? `P-${nextStudentId}`
        : prev.parentLoginId;
      return {
        ...prev,
        branch: newBranch,
        studentId: nextStudentId,
        parentLoginId: nextParentLoginId,
      };
    });
  }

  function handleRegenerateId() {
    const branchCount = (existingStudents || []).filter((s) => s.branch === form.branch).length;
    const newStudentId = generateStudentId(form.branch, branchCount);
    setForm((prev) => ({
      ...prev,
      studentId: newStudentId,
      parentLoginId: `P-${newStudentId}`,
    }));
  }

  function handleSameAddressToggle(checked) {
    setForm((prev) => ({
      ...prev,
      sameAsPermanent: checked,
      communicationAddress: checked ? prev.permanentAddress : prev.communicationAddress,
      communicationPin: checked ? prev.permanentPin : prev.communicationPin,
    }));
  }

  function handlePhotoPick(e) {
    setError("");
    setMailWarning("");
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Photo must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }

    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function jumpToValidationTab(tabIdx, message) {
    setIsPreviewFrozen(false);
    setActiveTab(tabIdx);
    setError(message);
  }
  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.fullName.trim() || !form.fatherName.trim()) {
      jumpToValidationTab(0, "Student Name and Father's Name are required.");
      return;
    }
    if (!/^\d{6}$/.test(form.permanentPin.trim())) {
      jumpToValidationTab(1, "Please enter a valid 6-digit Permanent PIN code.");
      return;
    }
    const commPin = form.sameAsPermanent ? form.permanentPin.trim() : form.communicationPin.trim();
    if (!/^\d{6}$/.test(commPin)) {
      jumpToValidationTab(1, "Please enter a valid 6-digit Communication PIN code.");
      return;
    }
    if (!form.undertakingAccepted) {
      jumpToValidationTab(3, "Please confirm the student undertaking declaration.");
      return;
    }

    const effectiveParentName = (
      form.parentNameSynced ? form.fatherName : form.parentFullName
    ).trim();
    const effectiveParentPhone = (
      form.parentPhoneSynced ? form.guardianPhone : form.parentPhone
    ).trim();

    if (form.enrollParent) {
      if (!effectiveParentName) {
        jumpToValidationTab(2, "Parent Full Name is required for Parent Portal enrollment.");
        return;
      }
      if (!effectiveParentPhone || effectiveParentPhone.replace(/\D/g, "").length < 7) {
        jumpToValidationTab(2, "Valid Parent Mobile Number is required for Parent Portal enrollment.");
        return;
      }
      if (!form.parentLoginId.trim()) {
        jumpToValidationTab(2, "Parent Login ID is required.");
        return;
      }
    }

    setSubmitting(true);

    const finalCommAddress = form.sameAsPermanent
      ? form.permanentAddress.trim()
      : form.communicationAddress.trim();
    const normStudentId = normalizeId(form.studentId);
    const effectiveEnrollmentNo = normalizeId(form.enrollmentNo);
    if (!isValidRollNo(normStudentId)) {
      jumpToValidationTab(0, "Student ID / Login ID must match (YY)ASM(Branch)number, e.g. 26ASMME001.");
      return;
    }
    if (!isValidEnrollmentNo(effectiveEnrollmentNo)) {
      jumpToValidationTab(0, "Enrollment No must match E(YY)(BranchCode)(CollegeCode)(000XX|0000X), e.g. E25169535500025.");
      return;
    }
    const batchYearNum = Number(String(form.batch).split("-")[0]) || 2026;

    const metaRecord = {
      studentId: form.studentId,
      fatherName: form.fatherName.trim(),
      year: form.year,
      yearSem: `${form.year} / Sem ${form.currentSemester}`,
      category: form.category,
      permanentAddress: form.permanentAddress.trim(),
      permanentPin: form.permanentPin.trim(),
      communicationAddress: finalCommAddress,
      communicationPin: commPin,
      residenceType: form.residenceType,
      course: form.course,
      batch: form.batch,
      promotionSem: form.promotionSem,
      registrationDate: form.registrationDate,
      parentLoginId: form.enrollParent ? form.parentLoginId.trim() : "",
    };

    saveMetaRecord(effectiveEnrollmentNo, metaRecord);
    saveMetaRecord(form.studentId, metaRecord);

    const enrolledObject = {
      ...metaRecord,
      id: `local-${Date.now()}`,
      enrollmentNo: effectiveEnrollmentNo,
      branch: form.branch,
      batchYear: batchYearNum,
      currentSemester: Number(form.currentSemester),
      admissionStatus: "active",
      guardianName: effectiveParentName || form.fatherName.trim(),
      guardianPhone: effectiveParentPhone || form.guardianPhone.trim(),
      address: form.permanentAddress.trim(),
      User: {
        fullName: form.fullName.trim(),
        loginId: form.studentId,
        email: form.email.trim(),
        phone: form.phone.trim(),
        photoUrl: photoPreview || null,
      },
    };

    try {
      // 1. Create Student User + Student Profile
      const userPayload = {
        loginId: form.studentId,
        email: form.email.trim(),
        fullName: form.fullName.trim(),
        role: "student",
        phone: form.phone.trim(),
        studentProfile: {
          enrollmentNo: effectiveEnrollmentNo,
          studentCode: form.studentId,
          branch: form.branch,
          batchYear: batchYearNum,
          currentSemester: Number(form.currentSemester),
          guardianName: effectiveParentName || form.fatherName.trim(),
          guardianPhone: effectiveParentPhone || form.guardianPhone.trim(),
          address: form.permanentAddress.trim(),
          fatherName: form.fatherName.trim(),
          yearLabel: form.year,
          yearSem: form.year + " / Sem " + form.currentSemester,
          category: form.category,
          permanentAddress: form.permanentAddress.trim(),
          permanentPin: form.permanentPin.trim(),
          communicationAddress: finalCommAddress,
          communicationPin: commPin,
          residenceType: form.residenceType,
          course: form.course,
          batch: form.batch,
          promotionSem: form.promotionSem,
          registrationDate: form.registrationDate,
          parentLoginId: form.enrollParent ? form.parentLoginId.trim() : "",
        },
      };

      const { data } = await api.post("/admin/users", userPayload);
      if (data?.mailSent === false || data?.mailError) {
        setMailWarning(data?.mailError || "Account created, but email delivery failed. Copy the temporary credentials manually.");
      }
      const createdUserId = data?.user?.id || data?.userId;
      let createdStudentProfileId = data?.student?.id || data?.studentProfile?.id || null;

      if (createdUserId) enrolledObject.User.id = createdUserId;

      // Resolve student profile UUID if not returned directly from /admin/users
      if (!createdStudentProfileId) {
        try {
          const listRes = await api.get("/students", {
            params: { search: effectiveEnrollmentNo },
          });
          const matchedStudent = (listRes?.data?.students || []).find(
            (st) =>
              st.enrollmentNo === effectiveEnrollmentNo ||
              st.User?.id === createdUserId
          );
          if (matchedStudent?.id) {
            createdStudentProfileId = matchedStudent.id;
          }
        } catch {
          // ignore lookup failure
        }
      }

      if (createdStudentProfileId) {
        enrolledObject.id = createdStudentProfileId;
      }

      // 2. Upload Student Photo if picked
      if (photoFile && createdUserId) {
        try {
          const formData = new FormData();
          formData.append("photo", photoFile);
          const photoRes = await api.post(`/admin/users/${createdUserId}/photo`, formData);
          if (photoRes?.data?.photoUrl) {
            enrolledObject.User.photoUrl = photoRes.data.photoUrl;
          }
        } catch {
          // photo upload failure shouldn't block completed enrollment
        }
      }

      // 3. Automatically Enroll & Link Parent Account in the Same Flow
      let parentSummary = "";
      if (form.enrollParent) {
        try {
          const parentPayload = {
            fullName: effectiveParentName,
            phone: effectiveParentPhone,
            email: form.parentEmail.trim(),
            alternatePhone: form.parentAlternatePhone.trim(),
            address: form.permanentAddress.trim(),
            occupation: form.parentOccupation.trim(),
            relationToStudent: form.parentRelation,
            loginId: form.parentLoginId.trim(),
            studentIds: createdStudentProfileId ? [createdStudentProfileId] : [],
          };
          const parentRes = await api.post("/parents", parentPayload);
      if (parentRes?.data?.mailSent === false || parentRes?.data?.mailError) {
        setMailWarning((prev) => prev || parentRes?.data?.mailError || "Parent account created, but email delivery failed. Copy parent credentials manually.");
      }
          const parentTemp = parentRes?.data?.tempPassword
            ? ` (Temp PW: ${parentRes.data.tempPassword})`
            : "";
          parentSummary = ` | Parent ID: ${form.parentLoginId.trim()}${parentTemp}`;
        } catch (parentErr) {
          const parentErrMsg =
            getErrorMessage(parentErr, "Parent account could not be linked automatically.") ||
            "Parent account could not be linked automatically.";
          parentSummary = ` | Parent Note: ${parentErrMsg}`;
        }
      }

      const studentTemp = data?.tempPassword ? ` (Temp PW: ${data.tempPassword})` : "";
      onEnrolled?.(
        enrolledObject,
        `Enrolled ${form.fullName.trim()} — Student ID: ${form.studentId}${studentTemp}${parentSummary}`
      );
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, "Could not enroll student.") || "Could not enroll student.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="erp-modal-backdrop"
      onClick={() => !submitting && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="enroll-student-modal-title"
    >
      <div
        className="erp-modal"
        style={{ maxWidth: "980px", width: "100%" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Popup Header */}
        <div className="erp-modal-header">
          <div>
            <h2 id="enroll-student-modal-title" className="erp-modal-title">
              Provisional / Student &amp; Parent Enrollment (Session 2026-27)
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Complete registration form to enroll student and create linked parent portal credentials together
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            className="erp-modal-close"
            aria-label="Close enrollment popup"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Popup Body */}
        <div className="erp-modal-body space-y-6">
          {/* Auto-Adjusting Enrolled Student Profile Card */}
          {false && (
<div
            className="erp-card-elevated p-5 transition-all duration-200"
            style={{
              width: "100%",
              height: "auto",
              border: "1px solid var(--glass-border-strong)",
            }}
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div
                onClick={() => photoInputRef.current?.click()}
                className="w-24 h-28 rounded-xl flex-shrink-0 overflow-hidden flex flex-col items-center justify-center cursor-pointer"
                style={{
                  background: "var(--glass-input-bg)",
                  border: "1.5px dashed var(--brand-primary)",
                }}
                title="Click to upload student photo"
              >
                {photoPreview ? (
                  <img src={photoPreview} alt="Student" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center px-2">
                    <span className="text-xl block">📷</span>
                    <span className="text-[11px] font-medium block mt-1" style={{ color: "var(--text-muted)" }}>
                      Upload Photo
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 w-full space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="erp-badge erp-badge-primary">Student ID: {form.studentId}</span>
                      {form.enrollParent && (
                        <span className="erp-badge erp-badge-success">Parent ID: {form.parentLoginId}</span>
                      )}
                      <span className="erp-badge erp-badge-info">{form.residenceType}</span>
                      <span className="erp-badge erp-badge-secondary">{form.category}</span>
                    </div>
                    <h3
                      className="text-lg font-bold mt-1.5 break-words"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {form.fullName.trim() || "New Student Profile Preview"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleRegenerateId}
                    className="erp-btn erp-btn-secondary erp-btn-sm"
                  >
                    Regenerate IDs
                  </button>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs pt-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <div className="min-w-0 break-words">
                    <span className="font-semibold">Father&apos;s Name:</span> {form.fatherName || "—"}
                  </div>
                  <div className="min-w-0 break-words">
                    <span className="font-semibold">Branch:</span> {form.branch}
                  </div>
                  <div className="min-w-0 break-words">
                    <span className="font-semibold">Year / Sem:</span> {form.year} / Sem {form.currentSemester}
                  </div>
                  <div className="min-w-0 break-words">
                    <span className="font-semibold">Mobile:</span> {form.phone || "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
)}

          {/* Official ASM Polytechnic Form (Account Section Excluded) */}
          <form id="asm-enroll-student-form" onSubmit={handleSubmit} className="space-y-6">
        {/* ENROLL_WIZARD_TABS */}
        <div className="flex flex-wrap gap-2 pb-3 border-b" style={{ borderColor: "var(--glass-surface-border)" }} role="tablist">
          {["Identity & ID", "Address & Contact", "Parent Portal", "Undertaking", "Preview & Confirm"].map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={activeTab === idx}
              onClick={() => { setError(""); setActiveTab(idx); }}
              className={"erp-btn text-xs " + (activeTab === idx ? "erp-btn-primary" : "erp-btn-secondary")}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>
        {isPreviewFrozen && (
          <div className="erp-alert erp-alert-info text-xs">
            Preview frozen — all fields are locked for verification. Click <strong>Edit Details</strong> to unlock or <strong>Enroll Student &amp; Parent</strong> to submit.
          </div>
        )}
        {mailWarning && (
          <div className="erp-alert erp-alert-warning text-xs">
            {mailWarning}
          </div>
        )}
        <fieldset disabled={isPreviewFrozen || submitting} className="space-y-6 border-0 p-0 m-0 min-w-0">
        {/* ENROLL_PREVIEW_SUMMARY */}
        {activeTab === 4 && (
          <div className="erp-card p-4 space-y-2 text-xs" style={{ borderColor: "var(--glass-surface-border)" }}>
            <div className="font-semibold text-sm">Enrollment Summary Preview</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div><strong>Student / Login ID:</strong> {form.studentId || "—"}</div>
              <div><strong>Date of Enrollment:</strong> {form.registrationDate || "—"}</div>
              <div><strong>Student Name:</strong> {form.fullName || "—"}</div>
              <div><strong>Branch:</strong> {form.branch || "—"}</div>
              <div><strong>Semester:</strong> {form.semester || "—"}</div>
              <div><strong>Self Mobile:</strong> {form.phone || "—"}{form.altMobileSelf ? ` (Alt: ${form.altMobileSelf})` : ""}</div>
              <div><strong>Parent Login ID:</strong> {form.enrollParent ? (form.parentLoginId || "—") : "Not enabled"}</div>
              <div><strong>Parent Mobile:</strong> {form.parentPhone || "—"}{form.altMobileParent ? ` (Alt: ${form.altMobileParent})` : ""}</div>
            </div>
          </div>
        )}
            <div className="text-left space-y-0.5">
              <div className="flex items-start justify-start gap-4 w-full -mt-1">
                <img src="/logo.png" alt="ASM Polytechnic" className="w-auto object-contain w-24 h-24 sm:w-28 sm:h-28 shrink-0 object-contain shrink-0 -mt-1" />
                <div>
                  <h3 className="font-bold  font-bold text-[26px] sm:text-[32px] leading-tight tracking-tight" style={{ color: "var(--text-primary)" }}>
                    ASM POLYTECHNIC, MATHURA (1695)
                  </h3>
                  <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    A UNIT OF B.S.A. COLLEGE OF ENGG. &amp; TECH., MATHURA
                  </p>
                  <p className="text-[11px] italic" style={{ color: "var(--text-muted)" }}>
                    (Estd. &amp; Governed by : Shri Agrawal Shiksha Mandal (Regd.), Mathura)
                  </p>
                </div>
              </div>
              <div className="pt-2">
                <div className="mt-3 pt-2.5 flex items-center justify-center sm:justify-center" style={{ borderTop: "1px solid var(--glass-surface-border)" }}>  <span className="inline-flex items-center px-3.5 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase" style={{ background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.22)", color: "var(--brand-primary, #1d4ed8)" }}>PROVISIONAL / REGISTRATION FORM (SESSION-2026-27)
                </span></div>
              </div>
            </div>

            {/* Student Details + Photo Upload */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center" style={{ display: activeTab === 0 ? undefined : "none" }}>
              {/* Left-Side Photo Upload Box */}
              <div className="lg:col-span-3 lg:order-first flex flex-col items-center">
                <div
                  onClick={() => photoInputRef.current?.click()}
                  className="w-36 h-44 rounded-xl flex flex-col items-center justify-center overflow-hidden cursor-pointer"
                  style={{
                    background: "var(--glass-input-bg)",
                    border: "2px solid var(--glass-input-border)",
                  }}
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center p-3">
                      <span className="text-2xl block mb-1">🖼️</span>
                      <span className="text-xs font-semibold block" style={{ color: "var(--text-secondary)" }}>
                        Photo
                      </span>
                      <span className="text-[11px] block mt-1" style={{ color: "var(--text-muted)" }}>
                        JPG, PNG or WebP (Max 2 MB)
                      </span>
                    </div>
                  )}
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoPick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="erp-btn erp-btn-secondary erp-btn-sm mt-2.5"
                >
                  {photoPreview ? "Change Photo" : "Upload Photo"}
                </button>
              </div>

              <div className="lg:col-span-9 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="erp-label">Student ID / Login ID</label>
                    <input
                      type="text"
                      value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value.toUpperCase() })}
                      
                      className="glass-input font-mono font-semibold"
                      style={{ background: "var(--page-bg-secondary)" }}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-date" className="erp-label">
                      Date of Enrollment
                    </label>
                    <input
                      id="reg-date"
                      type="date"
                      value={form.registrationDate}
                      onChange={(e) => setForm({ ...form, registrationDate: e.target.value })}
                      className="glass-input"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="student-name" className="erp-label">
                      Name of Student *
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Enter full name of student"
                      className="glass-input"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="father-name" className="erp-label">
                      Father&apos;s Name *
                    </label>
                    <input
                      id="father-name"
                      type="text"
                      value={form.fatherName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          fatherName: val,
                          parentFullName: prev.parentNameSynced ? val : prev.parentFullName,
                        }));
                      }}
                      placeholder="Enter father's name"
                      className="glass-input"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="student-branch" className="erp-label">
                      Branch *
                    </label>
                    <select
                      id="student-branch"
                      value={form.branch}
                      onChange={(e) => handleBranchChange(e.target.value)}
                      className="glass-input"
                    >
                      <option value="">Select Branch</option>
                      {ASM_BRANCHES.map((b) => (
                        <option key={b.code} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="student-year" className="erp-label">
                      Year *
                    </label>
                    <select
                      id="student-year"
                      value={form.year}
                      onChange={(e) => setForm({ ...form, year: e.target.value })}
                      className="glass-input"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="student-sem" className="erp-label">
                      Semester *
                    </label>
                    <select
                      id="student-sem"
                      value={form.currentSemester}
                      onChange={(e) => setForm({ ...form, currentSemester: Number(e.target.value) })}
                      className="glass-input"
                    >
                      {[1, 2, 3, 4, 5, 6].map((sem) => (
                        <option key={sem} value={sem}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="enrollment-no" className="erp-label">
                      Enrollment No.
                    </label>
                    <input
                      id="enrollment-no"
                      type="text"
                      value={form.enrollmentNo}
                      onChange={(e) => setForm({ ...form, enrollmentNo: e.target.value })}
                      placeholder="Leave blank if provisional"
                      className="glass-input font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="student-category" className="erp-label">
                      Category (GEN / OBC / SC / ST) *
                    </label>
                    <select
                      id="student-category"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="glass-input"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Addresses */}
            <div className="space-y-4 pt-3" style={{ display: activeTab === 1 ? undefined : "none",  borderTop: "1px solid var(--glass-surface-border)"  }}>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-9">
                  <label htmlFor="perm-address" className="erp-label">
                    Permanent Address *
                  </label>
                  <input
                    id="perm-address"
                    type="text"
                    value={form.permanentAddress}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        permanentAddress: val,
                        communicationAddress: prev.sameAsPermanent ? val : prev.communicationAddress,
                      }));
                    }}
                    placeholder="Enter permanent address"
                    className="glass-input"
                    required
                  />
                </div>
                <div className="md:col-span-3">
                  <label htmlFor="perm-pin" className="erp-label">
                    PIN Code (Mandatory) *
                  </label>
                  <input
                    id="perm-pin"
                    type="text"
                    maxLength={6}
                    value={form.permanentPin}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      setForm((prev) => ({
                        ...prev,
                        permanentPin: val,
                        communicationPin: prev.sameAsPermanent ? val : prev.communicationPin,
                      }));
                    }}
                    placeholder="281001"
                    className="glass-input font-mono"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="same-address"
                  type="checkbox"
                  checked={form.sameAsPermanent}
                  onChange={(e) => handleSameAddressToggle(e.target.checked)}
                  className="w-4 h-4"
                />
                <label
                  htmlFor="same-address"
                  className="text-xs font-medium cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Communication Address is same as Permanent Address
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-9">
                  <label htmlFor="comm-address" className="erp-label">
                    Communication Address *
                  </label>
                  <input
                    id="comm-address"
                    type="text"
                    value={form.communicationAddress}
                    disabled={form.sameAsPermanent}
                    onChange={(e) => setForm({ ...form, communicationAddress: e.target.value })}
                    placeholder="Enter communication address"
                    className="glass-input"
                    required
                  />
                </div>
                <div className="md:col-span-3">
                  <label htmlFor="comm-pin" className="erp-label">
                    PIN Code *
                  </label>
                  <input
                    id="comm-pin"
                    type="text"
                    maxLength={6}
                    value={form.communicationPin}
                    disabled={form.sameAsPermanent}
                    onChange={(e) => setForm({ ...form, communicationPin: e.target.value.replace(/\D/g, "") })}
                    placeholder="281001"
                    className="glass-input font-mono"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Contact & Residence */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3"
              style={{ display: activeTab === 1 ? undefined : "none",  borderTop: "1px solid var(--glass-surface-border)"  }}
            >
              <div>
                <label htmlFor="mobile-self" className="erp-label">
                  Mobile No. (Self) *
                </label>
                <input
                  id="mobile-self"
                  type="tel"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })}
                  placeholder="10-digit student mobile"
                  className="glass-input"
                  required
                />
              </div>
              <div>
                <label htmlFor="mobile-parents" className="erp-label">
                  Mobile No. (Parents) *
                </label>
                <input
                  id="mobile-parents"
                  type="tel"
                  maxLength={10}
                  value={form.guardianPhone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setForm((prev) => ({
                      ...prev,
                      guardianPhone: val,
                      parentPhone: prev.parentPhoneSynced ? val : prev.parentPhone,
                    }));
                  }}
                  placeholder="10-digit parent mobile"
                  className="glass-input"
                  required
                />
              </div>
          <div>
            <label htmlFor="alt-mobile-self" className="erp-label">
              Alternate Mobile No. (Self)
            </label>
            <input
              id="alt-mobile-self"
              type="tel"
              maxLength={10}
              value={form.altMobileSelf || ""}
              onChange={(e) => setForm({ ...form, altMobileSelf: e.target.value.replace(/\D/g, "").slice(0, 10) })}
              placeholder="Optional 10-digit number"
              className="glass-input font-mono"
            />
          </div>
          <div>
            <label htmlFor="alt-mobile-parents" className="erp-label">
              Alternate Mobile No. (Parent)
            </label>
            <input
              id="alt-mobile-parents"
              type="tel"
              maxLength={10}
              value={form.altMobileParent || ""}
              onChange={(e) => setForm({ ...form, altMobileParent: e.target.value.replace(/\D/g, "").slice(0, 10) })}
              placeholder="Optional 10-digit number"
              className="glass-input font-mono"
            />
          </div>
              <div>
                <label htmlFor="student-email" className="erp-label">
                  E-mail
                </label>
                <input
                  id="student-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="email@example.com"
                  className="glass-input"
                />
              </div>
              <div>
                <label htmlFor="residence-type" className="erp-label">
                  Hosteller / Day Scholar *
                </label>
                <select
                  id="residence-type"
                  value={form.residenceType}
                  onChange={(e) => setForm({ ...form, residenceType: e.target.value })}
                  className="glass-input"
                >
                  {RESIDENCE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Merged Parent Enrollment Section */}
            <div
              className="p-4 sm:p-5 rounded-xl space-y-4"
              style={{ display: activeTab === 2 ? undefined : "none", 
                background: "var(--info-bg)",
                border: "1px solid var(--info-border)",
               }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--info-text)" }}>
                    Parent / Guardian Portal Enrollment
                  </h3>
                  <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    Automatically creates and links the Parent Portal account with this student during enrollment
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: "var(--text-primary)" }}>
                  <input
                    type="checkbox"
                    checked={form.enrollParent}
                    onChange={(e) => setForm({ ...form, enrollParent: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Enable Parent Enrollment
                </label>
              </div>

              {form.enrollParent && (
                <div className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="parent-login-id" className="erp-label">
                        Parent Login ID *
                      </label>
                      <input
                        id="parent-login-id"
                        type="text"
                        value={form.parentLoginId}
                        onChange={(e) => setForm({ ...form, parentLoginId: e.target.value })}
                        className="glass-input font-mono font-semibold"
                        required={form.enrollParent}
                      />
                    </div>
                    <div>
                      <label htmlFor="parent-full-name" className="erp-label">
                        Parent / Guardian Name *
                      </label>
                      <input
                        id="parent-full-name"
                        type="text"
                        value={form.parentNameSynced ? form.fatherName : form.parentFullName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            parentNameSynced: false,
                            parentFullName: e.target.value,
                          })
                        }
                        placeholder="Parent full name"
                        className="glass-input"
                        required={form.enrollParent}
                      />
                    </div>
                    <div>
                      <label htmlFor="parent-relation" className="erp-label">
                        Relation to Student *
                      </label>
                      <select
                        id="parent-relation"
                        value={form.parentRelation}
                        onChange={(e) => setForm({ ...form, parentRelation: e.target.value })}
                        className="glass-input"
                      >
                        {PARENT_RELATIONS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="parent-phone" className="erp-label">
                        Parent Mobile (WhatsApp) *
                      </label>
                      <input
                        id="parent-phone"
                        type="tel"
                        maxLength={10}
                        value={form.parentPhoneSynced ? form.guardianPhone : form.parentPhone}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            parentPhoneSynced: false,
                            parentPhone: e.target.value.replace(/\D/g, ""),
                          })
                        }
                        placeholder="10-digit parent phone"
                        className="glass-input"
                        required={form.enrollParent}
                      />
                    </div>
                    <div>
                      <label htmlFor="parent-email" className="erp-label">
                        Parent E-mail (Optional)
                      </label>
                      <input
                        id="parent-email"
                        type="email"
                        value={form.parentEmail}
                        onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                        placeholder="email@example.com"
                        className="glass-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="parent-occupation" className="erp-label">
                        Occupation (Optional)
                      </label>
                      <input
                        id="parent-occupation"
                        type="text"
                        value={form.parentOccupation}
                        onChange={(e) => setForm({ ...form, parentOccupation: e.target.value })}
                        placeholder="e.g., Farmer, Business, Service"
                        className="glass-input"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Undertaking Section */}
            <div
              className="p-4 sm:p-5 rounded-xl space-y-4"
              style={{ display: activeTab === 3 ? undefined : "none", 
                background: "var(--glass-veil-bg)",
                border: "1px solid var(--glass-surface-border)",
               }}
            >
              <h3
                className="text-sm font-bold uppercase tracking-wider text-center underline"
                style={{ color: "var(--text-primary)" }}
              >
                UNDERTAKING
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                I will make sure that I will be present in 75% of the classes otherwise; I will not be allowed to appear
                in class tests, end semester examination &amp; placement activities. The above information given by me is
                true and if at any stage it is found incorrect then my registration will be cancelled.
              </p>

              <label
                className="flex items-center gap-2.5 text-xs sm:text-sm font-medium cursor-pointer"
                style={{ color: "var(--text-primary)" }}
              >
                <input
                  type="checkbox"
                  checked={form.undertakingAccepted}
                  onChange={(e) => setForm({ ...form, undertakingAccepted: e.target.checked })}
                  className="w-4 h-4"
                  required
                />
                Student Signature / Undertaking Confirmed
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label htmlFor="reg-course" className="erp-label">
                    Course
                  </label>
                  <input
                    id="reg-course"
                    type="text"
                    value={form.course}
                    onChange={(e) => setForm({ ...form, course: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label htmlFor="reg-batch" className="erp-label">
                    Batch
                  </label>
                  <input
                    id="reg-batch"
                    type="text"
                    value={form.batch}
                    onChange={(e) => setForm({ ...form, batch: e.target.value })}
                    placeholder="2026-2029"
                    className="glass-input"
                  />
                </div>
                <div>
                  <label htmlFor="promotion-sem" className="erp-label">
                    Promotion in Sem (as per BTE norms)
                  </label>
                  <input
                    id="promotion-sem"
                    type="text"
                    value={form.promotionSem}
                    onChange={(e) => setForm({ ...form, promotionSem: e.target.value })}
                    placeholder="e.g., 1st"
                    className="glass-input"
                  />
                </div>
              </div>

              <p className="text-xs italic" style={{ color: "var(--text-muted)" }}>
                * Registration confirmation subject to the declaration of result and promotion in{" "}
                {form.promotionSem || "......"} Sem. as per BTE norms.
              </p>
            </div>

            {error && (
              <div className="erp-alert erp-alert-danger" role="alert">
                <span>⚠</span>
                <div>{error}</div>
              </div>
            )}
          
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: "var(--glass-surface-border)" }}>
          <div className="flex gap-2">
            {activeTab > 0 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => { setError(""); setIsPreviewFrozen(false); setActiveTab((t) => Math.max(0, t - 1)); }}
                className="erp-btn erp-btn-secondary"
              >
                Previous
              </button>
            )}
            {activeTab < 4 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => { setError(""); setActiveTab((t) => Math.min(4, t + 1)); }}
                className="erp-btn erp-btn-primary"
              >
                Next
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {activeTab === 4 && !isPreviewFrozen && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsPreviewFrozen(true)}
                className="erp-btn erp-btn-secondary"
              >
                Preview &amp; Confirm
              </button>
            )}
            {activeTab === 4 && isPreviewFrozen && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => { setIsPreviewFrozen(false); setActiveTab(0); }}
                  className="erp-btn erp-btn-secondary"
                >
                  Edit Details
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="erp-btn erp-btn-primary"
                >
                  {submitting ? "Enrolling..." : "Enroll Student & Parent"}
                </button>
              </>
            )}
          </div>
        </div>
      </form>
        </div>

        {/* Fixed Popup Footer */}
        <div className="erp-modal-footer">
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            disabled={submitting}
            className="erp-btn erp-btn-secondary"
          >
            Cancel
          </button>
          {activeTab === 4 && <button
            type="submit"
            form="asm-enroll-student-form"
            disabled={submitting}
            className="erp-btn erp-btn-primary erp-btn-lg"
          >
            {submitting
              ? "Enrolling Student & Parent..."
              : form.enrollParent
              ? "Enroll Student & Parent"
              : "Enroll Student"}
          </button>}}}
        </div>
      </div>
    </div>
  );
}
