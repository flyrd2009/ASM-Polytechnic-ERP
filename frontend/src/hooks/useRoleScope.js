import { useMemo } from "react";
import { useAuth } from "../context/AuthContext";

function readStoredUser() {
  try {
    const directRole = localStorage.getItem("role");
    for (const key of ["user", "authUser", "erp_user", "auth"]) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const candidate = parsed?.user || parsed?.data || parsed;
      if (candidate && (candidate.role || candidate.fullName || candidate.branch)) {
        return {
          ...candidate,
          role: candidate.role || directRole || "",
        };
      }
    }
    if (directRole) return { role: directRole };
  } catch (_) {}
  return null;
}

export function useRoleScope() {
  const auth = useAuth ? useAuth() : null;

  return useMemo(() => {
    const activeUser = auth?.user || readStoredUser() || null;
    const role = String(activeUser?.role || activeUser?.user?.role || "").toLowerCase();
    const isStudent = role === "student";
    const isParent = role === "parent";
    const isFaculty = role === "faculty";
    const isAdmin = ["admin", "director", "hod", "super_admin"].includes(role);
    const isScopedViewer = isStudent || isParent;

    const branch = String(
      activeUser?.branch ||
      activeUser?.department ||
      activeUser?.student?.branch ||
      ""
    ).trim();

    const semester = String(
      activeUser?.currentSemester ||
      activeUser?.semester ||
      activeUser?.student?.currentSemester ||
      ""
    ).trim();

    return {
      user: activeUser,
      role,
      isStudent,
      isParent,
      isFaculty,
      isAdmin,
      isScopedViewer,
      branch,
      semester,
    };
  }, [auth?.user]);
}