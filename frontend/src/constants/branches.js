export const ASM_BRANCHES = [
  {
    code: "1634ME",
    shortTab: "Mech Engg (1634)",
    name: "Mechanical Engineering (BTE Code-1634)",
  },
  {
    code: "1634EC",
    shortTab: "ECE (1634)",
    name: "Electronics & Communication Engineering (BTE Code-1634)",
  },
  {
    code: "1695CE",
    shortTab: "Civil Engg (1695)",
    name: "Civil Engineering (BTE Code-1695)",
  },
  {
    code: "1695EE",
    shortTab: "Electrical Engg (1695)",
    name: "Electrical Engineering (BTE Code-1695)",
  },
  {
    code: "1695CS",
    shortTab: "CSE (1695)",
    name: "Computer Science & Engineering (BTE Code-1695)",
  },
  {
    code: "1695MA",
    shortTab: "Mech Automobile (1695)",
    name: "Mechanical Engineering (Automobile) (BTE Code-1695)",
  },
  {
    code: "1695MP",
    shortTab: "Mech Production (1695)",
    name: "Mechanical Engineering (Production) (BTE Code-1695)",
  },
];

export const ASM_BRANCH_NAMES = ASM_BRANCHES.map((b) => b.name);

export function getBranchExcelTabName(branchName) {
  const matched = ASM_BRANCHES.find(
    (b) => b.name.toLowerCase() === String(branchName || "").trim().toLowerCase()
  );
  if (matched) return matched.shortTab;
  return String(branchName || "Branch")
    .replace(/[:\\/?*[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31);
}
