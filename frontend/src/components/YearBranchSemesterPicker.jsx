import { useAuth } from "../context/AuthContext";
import { ASM_BRANCHES } from "../constants/branches";
import { filterBranchesForUser, getLockedFacultyBranch } from "../utils/branchScope";

export const YEAR_OPTIONS = [
  { value: "1st Year", label: "1st Year (Common)", requiresBranch: false, semesters: [1, 2] },
  { value: "2nd Year", label: "2nd Year", requiresBranch: true, semesters: [3, 4] },
  { value: "3rd Year", label: "3rd Year", requiresBranch: true, semesters: [5, 6] },
];

export function getSemestersForYear(year) {
  const found = YEAR_OPTIONS.find((y) => y.value === year);
  return found ? found.semesters : [];
}

export function yearRequiresBranch(year) {
  const found = YEAR_OPTIONS.find((y) => y.value === year);
  return Boolean(found?.requiresBranch);
}

/**
 * Formats into a single clean string (e.g. for Library Book Category):
 *  - 1st Year -> "1st Year / Sem 1"
 *  - 2nd Year -> "2nd Year / Mechanical Engineering / Sem 3"
 */
export function formatCategoryLabel({ year, branch, semester }) {
  if (!year) return "";
  const parts = [year];
  if (yearRequiresBranch(year) && branch) parts.push(branch);
  if (semester) parts.push(`Sem ${semester}`);
  return parts.join(" / ");
}

/**
 * Parses a saved category string back into { year, branch, semester }.
 */
export function parseCategoryLabel(label = "") {
  const raw = String(label || "").trim();
  const yearMatch = raw.match(/\b(1st|2nd|3rd)\s*Year\b/i);
  const semMatch = raw.match(/\bSem(?:ester)?\s*([1-6])\b/i);
  const year = yearMatch ? `${yearMatch[1]} Year` : "";
  const semester = semMatch ? Number(semMatch[1]) : "";
  let branch = "";
  if (year && yearRequiresBranch(year)) {
    const matched = ASM_BRANCHES.find((b) => raw.toLowerCase().includes(String(b.name).toLowerCase()));
    if (matched) branch = matched.name;
  }
  return { year, branch, semester };
}

export default function YearBranchSemesterPicker({
  year = "",
  branch = "",
  semester = "",
  onChange,
  includeAllOption = false,
  className = "",
}) {
  const { user } = useAuth();
  const lockedBranch = getLockedFacultyBranch(user);
  const requiresBranch = yearRequiresBranch(year);
  const semesters = getSemestersForYear(year);

  function handleYearChange(nextYear) {
    const nextSemesters = getSemestersForYear(nextYear);
    const nextBranch = yearRequiresBranch(nextYear) ? branch : "";
    const nextSem = nextSemesters.includes(Number(semester)) ? Number(semester) : "";
    onChange?.({
      year: nextYear,
      branch: nextBranch,
      semester: nextSem,
      category: formatCategoryLabel({ year: nextYear, branch: nextBranch, semester: nextSem }),
    });
  }

  function handleBranchChange(nextBranch) {
    onChange?.({
      year,
      branch: nextBranch,
      semester: semester ? Number(semester) : "",
      category: formatCategoryLabel({ year, branch: nextBranch, semester }),
    });
  }

  function handleSemesterChange(val) {
    const nextSem = val ? Number(val) : "";
    onChange?.({
      year,
      branch: requiresBranch ? branch : "",
      semester: nextSem,
      category: formatCategoryLabel({ year, branch: requiresBranch ? branch : "", semester: nextSem }),
    });
  }

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${className}`}>
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
          Year
        </label>
        <select
          value={year}
          onChange={(e) = disabled={Boolean(lockedBranch)}> handleYearChange(e.target.value)}
          className="glass-input text-sm w-full"
        >
          <option value="">{includeAllOption ? "All Years" : "Select Year"}</option>
          {YEAR_OPTIONS.map((y) => (
            <option key={y.value} value={y.value}>
              {y.label}
            </option>
          ))}
        </select>
      </div>

      {requiresBranch && (
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
            Branch
          </label>
          <select
            value={typeof branch === "string" ? branch : (branch?.shortTab || branch?.code || branch?.name || "")}
            onChange={(e) = disabled={Boolean(lockedBranch)}> handleBranchChange(e.target.value)}
            className="glass-input text-sm w-full"
          >
            <option value="">{includeAllOption ? "All Branches" : "Select Branch"}</option>
            {ASM_BRANCHES.map((b) => (
              <option key={b.code || b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
          Semester
        </label>
        <select
          value={semester}
          onChange={(e) = disabled={Boolean(lockedBranch)}> handleSemesterChange(e.target.value)}
          disabled={!year}
          className="glass-input text-sm w-full"
        >
          <option value="">{includeAllOption ? "All Semesters" : "Select Semester"}</option>
          {semesters.map((s) => (
            <option key={s} value={s}>
              Sem {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}