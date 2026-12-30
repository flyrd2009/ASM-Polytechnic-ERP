export function normalizeBranchCode(value = "") {
  const raw = String(value || "").trim().toUpperCase();
  if (!raw) return "";
  const match = raw.match(/\b(CSE|IT|ECE|EE|ME|CE|AI|ML|DS|CS)\b/);
  return match ? match[1] : raw.split(/[\s(/-]+/)[0];
}

export function getLockedFacultyBranch(user) {
  const role = String(user?.role || "").toLowerCase();
  if (role !== "faculty") return null; // admin / director unrestricted unless explicitly scoped
  return normalizeBranchCode(user?.branch || user?.department || user?.hodBranch || "");
}

export function filterBranchesForUser(branches = [], user) {
  const locked = getLockedFacultyBranch(user);
  if (!locked) return Array.isArray(branches) ? branches : [];
  return (Array.isArray(branches) ? branches : []).filter((b) => {
    const code = normalizeBranchCode(typeof b === "string" ? b : b?.code || b?.shortCode || b?.name || b?.branch || "");
    return code === locked;
  });
}
