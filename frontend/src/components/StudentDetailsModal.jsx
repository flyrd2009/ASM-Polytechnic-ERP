import { useState, useEffect } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";
import { mergeStudentRegistrationMeta } from "./EnrollStudentForm";
import { notifyLocalTabs } from "../hooks/useRealtimeSync";

const DOC_CATEGORIES = [
  "Passport Photo",
  "Aadhaar Card",
  "High School (10th) Marksheet",
  "Intermediate (12th) / ITI Marksheet",
  "JEECUP Admit / Rank Card",
  "Transfer Certificate (TC)",
  "Caste Certificate",
  "Income Certificate",
  "Domicile Certificate",
];

const EXTRA_STORAGE_KEY = "asm_erp_student_extended_sections";

function readExtendedStore() {
  try {
    return JSON.parse(localStorage.getItem(EXTRA_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeExtendedStore(studentKey, payload) {
  if (!studentKey) return;
  try {
    const store = readExtendedStore();
    store[String(studentKey).toLowerCase()] = payload;
    localStorage.setItem(EXTRA_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export default function StudentDetailsModal({ student, onClose, onSaved, readOnly = false }) {
  const [section, setSection] = useState("profile");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const merged = mergeStudentRegistrationMeta(student || {});
  const studentKey = merged.enrollmentNo || merged.studentId || merged.id;

  const [form, setForm] = useState(() => {
    const savedExtra = readExtendedStore()[String(studentKey || "").toLowerCase()] || {};
    return {
      // 1. Student Profile
      fullName: merged.User?.fullName || merged.fullName || "",
      studentId: merged.studentId || merged.User?.loginId || "",
      enrollmentNo: merged.enrollmentNo || "",
      branch: merged.branch || "",
      currentSemester: Number(merged.currentSemester) || 1,
      year: merged.year || "1st Year",
      category: merged.category || "GEN",
      gender: savedExtra.gender || "Male",
      dob: savedExtra.dob || "",
      bloodGroup: savedExtra.bloodGroup || "",
      aadhaarNo: savedExtra.aadhaarNo || "",
      phone: merged.User?.phone || merged.phone || "",
      email: merged.User?.email || merged.email || "",
      residenceType: merged.residenceType || "Day Scholar",
      permanentAddress: merged.permanentAddress || merged.address || "",
      permanentPin: merged.permanentPin || "",
      communicationAddress: merged.communicationAddress || merged.address || "",
      communicationPin: merged.communicationPin || "",

      // 2. Guardian Details
      fatherName: merged.fatherName || merged.guardianName || "",
      motherName: savedExtra.motherName || "",
      guardianName: merged.guardianName || merged.fatherName || "",
      guardianRelation: savedExtra.guardianRelation || "Father",
      guardianPhone: merged.guardianPhone || "",
      alternateGuardianPhone: savedExtra.alternateGuardianPhone || "",
      guardianEmail: savedExtra.guardianEmail || "",
      parentLoginId: merged.parentLoginId || "",

      // 3. School Details
      highSchoolBoard: savedExtra.highSchoolBoard || "UP Board",
      highSchoolName: savedExtra.highSchoolName || "",
      highSchoolYear: savedExtra.highSchoolYear || "",
      highSchoolPercent: savedExtra.highSchoolPercent || "",
      interOrItiBoard: savedExtra.interOrItiBoard || "UP Board",
      interOrItiSchool: savedExtra.interOrItiSchool || "",
      interOrItiYear: savedExtra.interOrItiYear || "",
      interOrItiPercent: savedExtra.interOrItiPercent || "",
      jeecupRollNo: savedExtra.jeecupRollNo || "",
      jeecupRank: savedExtra.jeecupRank || "",

      // 4. Family Details
      fatherOccupation: savedExtra.fatherOccupation || "",
      motherOccupation: savedExtra.motherOccupation || "Homemaker",
      annualFamilyIncome: savedExtra.annualFamilyIncome || "",
      incomeCertNo: savedExtra.incomeCertNo || "",
      casteCertNo: savedExtra.casteCertNo || "",
      domicileCertNo: savedExtra.domicileCertNo || "",
      siblingsCount: savedExtra.siblingsCount || "",
      emergencyContactName: savedExtra.emergencyContactName || "",
      emergencyContactPhone: savedExtra.emergencyContactPhone || "",

      // 5. Documents
      documents: savedExtra.documents || [],
    };
  });

  const [docType, setDocType] = useState(DOC_CATEGORIES[0]);
  const [docNumber, setDocNumber] = useState("");
  const [docFile, setDocFile] = useState(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  useEffect(() => {
    if (!student?.id || String(student.id).startsWith("local-")) return;
    api
      .get(`/students/${student.id}`)
      .then(({ data }) => {
        const remoteDocs = data?.student?.StudentDocuments || data?.documents || [];
        if (Array.isArray(remoteDocs) && remoteDocs.length > 0) {
          setForm((prev) => ({
            ...prev,
            documents: remoteDocs.map((d) => ({
              id: d.id,
              docType: d.docType || d.title || "Document",
              docNumber: d.docNumber || d.referenceNo || "",
              fileName: d.fileName || d.docType || "Uploaded File",
              fileUrl: d.fileUrl || d.url || "",
              status: d.status || (d.verified ? "Verified" : "Pending"),
              uploadedAt: d.createdAt || new Date().toISOString(),
            })),
          }));
        }
      })
      .catch(() => {});
  }, [student?.id]);

  if (!student) return null;

  const sections = [
    { id: "profile", label: "Student Profile" },
    { id: "guardian", label: "Guardian Details" },
    { id: "school", label: "School Details" },
    { id: "family", label: "Family Details" },
    { id: "documents", label: `Documents (${form.documents.length})` },
  ];

  async function handleSaveAll(e) {
    e?.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");

    writeExtendedStore(studentKey, form);

    try {
      let updatedStudent = null;
      if (student.id && !String(student.id).startsWith("local-")) {
        const res = await api.patch(`/students/${student.id}`, {
          fullName: form.fullName,
          studentId: form.studentId,
          studentCode: form.studentId,
          enrollmentNo: form.enrollmentNo,
          branch: form.branch,
          currentSemester: Number(form.currentSemester),
          guardianName: form.guardianName || form.fatherName,
          guardianPhone: form.guardianPhone,
          address: form.permanentAddress,
        });
        updatedStudent = res?.data?.student || null;
      }
      notifyLocalTabs("Student");
      notifyLocalTabs("User");
      setMsg("Student details successfully saved & synced.");
      onSaved?.(updatedStudent);
    } catch (error) {
      setErr(getErrorMessage(error, "Could not update backend record, local copy saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadDocument(e) {
    e.preventDefault();
    if (!docFile) {
      setErr("Please choose a document file (PDF, JPG, PNG).");
      return;
    }
    setUploadingDoc(true);
    setErr("");
    setMsg("");

    const localUrl = URL.createObjectURL(docFile);
    const newDoc = {
      id: `doc-${Date.now()}`,
      docType,
      docNumber: docNumber.trim(),
      fileName: docFile.name,
      fileUrl: localUrl,
      status: "Verified",
      uploadedAt: new Date().toISOString(),
    };

    try {
      if (student.id && !String(student.id).startsWith("local-")) {
        const fd = new FormData();
        fd.append("file", docFile);
        fd.append("docType", docType);
        if (docNumber.trim()) fd.append("docNumber", docNumber.trim());
        const res = await api.post(`/students/${student.id}/documents`, fd);
        if (res?.data?.document?.id) newDoc.id = res.data.document.id;
        if (res?.data?.document?.fileUrl) newDoc.fileUrl = res.data.document.fileUrl;
      }

      const updatedDocs = [newDoc, ...form.documents];
      const nextForm = { ...form, documents: updatedDocs };
      setForm(nextForm);
      writeExtendedStore(studentKey, nextForm);
      setDocNumber("");
      setDocFile(null);
      notifyLocalTabs("StudentDocument");
      setMsg(`${docType} uploaded successfully.`);
    } catch (error) {
      setErr(getErrorMessage(error, "Document upload failed."));
    } finally {
      setUploadingDoc(false);
    }
  }

  function handleRemoveDoc(docId) {
    const updatedDocs = form.documents.filter((d) => d.id !== docId);
    const nextForm = { ...form, documents: updatedDocs };
    setForm(nextForm);
    writeExtendedStore(studentKey, nextForm);
    notifyLocalTabs("StudentDocument");
  }

  return (
    <div className="erp-modal-backdrop" style={{ zIndex: 9999 }} onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="erp-modal"
        style={{ maxWidth: "920px", width: "100%" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">{form.fullName || "Student Record"}</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              ID: {form.studentId} â€¢ Enrollment: {form.enrollmentNo || "Provisional"} â€¢ {form.branch} (Sem {form.currentSemester})
            </p>
          </div>
          <button type="button" onClick={onClose} className="erp-modal-close">
            âœ•
          </button>
        </div>

        {/* 5 Section Tabs */}
        <div className="px-6 pt-3 border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
          <div className="erp-tabs">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`erp-tab ${section === s.id ? "active" : ""}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="erp-modal-body space-y-4">
          {msg && (
            <div className="erp-alert erp-alert-info">
              <span>âœ“</span>
              <div>{msg}</div>
            </div>
          )}
          {err && (
            <div className="erp-alert erp-alert-danger">
              <span>âš </span>
              <div>{err}</div>
            </div>
          )}

          {/* 1. STUDENT PROFILE */}
          {section === "profile" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="erp-label">Full Name</label>
                <input
                  disabled={readOnly}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Student ID</label>
                <input value={form.studentId} readOnly={readOnly} onChange={(e) => setField("studentId", e.target.value)} className="glass-input font-mono" />
              </div>
              <div>
                <label className="erp-label">BTE Enrollment No.</label>
                <input
                  disabled={readOnly}
                  value={form.enrollmentNo}
                  onChange={(e) => setForm({ ...form, enrollmentNo: e.target.value })}
                  className="glass-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="erp-label">Branch</label>
                <select
                  disabled={readOnly}
                  value={form.branch}
                  onChange={(e) => setForm({ ...form, branch: e.target.value })}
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
                <label className="erp-label">Semester (1 to 6)</label>
                <select
                  disabled={readOnly}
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
              <div>
                <label className="erp-label">Date of Birth</label>
                <input
                  disabled={readOnly}
                  type="date"
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Gender</label>
                <select
                  disabled={readOnly}
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="glass-input"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="erp-label">Category &amp; Blood Group</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    disabled={readOnly}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="glass-input"
                  >
                    {["GEN", "OBC", "SC", "ST"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    disabled={readOnly}
                    placeholder="O+"
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    className="glass-input"
                  />
                </div>
              </div>
              <div>
                <label className="erp-label">Mobile Number</label>
                <input
                  disabled={readOnly}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Email</label>
                <input
                  disabled={readOnly}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Aadhaar Number</label>
                <input
                  disabled={readOnly}
                  maxLength={12}
                  value={form.aadhaarNo}
                  onChange={(e) => setForm({ ...form, aadhaarNo: e.target.value.replace(/\D/g, "") })}
                  className="glass-input font-mono"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="erp-label">Permanent Address</label>
                <input
                  disabled={readOnly}
                  value={form.permanentAddress}
                  onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                  className="glass-input"
                />
              </div>
            </div>
          )}

          {/* 2. GUARDIAN DETAILS */}
          {section === "guardian" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="erp-label">Father&apos;s Name</label>
                <input
                  disabled={readOnly}
                  value={form.fatherName}
                  onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Mother&apos;s Name</label>
                <input
                  disabled={readOnly}
                  value={form.motherName}
                  onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Primary Guardian Name</label>
                <input
                  disabled={readOnly}
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Relation</label>
                <select
                  disabled={readOnly}
                  value={form.guardianRelation}
                  onChange={(e) => setForm({ ...form, guardianRelation: e.target.value })}
                  className="glass-input"
                >
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Guardian">Guardian</option>
                </select>
              </div>
              <div>
                <label className="erp-label">Guardian Mobile (WhatsApp)</label>
                <input
                  disabled={readOnly}
                  value={form.guardianPhone}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Alternate Guardian Phone</label>
                <input
                  disabled={readOnly}
                  value={form.alternateGuardianPhone}
                  onChange={(e) => setForm({ ...form, alternateGuardianPhone: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Guardian Email</label>
                <input
                  disabled={readOnly}
                  value={form.guardianEmail}
                  onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Linked Parent Portal Login ID</label>
                <input value={form.parentLoginId || `P-${form.studentId}`} readOnly className="glass-input font-mono" />
              </div>
            </div>
          )}

          {/* 3. SCHOOL DETAILS */}
          {section === "school" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="erp-label">10th Board</label>
                  <input
                    disabled={readOnly}
                    value={form.highSchoolBoard}
                    onChange={(e) => setForm({ ...form, highSchoolBoard: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="erp-label">10th School Name</label>
                  <input
                    disabled={readOnly}
                    value={form.highSchoolName}
                    onChange={(e) => setForm({ ...form, highSchoolName: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">Year</label>
                    <input
                      disabled={readOnly}
                      placeholder="2022"
                      value={form.highSchoolYear}
                      onChange={(e) => setForm({ ...form, highSchoolYear: e.target.value })}
                      className="glass-input"
                    />
                  </div>
                  <div>
                    <label className="erp-label">%</label>
                    <input
                      disabled={readOnly}
                      placeholder="81.0"
                      value={form.highSchoolPercent}
                      onChange={(e) => setForm({ ...form, highSchoolPercent: e.target.value })}
                      className="glass-input"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="erp-label">12th / ITI Board</label>
                  <input
                    disabled={readOnly}
                    value={form.interOrItiBoard}
                    onChange={(e) => setForm({ ...form, interOrItiBoard: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="erp-label">12th / ITI Institution Name</label>
                  <input
                    disabled={readOnly}
                    value={form.interOrItiSchool}
                    onChange={(e) => setForm({ ...form, interOrItiSchool: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="erp-label">Year</label>
                    <input
                      disabled={readOnly}
                      placeholder="2024"
                      value={form.interOrItiYear}
                      onChange={(e) => setForm({ ...form, interOrItiYear: e.target.value })}
                      className="glass-input"
                    />
                  </div>
                  <div>
                    <label className="erp-label">%</label>
                    <input
                      disabled={readOnly}
                      placeholder="75.0"
                      value={form.interOrItiPercent}
                      onChange={(e) => setForm({ ...form, interOrItiPercent: e.target.value })}
                      className="glass-input"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="erp-label">JEECUP Application / Roll No.</label>
                  <input
                    disabled={readOnly}
                    value={form.jeecupRollNo}
                    onChange={(e) => setForm({ ...form, jeecupRollNo: e.target.value })}
                    className="glass-input font-mono"
                  />
                </div>
                <div>
                  <label className="erp-label">JEECUP State Rank</label>
                  <input
                    disabled={readOnly}
                    value={form.jeecupRank}
                    onChange={(e) => setForm({ ...form, jeecupRank: e.target.value })}
                    className="glass-input font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. FAMILY DETAILS */}
          {section === "family" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="erp-label">Father&apos;s Occupation</label>
                <input
                  disabled={readOnly}
                  value={form.fatherOccupation}
                  onChange={(e) => setForm({ ...form, fatherOccupation: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Mother&apos;s Occupation</label>
                <input
                  disabled={readOnly}
                  value={form.motherOccupation}
                  onChange={(e) => setForm({ ...form, motherOccupation: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Annual Family Income (â‚¹)</label>
                <input
                  disabled={readOnly}
                  placeholder="e.g., 120000"
                  value={form.annualFamilyIncome}
                  onChange={(e) => setForm({ ...form, annualFamilyIncome: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Income Certificate No.</label>
                <input
                  disabled={readOnly}
                  value={form.incomeCertNo}
                  onChange={(e) => setForm({ ...form, incomeCertNo: e.target.value })}
                  className="glass-input font-mono"
                />
              </div>
              <div>
                <label className="erp-label">Caste Certificate No.</label>
                <input
                  disabled={readOnly}
                  value={form.casteCertNo}
                  onChange={(e) => setForm({ ...form, casteCertNo: e.target.value })}
                  className="glass-input font-mono"
                />
              </div>
              <div>
                <label className="erp-label">Domicile Certificate No.</label>
                <input
                  disabled={readOnly}
                  value={form.domicileCertNo}
                  onChange={(e) => setForm({ ...form, domicileCertNo: e.target.value })}
                  className="glass-input font-mono"
                />
              </div>
              <div>
                <label className="erp-label">Total Siblings</label>
                <input
                  disabled={readOnly}
                  value={form.siblingsCount}
                  onChange={(e) => setForm({ ...form, siblingsCount: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Emergency Contact Name</label>
                <input
                  disabled={readOnly}
                  value={form.emergencyContactName}
                  onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Emergency Contact Phone</label>
                <input
                  disabled={readOnly}
                  value={form.emergencyContactPhone}
                  onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                  className="glass-input"
                />
              </div>
            </div>
          )}

          {/* 5. DOCUMENTS SECTION */}
          {section === "documents" && (
            <div className="space-y-4">
              {!readOnly && (
                <form onSubmit={handleUploadDocument} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3 rounded-xl border" style={{ borderColor: "var(--glass-surface-border)" }}>
                  <div className="sm:col-span-4">
                    <label className="erp-label">Document Type</label>
                    <select value={docType} onChange={(e) => setDocType(e.target.value)} className="glass-input">
                      {DOC_CATEGORIES.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="erp-label">Doc / Roll No.</label>
                    <input
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      placeholder="Optional ref no."
                      className="glass-input"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="erp-label">File (PDF/JPG/PNG)</label>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" disabled={uploadingDoc} className="erp-btn erp-btn-primary w-full">
                      {uploadingDoc ? "..." : "Upload"}
                    </button>
                  </div>
                </form>
              )}

              <div className="erp-table-container">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Reference No.</th>
                      <th>File</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.documents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="erp-table-empty">
                          No documents uploaded yet.
                        </td>
                      </tr>
                    ) : (
                      form.documents.map((doc) => (
                        <tr key={doc.id}>
                          <td className="font-medium">{doc.docType}</td>
                          <td className="font-mono text-xs">{doc.docNumber || "â€”"}</td>
                          <td className="text-xs">{doc.fileName}</td>
                          <td>
                            <span className="erp-badge erp-badge-success">{doc.status}</span>
                          </td>
                          <td className="space-x-2">
                            {doc.fileUrl && (
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs hover:underline"
                                style={{ color: "var(--brand-primary)" }}
                              >
                                View
                              </a>
                            )}
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDoc(doc.id)}
                                className="text-xs hover:underline"
                                style={{ color: "var(--danger-text)" }}
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="erp-modal-footer">
          <button type="button" onClick={onClose} className="erp-btn erp-btn-secondary">
            Close
          </button>
          {!readOnly && (
            <button type="button" disabled={saving} onClick={handleSaveAll} className="erp-btn erp-btn-primary">
              {saving ? "Saving..." : "Save Student Details"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
