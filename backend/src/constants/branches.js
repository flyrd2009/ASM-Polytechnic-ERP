const ASM_BRANCHES = [
  { code: "1634ME", shortTab: "Mech Engg (1634)", name: "Mechanical Engineering (BTE Code-1634)" },
  { code: "1634EC", shortTab: "ECE (1634)", name: "Electronics & Communication Engineering (BTE Code-1634)" },
  { code: "1695CE", shortTab: "Civil Engg (1695)", name: "Civil Engineering (BTE Code-1695)" },
  { code: "1695EE", shortTab: "Electrical Engg (1695)", name: "Electrical Engineering (BTE Code-1695)" },
  { code: "1695CS", shortTab: "CSE (1695)", name: "Computer Science & Engineering (BTE Code-1695)" },
  { code: "1695MA", shortTab: "Mech Automobile (1695)", name: "Mechanical Engineering (Automobile) (BTE Code-1695)" },
  { code: "1695MP", shortTab: "Mech Production (1695)", name: "Mechanical Engineering (Production) (BTE Code-1695)" },
];

const ASM_BRANCH_NAMES = ASM_BRANCHES.map((b) => b.name);

const LEGACY_BRANCH_MAP = {
  "computer engineering": "Computer Science & Engineering (BTE Code-1695)",
  "computer science & engineering": "Computer Science & Engineering (BTE Code-1695)",
  "computer science and engineering": "Computer Science & Engineering (BTE Code-1695)",
  "cse": "Computer Science & Engineering (BTE Code-1695)",
  "mechanical engineering": "Mechanical Engineering (BTE Code-1634)",
  "mechanical engineering (automobile)": "Mechanical Engineering (Automobile) (BTE Code-1695)",
  "mechanical engineering (production)": "Mechanical Engineering (Production) (BTE Code-1695)",
  "civil engineering": "Civil Engineering (BTE Code-1695)",
  "electrical engineering": "Electrical Engineering (BTE Code-1695)",
  "electronics engineering": "Electronics & Communication Engineering (BTE Code-1634)",
  "electronics & communication engineering": "Electronics & Communication Engineering (BTE Code-1634)",
};

const LEGACY_BRANCH_NAMES = [
  "Computer Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
  "Electronics Engineering",
];

// Accepts both canonical 7 BTE names and legacy 5 names so existing SQLite rows stay valid
const ALL_ACCEPTED_BRANCHES = Array.from(new Set([...ASM_BRANCH_NAMES, ...LEGACY_BRANCH_NAMES]));
const SEMESTERS = [1, 2, 3, 4, 5, 6];

function normalizeBranchName(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  const exact = ASM_BRANCHES.find(
    (b) =>
      b.name.toLowerCase() === lower ||
      b.code.toLowerCase() === lower ||
      b.shortTab.toLowerCase() === lower
  );
  if (exact) return exact.name;

  if (LEGACY_BRANCH_MAP[lower]) return LEGACY_BRANCH_MAP[lower];

  const stripped = lower.replace(/\(\s*bte\s*code[-\s]*\d+\s*\)/gi, "").replace(/\s+/g, " ").trim();
  if (LEGACY_BRANCH_MAP[stripped]) return LEGACY_BRANCH_MAP[stripped];

  const strippedMatch = ASM_BRANCHES.find(
    (b) => b.name.toLowerCase().replace(/\(\s*bte\s*code[-\s]*\d+\s*\)/gi, "").replace(/\s+/g, " ").trim() === stripped
  );
  return strippedMatch ? strippedMatch.name : null;
}

module.exports = {
  ASM_BRANCHES,
  ASM_BRANCH_NAMES,
  LEGACY_BRANCH_NAMES,
  ALL_ACCEPTED_BRANCHES,
  SEMESTERS,
  normalizeBranchName,
};
