import SeatHandoverPanel from "../../components/admin/SeatHandoverPanel";
import { useSearchParams } from "react-router-dom";
import { useFeedback } from "../../components/FeedbackProvider";
import { useEffect, useState, useCallback, useMemo } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import Avatar from "../../components/Avatar";
import DeleteUserModal from "../../components/admin/DeleteUserModal";
import EditUserModal from "../../components/admin/EditUserModal";
import DeleteParentModal from "../../components/admin/DeleteParentModal";
import EditParentModal from "../../components/admin/EditParentModal";
import ViewChildrenModal from "../../components/admin/ViewChildrenModal";
import ImportStudentsModal from "../../components/admin/ImportStudentsModal";
import StudentDetailsModal from "../../components/StudentDetailsModal";
import AddStaffModal from "../../components/admin/AddStaffModal";
import ImportStaffModal from "../../components/admin/ImportStaffModal";
import StaffDirectoryTab from "../../components/admin/StaffDirectoryTab";
import EnrollmentQueueTab from "../../components/admin/EnrollmentQueueTab";
import EnrollStudentForm, {
  ASM_BRANCHES,
  mergeStudentRegistrationMeta,
} from "../../components/EnrollStudentForm";
import {
  exportBranchWiseStudentsExcel,
  exportBranchWiseTeachersExcel,
} from "../../utils/asmExcelExport";
import { useRealtimeSync, notifyLocalTabs } from "../../hooks/useRealtimeSync";

const ROLES = ["admin", "faculty", "student", "parent", "accounts", "library"];

export default function AdminUsers() {
  const { confirmDialog } = useFeedback();
  const [activeTab, setActiveTab] = useState("users");
const [searchParams, setSearchParams] = useSearchParams();
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [adminForm, setAdminForm] = useState({ fullName: "", loginId: "", email: "", phone: "", password: "" });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [showImportStaff, setShowImportStaff] = useState(false);
  const [staffRefreshKey, setStaffRefreshKey] = useState(0); // "users" | "students" | "parents"

  // Users state
  const [users, setUsers] = useState([]);
  const adminAccounts = useMemo(
    () => (Array.isArray(users) ? users : []).filter((u) => String(u?.role || "").toLowerCase() === "admin"),
    [users]
  );
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);
  const [editUserTarget, setEditUserTarget] = useState(null);

  // Students state
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [showEnrollPopup, setShowEnrollPopup] = useState(false);
  const [showImportPopup, setShowImportPopup] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Parents state
  const [parents, setParents] = useState([]);
  const [loadingParents, setLoadingParents] = useState(false);
  const [parentSearch, setParentSearch] = useState("");
  const [deleteParentTarget, setDeleteParentTarget] = useState(null);
  const [editParentTarget, setEditParentTarget] = useState(null);
  const [viewChildrenTarget, setViewChildrenTarget] = useState(null);

  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      const { data } = await api.get("/admin/users", { params });
      setUsers(data.users || []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load users.") || "Could not load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [search, roleFilter]);

  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const { data } = await api.get("/students", {
        params: studentSearch ? { search: studentSearch } : {},
      });
      const rawList = Array.isArray(data?.students) ? data.students : [];
      setStudents(rawList.map(mergeStudentRegistrationMeta));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load students.") || "Could not load students.");
    } finally {
      setLoadingStudents(false);
    }
  }, [studentSearch]);

  const loadParents = useCallback(async () => {
    setLoadingParents(true);
    try {
      const { data } = await api.get("/parents", {
        params: parentSearch ? { search: parentSearch } : {},
      });
      setParents(data.parents || []);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load parents.") || "Could not load parents.");
    } finally {
      setLoadingParents(false);
    }
  }, [parentSearch]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && ["users", "staff", "students", "parents"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    if (searchParams.get("action") === "add-staff") {
      setActiveTab("staff");
      setShowAddStaff(true);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("action");
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    loadStudents();
    loadParents();
  }, [loadStudents, loadParents]);

  // Real-time auto-refresh across tabs and connected roles
  useRealtimeSync(["User", "Student", "Parent", "StudentDocument"], () => {
    loadUsers();
    if (activeTab === "students") loadStudents();
    if (activeTab === "parents") loadParents();
  });

  const filteredStudents = useMemo(() => {
    if (!branchFilter || branchFilter === "ALL") return students;
    return students.filter(
      (s) => (s.branch || "").toLowerCase() === branchFilter.toLowerCase()
    );
  }, [students, branchFilter]);

  async function handleExportEnrollmentData() {
    if (activeTab === "users" && roleFilter === "faculty") {
      const teachers = users.filter((u) => u.role === "faculty" || u.role === "teacher");
      exportBranchWiseTeachersExcel(teachers);
      return;
    }

    if (students.length > 0) {
      exportBranchWiseStudentsExcel(students, activeTab === "students" && branchFilter ? branchFilter : "ALL");
      return;
    }

    try {
      const { data } = await api.get("/students");
      const fullStudents = Array.isArray(data) ? data : data.students || [];
      if (fullStudents.length > 0) {
        exportBranchWiseStudentsExcel(fullStudents, "ALL");
        return;
      }
    } catch {
      // fallback to student users
    }

    const studentUsers = users
      .filter((u) => u.role === "student")
      .map((u) => ({
        ...u,
        studentId: u.loginId,
        enrollmentNo: u.loginId,
        branch: u.branch || "General",
      }));

    exportBranchWiseStudentsExcel(studentUsers, "ALL");
  }

  function handleStudentAndParentEnrolled(enrolledStudent, message) {
    if (message) setActionMsg(message);
    if (enrolledStudent) {
      setStudents((prev) => [enrolledStudent, ...prev]);
    }
    notifyLocalTabs("Student");
    loadUsers();
    loadStudents();
    loadParents();
  }

  async function handleUnlock(userId, name) {
    if (!(await confirmDialog({ title: "Please Confirm", message: `Unlock ${name}'s account? They will be required to set a new password.`, confirmText: "Confirm", danger: false }))) return;
    try {
      const { data } = await api.post(`/admin/users/${userId}/unlock`);
      setActionMsg(`${data.message} Temp password: ${data.tempPassword}`);
      notifyLocalTabs("User");
      loadUsers();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Unlock failed.") || "Unlock failed.");
    }
  }

  async function handleStatus(userId, status, name) {
    const verb = status === "disabled" ? "disable" : "enable";
    if (!(await confirmDialog({ title: "Please Confirm", message: `${verb === "disable" ? "Disable" : "Enable"} ${name}'s account?`, confirmText: "Confirm", danger: true }))) return;
    try {
      const { data } = await api.patch(`/admin/users/${userId}/status`, { status });
      setActionMsg(data.message);
      notifyLocalTabs("User");
      loadUsers();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Action failed.") || "Action failed.");
    }
  }

  async function handleResetPassword(userId, name) {
    if (!(await confirmDialog({ title: "Please Confirm", message: `Force a password reset for ${name} on next login?`, confirmText: "Confirm", danger: false }))) return;
    try {
      const { data } = await api.post(`/admin/users/${userId}/reset-password`);
      setActionMsg(`${data.message} Temp password: ${data.tempPassword}`);
      notifyLocalTabs("User");
      loadUsers();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Action failed.") || "Action failed.");
    }
  }

  async function handleDeleteUser(userId) {
    try {
      const { data } = await api.delete(`/admin/users/${userId}`);
      setActionMsg(data.message);
      setDeleteUserTarget(null);
      notifyLocalTabs("User");
      loadUsers();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Delete failed.") || "Delete failed.");
      setDeleteUserTarget(null);
    }
  }
  async function handleCreateAdmin(e) {
    e.preventDefault();
    setCreatingAdmin(true);
    setError("");
    try {
      const payload = {
        fullName: adminForm.fullName.trim(),
        loginId: adminForm.loginId.trim(),
        email: adminForm.email.trim(),
        phone: adminForm.phone.trim() || undefined,
        password: adminForm.password || undefined,
        role: "admin",
      };
      const { data } = await api.post("/admin/users", payload, { params: { showTempPassword: "1" } }); // ERP_ADMIN_SHOW_TEMP_PW
      const pwNote = data?.tempPassword ? ` | Temp Password: ${data.tempPassword}` : "";
      const mailNote = data?.mailSent === false ? ` (Email failed: ${data?.mailError || "check SMTP"})` : "";
      setActionMsg(`${data?.message || `Admin account ${payload.loginId} created.`}${pwNote}${mailNote}`);
      setAdminForm({ fullName: "", loginId: "", email: "", phone: "", password: "" });
      setShowAddAdmin(false);
      notifyLocalTabs("User");
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err, "Could not create admin account.") || "Could not create admin account.");
    } finally {
      setCreatingAdmin(false);
    }
  }

  async function handleDeleteParent(parentId) {
    try {
      const { data } = await api.delete(`/parents/${parentId}`);
      setActionMsg(data.message);
      setDeleteParentTarget(null);
      notifyLocalTabs("Parent");
      loadParents();
      loadUsers();
    } catch (err) {
      setActionMsg(getErrorMessage(err, "Delete failed.") || "Delete failed.");
      setDeleteParentTarget(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      <SeatHandoverPanel />
      {/* Header & Top Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Users &amp; Enrollment Management
          </h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Manage portal accounts, student profiles, documents, and linked parent accounts in real time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportEnrollmentData}
            className="erp-btn erp-btn-secondary"
          >
            Export Data
          </button>

          <button
            type="button"
            onClick={() => setShowImportPopup(true)}
            className="erp-btn erp-btn-secondary"
          >
            Import Data
          </button>
          {activeTab === "students" && (
            <button
              type="button"
              onClick={() => setShowEnrollPopup(true)}
              className="erp-btn erp-btn-primary"
            >
              + Enroll Student
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs inside Users: All Users | Students | Parents */}
      <div className="erp-tabs" role="tablist" aria-label="User categories">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "users"}
          onClick={() => setActiveTab("users")}
          className={`erp-tab ${activeTab === "users" ? "active" : ""}`}
        >
          All Users ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "staff"}
          onClick={() => setActiveTab("staff")}
          className={`erp-tab ${activeTab === "staff" ? "active" : ""}`}
        >
          Staff / Faculty
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "admins"}
          onClick={() => setActiveTab("admins")}
          className={`erp-tab ${activeTab === "admins" ? "active" : ""}`}
        >
          Admins ({adminAccounts.length})
        </button>
          <button type="button"
          role="tab"
          aria-selected={activeTab === "students"}
          onClick={() => setActiveTab("students")}
          className={`erp-tab ${activeTab === "students" ? "active" : ""}`}
        >
          Students ({students.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "parents"}
          onClick={() => setActiveTab("parents")}
          className={`erp-tab ${activeTab === "parents" ? "active" : ""}`}
        >
          Parents ({parents.length})
        </button>
      </div>

      {actionMsg && (
        <div className="erp-alert erp-alert-info" role="status">
          <span className="erp-alert-icon">i</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{actionMsg}</div>
          </div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span className="erp-alert-icon">âš </span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{error}</div>
          </div>
        </div>
      )}

            {/* SUB-TAB: ADMINS */}
{activeTab === "admins" && (
  <div className="space-y-3">
    <div className="flex justify-between items-center">
      <div className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>Administrator Accounts ({adminAccounts.length})</div>
      <button type="button" onClick={() => setShowAddAdmin(true)} className="erp-btn erp-btn-primary">+ Add Admin</button>
    </div>
    <div className="erp-card">
          <div className="erp-table-container" role="grid">
            <table className="erp-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Login ID</th>
                  <th scope="col">Role</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {adminAccounts.length === 0 ? (
                  <tr><td colSpan={5} className="erp-table-empty">No admin accounts found.</td></tr>
                ) : (
                  adminAccounts.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name || u.fullName || u.login_id || "Admin"}</td>
                      <td>{u.loginId || u.login_id || "-"}</td>
                      <td><span className="erp-badge erp-badge-info">Admin</span></td>
                      <td>{u.email || u.phone || "-"}</td>
                      <td>{u.status || "Active"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

{/* SUB-TAB 1: ALL USERS */}
      {activeTab === "users" && (
        <>
          <div className="flex gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, login ID, email..."
              className="glass-input flex-1"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="glass-input w-auto"
            >
              <option value="">All roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="erp-card">
            <div className="erp-table-container" role="grid">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Login ID</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={5} className="erp-table-empty">
                        <div className="flex items-center justify-center gap-2" style={{ color: "var(--text-muted)" }}>
                          <span className="spinner spinner-sm" />
                          Loading...
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="erp-table-empty">
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="flex items-center gap-2">
                            <Avatar photoUrl={u.photoUrl} name={u.fullName} size="w-7 h-7" text="text-xs" />
                            <span style={{ color: "var(--text-primary)" }}>{u.fullName}</span>
                          </div>
                        </td>
                        <td className="font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                          {u.loginId}
                        </td>
                        <td className="capitalize" style={{ color: "var(--text-secondary)" }}>
                          {u.role}
                        </td>
                        <td>
                          <span
                            className={`erp-badge ${
                              u.status === "active"
                                ? "erp-badge-success"
                                : u.status === "locked"
                                ? "erp-badge-warning"
                                : "erp-badge-neutral"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="space-x-2">
                          {u.status === "locked" && (
                            <button
                              onClick={() => handleUnlock(u.id, u.fullName)}
                              className="text-xs hover:underline"
                              style={{ color: "var(--brand-primary)" }}
                            >
                              Unlock
                            </button>
                          )}
                          <button
                            onClick={() => handleResetPassword(u.id, u.fullName)}
                            className="text-xs hover:underline"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            Reset PW
                          </button>
                          {String(u.role || "").toLowerCase() !== "admin" && (u.status === "disabled" ? (
                            <button
                              onClick={() => handleStatus(u.id, "active", u.fullName)}
                              className="text-xs hover:underline"
                              style={{ color: "var(--success-text)" }}
                            >
                              Enable
                            </button>
                          ) : (
                            <button
                              onClick={() => handleStatus(u.id, "disabled", u.fullName)}
                              className="text-xs hover:underline"
                              style={{ color: "var(--danger-text)" }}
                            >
                              Disable
                            </button>
                          ))}
                          <button
                            onClick={() => setEditUserTarget(u)}
                            className="text-xs hover:underline"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteUserTarget(u)}
                            className="text-xs hover:underline font-medium"
                            style={{ color: "var(--danger-text)" }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* SUB-TAB 2: STUDENTS (With Profile, Guardian, School, Family & Documents Modal) */}
      {activeTab === "staff" && (
        <StaffDirectoryTab
          refreshKey={staffRefreshKey}
          onOpenAdd={() => setShowAddStaff(true)}
          onOpenImport={() => setShowImportStaff(true)}
          onUnlock={handleUnlock}
          onStatus={handleStatus}
          onResetPassword={handleResetPassword}
          onEdit={(u) => setEditUserTarget(u)}
          onDelete={(u) => setDeleteUserTarget(u)}
        />
      )}
      {activeTab === "students" && (
        <>
          <div className="flex flex-col md:flex-row gap-3">
            <input
              type="search"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student by name, Student ID, or enrollment no..."
              className="glass-input flex-1"
            />
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="glass-input md:w-80"
            >
              <option value="">Select Branch</option>
              {ASM_BRANCHES.map((b) => (
                <option key={b.code} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="erp-card">
            <div className="erp-table-container" role="grid">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th scope="col">Student ID / Enrollment</th>
                    <th scope="col">Student Name</th>
                    <th scope="col">Father&apos;s Name</th>
                    <th scope="col">Branch</th>
                    <th scope="col">Sem</th>
                    <th scope="col">Status</th>
                    <th scope="col">Profile &amp; Docs</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingStudents ? (
                    <tr>
                      <td colSpan={7} className="erp-table-empty">
                        <div className="flex items-center justify-center gap-2" style={{ color: "var(--text-muted)" }}>
                          <span className="spinner spinner-sm" />
                          Loading students...
                        </div>
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="erp-table-empty">
                        No students found. Click <strong>+ Enroll Student</strong> or <strong>Import Data</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const fullName = s.User?.fullName || s.fullName || "—";
                      const studentId = s.studentId || s.User?.loginId || s.loginId || "—";
                      const photoUrl = s.User?.photoUrl || s.photoUrl;
                      return (
                        <tr
                          key={s.id || studentId}
                          onClick={() => setSelectedStudent(s)}
                          className="cursor-pointer hover:bg-slate-50/60"
                        >
                          <td>
                            <div className="font-mono text-xs font-semibold" style={{ color: "var(--brand-primary)" }}>
                              {studentId}
                            </div>
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                              {s.enrollmentNo || "Provisional"}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <Avatar photoUrl={photoUrl} name={fullName} size="w-8 h-8" text="text-xs" />
                              <div>
                                <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                                  {fullName}
                                </div>
                                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                                  {s.category || "GEN"} • {s.residenceType || "Day Scholar"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: "var(--text-secondary)" }}>
                            {s.fatherName || s.guardianName || "—"}
                          </td>
                          <td className="text-xs" style={{ color: "var(--text-secondary)" }}>
                            {s.branch}
                          </td>
                          <td className="font-mono" style={{ color: "var(--text-secondary)" }}>
                            {s.currentSemester}
                          </td>
                          <td>
                            <span className="erp-badge erp-badge-info">
                              {(s.admissionStatus || "active").replace("_", " ")}
                            </span>
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setSelectedStudent(s)}
                              className="erp-btn erp-btn-secondary erp-btn-sm"
                            >
                              Open 5 Sections
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* SUB-TAB 3: PARENTS */}
      {activeTab === "parents" && (
        <>
          <div className="flex gap-3">
            <input
              value={parentSearch}
              onChange={(e) => setParentSearch(e.target.value)}
              placeholder="Search parent name, phone, email..."
              className="glass-input flex-1"
            />
          </div>

          <div className="erp-card">
            <div className="erp-table-container" role="grid">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th scope="col">Parent Name</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Email</th>
                    <th scope="col">Children</th>
                    <th scope="col">Relation</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingParents ? (
                    <tr>
                      <td colSpan={7} className="erp-table-empty">
                        <div className="flex items-center justify-center gap-2" style={{ color: "var(--text-muted)" }}>
                          <span className="spinner spinner-sm" />
                          Loading parents...
                        </div>
                      </td>
                    </tr>
                  ) : parents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="erp-table-empty">
                        No parent records found.
                      </td>
                    </tr>
                  ) : (
                    parents.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div className="flex items-center gap-2">
                            <Avatar photoUrl={p.user?.photoUrl} name={p.fullName} size="w-7 h-7" text="text-xs" />
                            <span style={{ color: "var(--text-primary)" }}>{p.fullName}</span>
                          </div>
                        </td>
                        <td style={{ color: "var(--text-secondary)" }}>{p.phone}</td>
                        <td style={{ color: "var(--text-secondary)" }}>{p.email || "—"}</td>
                        <td>
                          <span className="font-medium" style={{ color: "var(--brand-primary)" }}>
                            {p.childrenCount || 0}
                          </span>
                        </td>
                        <td style={{ color: "var(--text-secondary)" }}>{p.relationToStudent || "Parent"}</td>
                        <td>
                          <span
                            className={`erp-badge ${
                              p.user?.status === "active" ? "erp-badge-success" : "erp-badge-neutral"
                            }`}
                          >
                            {p.user?.status || "active"}
                          </span>
                        </td>
                        <td className="space-x-2">
                          <button
                            onClick={() => setViewChildrenTarget(p)}
                            className="text-xs hover:underline"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            View Children
                          </button>
                          <button
                            onClick={() => setEditParentTarget(p)}
                            className="text-xs hover:underline"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteParentTarget(p)}
                            className="text-xs hover:underline font-medium"
                            style={{ color: "var(--danger-text)" }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Popup Modal for Student Enrollment */}
      <EnrollStudentForm
        isOpen={showEnrollPopup}
        existingStudents={students}
        onEnrolled={handleStudentAndParentEnrolled}
        onClose={() => setShowEnrollPopup(false)}
      />

      {/* Popup Modal for Bulk Excel Import */}
      <ImportStudentsModal
        open={showImportPopup}
        onClose={() => setShowImportPopup(false)}
        onSuccess={() => {
          notifyLocalTabs("Student");
          loadUsers();
          loadStudents();
          loadParents();
        }}
      />

        {showAddStaff && (
          <AddStaffModal
            isOpen={showAddStaff}
            existingUsers={users}
            onClose={() => setShowAddStaff(false)}
            onCreated={(msg) => {
              setShowAddStaff(false);
              setStaffRefreshKey((k) => k + 1);
              setActionMsg(typeof msg === "string" && msg ? msg : "Staff member added.");
              notifyLocalTabs("User");
              loadUsers();
            }}
          />
        )}

        {showImportStaff && (
          <ImportStaffModal
            isOpen={showImportStaff}
            onClose={() => setShowImportStaff(false)}
            onImported={(msg) => {
              setShowImportStaff(false);
              setStaffRefreshKey((k) => k + 1);
              setActionMsg(typeof msg === "string" && msg ? msg : "Staff imported.");
              notifyLocalTabs("User");
              loadUsers();
            }}
          />
        )}

      {/* 5-Section Student Profile, Guardian, School, Family & Documents Modal */}
      {selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
          onSaved={() => {
            loadStudents();
          }}
        />
      )}

      {editUserTarget && (
        <EditUserModal
          user={editUserTarget}
          onClose={() => setEditUserTarget(null)}
          onSaved={(msg) => {
            setActionMsg(msg);
            setEditUserTarget(null);
            notifyLocalTabs("User");
            loadUsers();
          }}
          onPhotoChanged={loadUsers}
        />
      )}

      {deleteUserTarget && (
        <DeleteUserModal
          user={deleteUserTarget}
          onCancel={() => setDeleteUserTarget(null)}
          onConfirm={() => handleDeleteUser(deleteUserTarget.id)}
        />
      )}

      {deleteParentTarget && (
        <DeleteParentModal
          parent={deleteParentTarget}
          onCancel={() => setDeleteParentTarget(null)}
          onConfirm={() => handleDeleteParent(deleteParentTarget.id)}
        />
      )}

      {editParentTarget && (
        <EditParentModal
          parent={editParentTarget}
          onClose={() => setEditParentTarget(null)}
          onSaved={(msg) => {
            setActionMsg(msg);
            setEditParentTarget(null);
            notifyLocalTabs("Parent");
            loadParents();
          }}
        />
      )}

      {viewChildrenTarget && (
        <ViewChildrenModal
          parent={viewChildrenTarget}
          onClose={() => setViewChildrenTarget(null)}
        />
      )}
      {showAddAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreateAdmin} className="erp-card w-full max-w-md p-6 space-y-3">
            <h2 className="text-lg font-bold">Add Admin Account</h2>
            <input required placeholder="Full Name" value={adminForm.fullName} onChange={(e) => setAdminForm((f) => ({ ...f, fullName: e.target.value }))} className="glass-input w-full" />
            <input required placeholder="Login ID (e.g. admin2)" value={adminForm.loginId} onChange={(e) => setAdminForm((f) => ({ ...f, loginId: e.target.value }))} className="glass-input w-full" />
            <input required type="email" placeholder="Email" value={adminForm.email} onChange={(e) => setAdminForm((f) => ({ ...f, email: e.target.value }))} className="glass-input w-full" />
            <input placeholder="Phone (optional)" value={adminForm.phone} onChange={(e) => setAdminForm((f) => ({ ...f, phone: e.target.value }))} className="glass-input w-full" />
            <input type="password" placeholder="Temporary Password (optional)" value={adminForm.password} onChange={(e) => setAdminForm((f) => ({ ...f, password: e.target.value }))} className="glass-input w-full" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddAdmin(false)} className="erp-btn erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={creatingAdmin} className="erp-btn erp-btn-primary">{creatingAdmin ? "Creating..." : "Create Admin"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
