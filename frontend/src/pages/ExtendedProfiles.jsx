import { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { notifyLocalTabs } from "../hooks/useRealtimeSync";

const STUDENT_EXT_KEY = "asm_erp_student_extended_sections";
const STAFF_EXT_KEY = "asm_erp_staff_extended_sections";

const STUDENT_DOC_TYPES = [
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

const STAFF_DOC_TYPES = [
  "Resume / CV",
  "Degree / Marksheet",
  "Aadhaar / ID Proof",
  "Experience Certificate",
  "Appointment / Joining Letter",
];

function readStore(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}

function writeStore(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

const emptyStudentExtra = {
  gender: "Male",
  dob: "",
  bloodGroup: "",
  aadhaarNo: "",
  motherName: "",
  guardianRelation: "Father",
  alternateGuardianPhone: "",
  guardianEmail: "",
  highSchoolBoard: "UP Board",
  highSchoolName: "",
  highSchoolYear: "",
  highSchoolPercent: "",
  interOrItiBoard: "UP Board",
  interOrItiSchool: "",
  interOrItiYear: "",
  interOrItiPercent: "",
  jeecupRollNo: "",
  jeecupRank: "",
  fatherOccupation: "",
  motherOccupation: "Homemaker",
  annualFamilyIncome: "",
  incomeCertNo: "",
  casteCertNo: "",
  domicileCertNo: "",
  siblingsCount: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  documents: [],
};

const emptyStaffExtra = {
  gender: "Male",
  dob: "",
  bloodGroup: "",
  aadhaarNo: "",
  motherName: "",
  highestQualification: "",
  experienceYears: "",
  permanentAddress: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  bankAccountRef: "",
  documents: [],
};

export default function ExtendedProfiles() {
  const [mode, setMode] = useState("student"); // "student" | "staff"
  const [section, setSection] = useState("profile");
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [studentForm, setStudentForm] = useState(emptyStudentExtra);
  const [staffForm, setStaffForm] = useState(emptyStaffExtra);
  const [docType, setDocType] = useState(STUDENT_DOC_TYPES[0]);
  const [docRef, setDocRef] = useState("");
  const [docFile, setDocFile] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [stuRes, usrRes] = await Promise.all([
          api.get("/students").catch(() => ({ data: { students: [] } })),
          api.get("/admin/users").catch(() => ({ data: { users: [] } })),
        ]);
        if (!active) return;
        const stuList = stuRes?.data?.students || stuRes?.data || [];
        const usrList = (usrRes?.data?.users || usrRes?.data || []).filter(
          (u) => String(u.role || "").toLowerCase() !== "student" && String(u.role || "").toLowerCase() !== "parent"
        );
        setStudents(Array.isArray(stuList) ? stuList : []);
        setStaff(Array.isArray(usrList) ? usrList : []);
      } catch (e) {
        if (active) setErr(getErrorMessage(e, "Could not load records."));
      }
    })();
    return () => { active = false; };
  }, []);

  const directory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (mode === "student") {
      return students
        .map((s) => {
          const key = String(s.enrollmentNo || s.studentCode || s.id || "").toLowerCase();
          const label = `${s.User?.fullName || s.fullName || "Student"} (${s.enrollmentNo || s.studentCode || s.id})`;
          return { key, label, raw: s };
        })
        .filter((item) => !q || item.label.toLowerCase().includes(q));
    }
    return staff
      .map((u) => {
        const key = String(u.loginId || u.email || u.id || "").toLowerCase();
        const label = `${u.fullName || "Staff"} (${u.loginId || u.role || u.id})`;
        return { key, label, raw: u };
      })
      .filter((item) => !q || item.label.toLowerCase().includes(q));
  }, [mode, students, staff, search]);

  useEffect(() => {
    if (!selectedKey && directory.length > 0) {
      setSelectedKey(directory[0].key);
    }
  }, [directory, selectedKey]);

  useEffect(() => {
    setDocType(mode === "student" ? STUDENT_DOC_TYPES[0] : STAFF_DOC_TYPES[0]);
    setSection("profile");
    setMsg("");
    setErr("");
  }, [mode]);

  useEffect(() => {
    if (!selectedKey) return;
    if (mode === "student") {
      const store = readStore(STUDENT_EXT_KEY);
      setStudentForm({ ...emptyStudentExtra, ...(store[selectedKey] || {}) });
    } else {
      const store = readStore(STAFF_EXT_KEY);
      setStaffForm({ ...emptyStaffExtra, ...(store[selectedKey] || {}) });
    }
  }, [mode, selectedKey]);

  async function handleSave(e) {
    e?.preventDefault();
    if (!selectedKey) return;
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      if (mode === "student") {
        const store = readStore(STUDENT_EXT_KEY);
        const match = students.find(
          (s) => String(s.enrollmentNo || s.studentCode || s.id || "").toLowerCase() === selectedKey
        );
        const record = { ...studentForm };
        store[selectedKey] = record;
        if (match?.id) store[String(match.id).toLowerCase()] = record;
        writeStore(STUDENT_EXT_KEY, store);
        notifyLocalTabs("Student");
        setMsg("Student extended profile saved.");
      } else {
        const store = readStore(STAFF_EXT_KEY);
        store[selectedKey] = { ...staffForm };
        writeStore(STAFF_EXT_KEY, store);
        notifyLocalTabs("User");
        setMsg("Staff extended profile saved.");
      }
    } catch (e2) {
      setErr(getErrorMessage(e2, "Could not save profile."));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddDoc(e) {
    e.preventDefault();
    if (!selectedKey || !docFile) {
      setErr("Please choose a file (PDF, JPG, PNG, WEBP).");
      return;
    }
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const fileUrl = URL.createObjectURL(docFile);
      let entry = {
        id: `doc-${Date.now()}`,
        docType,
        docNumber: docRef.trim(),
        fileName: docFile.name,
        fileUrl,
        status: "Queued / Local",
        uploadedAt: new Date().toISOString(),
      };

      if (mode === "student") {
        const match = students.find(
          (s) => String(s.enrollmentNo || s.studentCode || s.id || "").toLowerCase() === selectedKey
        );
        if (match?.id && !String(match.id).startsWith("local-")) {
          try {
            const fd = new FormData();
            fd.append("file", docFile);
            fd.append("docType", docType);
            if (docRef.trim()) fd.append("docNumber", docRef.trim());
            const res = await api.post(`/students/${match.id}/documents`, fd);
            if (res?.data?.document?.id) entry.id = res.data.document.id;
            if (res?.data?.document?.fileUrl) entry.fileUrl = res.data.document.fileUrl;
            entry.status = "Verified";
          } catch {
            // keep local record if backend upload route is unavailable
          }
        }
        const nextDocs = [entry, ...(studentForm.documents || [])];
        const nextForm = { ...studentForm, documents: nextDocs };
        setStudentForm(nextForm);
        const store = readStore(STUDENT_EXT_KEY);
        store[selectedKey] = nextForm;
        writeStore(STUDENT_EXT_KEY, store);
        notifyLocalTabs("StudentDocument");
      } else {
        const nextDocs = [entry, ...(staffForm.documents || [])];
        const nextForm = { ...staffForm, documents: nextDocs };
        setStaffForm(nextForm);
        const store = readStore(STAFF_EXT_KEY);
        store[selectedKey] = nextForm;
        writeStore(STAFF_EXT_KEY, store);
        notifyLocalTabs("User");
      }

      setDocRef("");
      setDocFile(null);
      setMsg(`${docType} attached.`);
    } catch (e2) {
      setErr(getErrorMessage(e2, "Could not attach document."));
    } finally {
      setSaving(false);
    }
  }

  function handleRemoveDoc(id) {
    if (mode === "student") {
      const nextForm = { ...studentForm, documents: (studentForm.documents || []).filter((d) => d.id !== id) };
      setStudentForm(nextForm);
      const store = readStore(STUDENT_EXT_KEY);
      store[selectedKey] = nextForm;
      writeStore(STUDENT_EXT_KEY, store);
    } else {
      const nextForm = { ...staffForm, documents: (staffForm.documents || []).filter((d) => d.id !== id) };
      setStaffForm(nextForm);
      const store = readStore(STAFF_EXT_KEY);
      store[selectedKey] = nextForm;
      writeStore(STAFF_EXT_KEY, store);
    }
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      students: readStore(STUDENT_EXT_KEY),
      staff: readStore(STAFF_EXT_KEY),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "asm-erp-extended-profiles.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeDocs = mode === "student" ? studentForm.documents || [] : staffForm.documents || [];
  const docOptions = mode === "student" ? STUDENT_DOC_TYPES : STAFF_DOC_TYPES;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Extended Profiles & Documents Hub
          </h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Dedicated workspace for student & staff profile sections, academic history, family details, and documents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setMode("student"); setSelectedKey(""); }}
            className={`erp-btn text-xs ${mode === "student" ? "erp-btn-primary" : "erp-btn-secondary"}`}
          >
            Students
          </button>
          <button
            type="button"
            onClick={() => { setMode("staff"); setSelectedKey(""); }}
            className={`erp-btn text-xs ${mode === "staff" ? "erp-btn-primary" : "erp-btn-secondary"}`}
          >
            Staff / Faculty
          </button>
          <button type="button" onClick={handleExportJson} className="erp-btn erp-btn-secondary text-xs">
            Export JSON
          </button>
        </div>
      </div>

      {msg && <div className="erp-alert erp-alert-info text-xs">{msg}</div>}
      {String(err || "").trim() && <div className="erp-alert erp-alert-danger text-xs">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 erp-card p-4 space-y-3">
          <input
            className="glass-input text-xs"
            placeholder={`Search ${mode === "student" ? "students" : "staff"}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="space-y-1 max-h-[460px] overflow-y-auto">
            {directory.length === 0 ? (
              <div className="text-xs py-4 text-center" style={{ color: "var(--text-muted)" }}>
                No matching records.
              </div>
            ) : (
              directory.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedKey(item.key)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs ${
                    selectedKey === item.key ? "erp-btn-primary" : "hover:bg-black/5"
                  }`}
                >
                  {item.label}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8 erp-card p-4 space-y-4">
          <div className="erp-tabs flex-wrap">
            {(mode === "student"
              ? ["profile", "guardian", "school", "family", "documents"]
              : ["profile", "qualifications", "documents"]
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSection(tab)}
                className={`erp-tab capitalize ${section === tab ? "active" : ""}`}
              >
                {tab === "documents" ? `Documents (${activeDocs.length})` : tab}
              </button>
            ))}
          </div>

          {mode === "student" && section === "profile" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className="erp-label">Gender</label><input className="glass-input" value={studentForm.gender} onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value })} /></div>
              <div><label className="erp-label">DOB</label><input type="date" className="glass-input" value={studentForm.dob} onChange={(e) => setStudentForm({ ...studentForm, dob: e.target.value })} /></div>
              <div><label className="erp-label">Blood Group</label><input className="glass-input" value={studentForm.bloodGroup} onChange={(e) => setStudentForm({ ...studentForm, bloodGroup: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="erp-label">Aadhaar No.</label><input className="glass-input font-mono" value={studentForm.aadhaarNo} onChange={(e) => setStudentForm({ ...studentForm, aadhaarNo: e.target.value })} /></div>
            </div>
          )}

          {mode === "student" && section === "guardian" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="erp-label">Mother's Name</label><input className="glass-input" value={studentForm.motherName} onChange={(e) => setStudentForm({ ...studentForm, motherName: e.target.value })} /></div>
              <div><label className="erp-label">Guardian Relation</label><input className="glass-input" value={studentForm.guardianRelation} onChange={(e) => setStudentForm({ ...studentForm, guardianRelation: e.target.value })} /></div>
              <div><label className="erp-label">Alt Guardian Phone</label><input className="glass-input" value={studentForm.alternateGuardianPhone} onChange={(e) => setStudentForm({ ...studentForm, alternateGuardianPhone: e.target.value })} /></div>
              <div><label className="erp-label">Guardian Email</label><input className="glass-input" value={studentForm.guardianEmail} onChange={(e) => setStudentForm({ ...studentForm, guardianEmail: e.target.value })} /></div>
            </div>
          )}

          {mode === "student" && section === "school" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className="erp-label">10th Board</label><input className="glass-input" value={studentForm.highSchoolBoard} onChange={(e) => setStudentForm({ ...studentForm, highSchoolBoard: e.target.value })} /></div>
              <div><label className="erp-label">10th School</label><input className="glass-input" value={studentForm.highSchoolName} onChange={(e) => setStudentForm({ ...studentForm, highSchoolName: e.target.value })} /></div>
              <div><label className="erp-label">10th %</label><input className="glass-input" value={studentForm.highSchoolPercent} onChange={(e) => setStudentForm({ ...studentForm, highSchoolPercent: e.target.value })} /></div>
              <div><label className="erp-label">12th/ITI Board</label><input className="glass-input" value={studentForm.interOrItiBoard} onChange={(e) => setStudentForm({ ...studentForm, interOrItiBoard: e.target.value })} /></div>
              <div><label className="erp-label">12th/ITI %</label><input className="glass-input" value={studentForm.interOrItiPercent} onChange={(e) => setStudentForm({ ...studentForm, interOrItiPercent: e.target.value })} /></div>
              <div><label className="erp-label">JEECUP Roll / Rank</label><input className="glass-input" value={studentForm.jeecupRollNo} onChange={(e) => setStudentForm({ ...studentForm, jeecupRollNo: e.target.value })} /></div>
            </div>
          )}

          {mode === "student" && section === "family" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className="erp-label">Father Occupation</label><input className="glass-input" value={studentForm.fatherOccupation} onChange={(e) => setStudentForm({ ...studentForm, fatherOccupation: e.target.value })} /></div>
              <div><label className="erp-label">Mother Occupation</label><input className="glass-input" value={studentForm.motherOccupation} onChange={(e) => setStudentForm({ ...studentForm, motherOccupation: e.target.value })} /></div>
              <div><label className="erp-label">Annual Income</label><input className="glass-input" value={studentForm.annualFamilyIncome} onChange={(e) => setStudentForm({ ...studentForm, annualFamilyIncome: e.target.value })} /></div>
              <div><label className="erp-label">Income Cert No.</label><input className="glass-input" value={studentForm.incomeCertNo} onChange={(e) => setStudentForm({ ...studentForm, incomeCertNo: e.target.value })} /></div>
              <div><label className="erp-label">Caste Cert No.</label><input className="glass-input" value={studentForm.casteCertNo} onChange={(e) => setStudentForm({ ...studentForm, casteCertNo: e.target.value })} /></div>
              <div><label className="erp-label">Emergency Phone</label><input className="glass-input" value={studentForm.emergencyContactPhone} onChange={(e) => setStudentForm({ ...studentForm, emergencyContactPhone: e.target.value })} /></div>
            </div>
          )}

          {mode === "staff" && section === "profile" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><label className="erp-label">Gender</label><input className="glass-input" value={staffForm.gender} onChange={(e) => setStaffForm({ ...staffForm, gender: e.target.value })} /></div>
              <div><label className="erp-label">DOB</label><input type="date" className="glass-input" value={staffForm.dob} onChange={(e) => setStaffForm({ ...staffForm, dob: e.target.value })} /></div>
              <div><label className="erp-label">Blood Group</label><input className="glass-input" value={staffForm.bloodGroup} onChange={(e) => setStaffForm({ ...staffForm, bloodGroup: e.target.value })} /></div>
              <div><label className="erp-label">Aadhaar No.</label><input className="glass-input font-mono" value={staffForm.aadhaarNo} onChange={(e) => setStaffForm({ ...staffForm, aadhaarNo: e.target.value })} /></div>
              <div><label className="erp-label">Mother's Name</label><input className="glass-input" value={staffForm.motherName} onChange={(e) => setStaffForm({ ...staffForm, motherName: e.target.value })} /></div>
              <div><label className="erp-label">Emergency Phone</label><input className="glass-input" value={staffForm.emergencyContactPhone} onChange={(e) => setStaffForm({ ...staffForm, emergencyContactPhone: e.target.value })} /></div>
            </div>
          )}

          {mode === "staff" && section === "qualifications" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="erp-label">Highest Qualification</label><input className="glass-input" value={staffForm.highestQualification} onChange={(e) => setStaffForm({ ...staffForm, highestQualification: e.target.value })} /></div>
              <div><label className="erp-label">Experience (Years)</label><input className="glass-input" value={staffForm.experienceYears} onChange={(e) => setStaffForm({ ...staffForm, experienceYears: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="erp-label">Permanent Address</label><input className="glass-input" value={staffForm.permanentAddress} onChange={(e) => setStaffForm({ ...staffForm, permanentAddress: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="erp-label">Bank / Payroll Reference</label><input className="glass-input" value={staffForm.bankAccountRef} onChange={(e) => setStaffForm({ ...staffForm, bankAccountRef: e.target.value })} /></div>
            </div>
          )}

          {section === "documents" && (
            <div className="space-y-4">
              <form onSubmit={handleAddDoc} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-4">
                  <label className="erp-label">Document Type</label>
                  <select className="glass-input" value={docType} onChange={(e) => setDocType(e.target.value)}>
                    {docOptions.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="erp-label">Reference No.</label>
                  <input className="glass-input" value={docRef} onChange={(e) => setDocRef(e.target.value)} placeholder="Optional" />
                </div>
                <div className="sm:col-span-3">
                  <label className="erp-label">File</label>
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="text-xs" onChange={(e) => setDocFile(e.target.files?.[0] || null)} />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={saving} className="erp-btn erp-btn-primary w-full">Upload</button>
                </div>
              </form>

              <div className="erp-table-container">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Ref</th>
                      <th>File</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeDocs.length === 0 ? (
                      <tr><td colSpan={5} className="erp-table-empty">No documents attached.</td></tr>
                    ) : (
                      activeDocs.map((d) => (
                        <tr key={d.id}>
                          <td>{d.docType}</td>
                          <td className="font-mono text-xs">{d.docNumber || "—"}</td>
                          <td className="text-xs">{d.fileName}</td>
                          <td><span className="erp-badge erp-badge-success">{d.status}</span></td>
                          <td>
                            <button type="button" onClick={() => handleRemoveDoc(d.id)} className="text-xs hover:underline" style={{ color: "var(--danger-text)" }}>
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-3 border-t" style={{ borderColor: "var(--glass-surface-border)" }}>
            <button type="button" disabled={saving || !selectedKey} onClick={handleSave} className="erp-btn erp-btn-primary">
              {saving ? "Saving..." : "Save Extended Profile"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}