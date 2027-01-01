import { useState, useEffect, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../utils/apiError";
import Avatar from "../Avatar";
import { mergeStaffMeta } from "./AddStaffModal";
import { ASM_BRANCHES } from "../EnrollStudentForm";
import { useRealtimeSync } from "../../hooks/useRealtimeSync";

const STAFF_ROLES = new Set(["faculty", "teacher", "accounts", "library"]);

const ROLE_BADGE = {
  faculty: "erp-badge-primary",
  teacher: "erp-badge-primary",
  accounts: "erp-badge-warning",
  library: "erp-badge-info",
  admin: "erp-badge-info",
};

export default function StaffDirectoryTab({
  refreshKey = 0,
  onOpenAdd,
  onOpenImport,
  onUnlock,
  onStatus,
  onResetPassword,
  onEdit,
  onDelete,
}) {
  const { user: currentUser } = useAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/users");
      const allUsers = Array.isArray(data?.users) ? data.users : [];
      const onlyStaff = allUsers
        .filter((u) => STAFF_ROLES.has(String(u.role || "").toLowerCase()))
        .map(mergeStaffMeta);
      setStaff(onlyStaff);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load staff & faculty list."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff, refreshKey]);

  useRealtimeSync(["User"], loadStaff);

  const stats = useMemo(() => {
    let faculty = 0;
    let accounts = 0;
    let library = 0;
    let admin = 0;
    for (const s of staff) {
      const r = String(s.role || "").toLowerCase();
      if (r === "faculty" || r === "teacher") faculty += 1;
      else if (r === "accounts") accounts += 1;
      else if (r === "library") library += 1;
    }
    return { total: staff.length, faculty, accounts, library };
  }, [staff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      const r = String(s.role || "").toLowerCase();
      if (roleFilter === "faculty" && r !== "faculty" && r !== "teacher") return false;
      if (roleFilter !== "ALL" && roleFilter !== "faculty" && r !== roleFilter) return false;
      if (branchFilter !== "ALL" && String(s.department || "").toUpperCase() !== branchFilter.toUpperCase()) return false;
      if (q) {
        const hay = `${s.fullName || ""} ${s.loginId || ""} ${s.email || ""} ${s.phone || ""} ${s.designation || ""} ${s.department || ""}`.toLowerCase();
        return matchesSearchQuery(hay, q);
      }
      return true;
    });
  }, [staff, search, roleFilter]);

  function handleExportExcel() {
    if (filtered.length === 0) return;
    const rows = filtered.map((s) => ({
      "Login ID": s.loginId || "",
      "Full Name": s.fullName || "",
      Role: s.role || "",
      Designation: s.designation || "",
      "Department / Branch": s.department || "",
      Email: s.email || "",
      Phone: s.phone || "",
      Qualification: s.qualification || "",
      "Employment Type": s.employmentType || "",
      Category: s.category || "",
      "Joining Date": s.joiningDate || "",
      Status: s.status || "active",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Staff & Faculty");
    XLSX.writeFile(wb, "ASM_Staff_Faculty_Directory.xlsx");
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Total Staff</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>{stats.total}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Faculty</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--brand-primary)" }}>{stats.faculty}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>Accounts</div>
          <div className="text-2xl font-bold mt-1" style={{ color: "var(--warning-text)" }}>{stats.accounts}</div>
        </div>
      </div>

      {/* Action Bar & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 flex-1 min-w-[240px]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Login ID, name, dept, email..."
            className="glass-input flex-1 min-w-[200px]"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="glass-input w-auto"
          >
            <option value="ALL">All Staff Roles</option>
            <option value="faculty">Faculty</option>
            <option value="accounts">Accounts</option>
            <option value="library">Library</option>
            </select>
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="glass-input w-auto">
              <option value="ALL">All Branches</option>
              {(ASM_BRANCHES || []).map((b) => <option key={b.code || b.name} value={b.code || b.name}>{b.name || b.code}</option>)}
            </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenImport?.()}
            className="erp-btn erp-btn-secondary erp-btn-sm"
          >
            Import Staff Excel
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="erp-btn erp-btn-secondary erp-btn-sm disabled:opacity-50"
          >
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => onOpenAdd?.()}
            className="erp-btn erp-btn-primary erp-btn-sm"
          >
            + Add Staff / Faculty
          </button>
        </div>
      </div>

      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span>!</span>
          <div>{error}</div>
        </div>
      )}

      {/* Staff Table */}
      <div className="erp-card">
        <div className="erp-table-container">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Login ID</th>
                <th>Role</th>
                <th>Dept / Designation</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="erp-table-empty">Loading staff &amp; faculty...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="erp-table-empty">
                    No staff / faculty accounts found. Click "+ Add Staff / Faculty" or "Import Staff Excel" to add.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const status = String(s.status || "active").toLowerCase();
                  const isSelf = currentUser?.id && s.id === currentUser.id;
                  return (
                    <tr key={s.id || s.loginId}>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar photoUrl={s.photoUrl} name={s.fullName || s.loginId} size="w-7 h-7" text="text-xs" /> <div>
                            <div className="font-medium text-sm" style={{ color: "var(--text-primary)" }}>
                              {s.fullName || "-"}
                            </div>
                            {s.employmentType && (
                              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                                {s.employmentType}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-xs">{s.loginId}</td>
                      <td>
                        <span className={`erp-badge capitalize ${ROLE_BADGE[String(s.role || "").toLowerCase()] || "erp-badge-neutral"}`}>
                          {s.role}
                        </span>
                      </td>
                      <td className="text-xs">
                        <div className="font-medium"><Avatar photoUrl={s.photoUrl} name={s.fullName || s.loginId} size="w-7 h-7" text="text-xs" /> {s.designation || "-"}</div>
                        <div style={{ color: "var(--text-muted)" }}>{s.department || "-"}</div>
                      </td>
                      <td className="text-xs">
                        <div><Avatar photoUrl={s.photoUrl} name={s.fullName || s.loginId} size="w-7 h-7" text="text-xs" /> {s.email || "-"}</div>
                        <div className="font-mono" style={{ color: "var(--text-muted)" }}>{s.phone || "-"}</div>
                      </td>
                      <td>
                        <span
                          className={`erp-badge capitalize ${
                            status === "active"
                              ? "erp-badge-success"
                              : status === "locked"
                              ? "erp-badge-danger"
                              : "erp-badge-warning"
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="space-x-2 whitespace-nowrap text-xs">
                        {onEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(s)}
                            className="hover:underline font-medium"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            Edit
                          </button>
                        )}
                        {onUnlock && status === "locked" && (
                          <button
                            type="button"
                            onClick={() => onUnlock(s.id, s.fullName)}
                            className="hover:underline font-medium"
                            style={{ color: "var(--success-text)" }}
                          >
                            Unlock
                          </button>
                        )}
                        {onResetPassword && (
                          <button
                            type="button"
                            onClick={() => onResetPassword(s.id, s.fullName)}
                            className="hover:underline font-medium"
                            style={{ color: "var(--warning-text)" }}
                          >
                            Reset PW
                          </button>
                        )}
                        {onStatus && !isSelf && (
                          <button
                            type="button"
                            onClick={() => onStatus(s.id, status === "disabled" ? "active" : "disabled", s.fullName)}
                            className="hover:underline font-medium"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {status === "disabled" ? "Enable" : "Disable"}
                          </button>
                        )}
                        {onDelete && !isSelf && (
                          <button
                            type="button"
                            onClick={() => onDelete(s)}
                            className="hover:underline font-medium"
                            style={{ color: "var(--danger-text)" }}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}