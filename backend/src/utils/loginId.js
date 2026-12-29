// Shared student & parent login ID generator
// Student format: YearASMBranchRollNo (e.g. 2026ASMCS001)
// Parent format : P-YearASMBranchRollNo (e.g. P-2026ASMCS001)

const BRANCH_SHORT_CODES = [
  [/automobile|1695ma|\bma\b/i, "MA"],
  [/production|1695mp|\bmp\b/i, "MP"],
  [/computer\s*science|\bcse\b|1695cs|\bcs\b/i, "CS"],
  [/electronics|1634ec|1695ec|\bece\b|\bec\b/i, "EC"],
  [/electrical|1695ee|\bee\b/i, "EE"],
  [/mechanical|1634me|1695me|\bme\b/i, "ME"],
  [/civil|1695ce|\bce\b/i, "CE"],
  [/information\s*tech|1695it|\bit\b/i, "IT"],
];

function extractBranchShortCode(branchInput) {
  const raw = String(branchInput || "").trim();
  if (!raw) return "GN";
  const cleaned = raw.replace(/\([^)]*\)/g, " ").trim();
  for (const [re, code] of BRANCH_SHORT_CODES) {
    if (re.test(raw) || re.test(cleaned)) return code;
  }
  const lettersOnly = cleaned.replace(/1695/g, "").replace(/[^a-zA-Z]/g, "").toUpperCase();
  return lettersOnly.slice(0, 4) || "GN";
}

function normalizeYear(yearInput) {
  const digits = String(yearInput || "").replace(/\D/g, "");
  if (digits.length >= 4) return digits.slice(0, 4);
  if (digits.length === 2) return "20" + digits;
  return String(new Date().getFullYear());
}

function normalizeRollNo(rollInput, padWidth = 3) {
  const raw = String(rollInput || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!raw) return "001";
  if (/^\d+$/.test(raw)) return raw.padStart(padWidth, "0");
  return raw;
}

function formatStudentLoginId({ year, branch, rollNo }) {
  const yyyy = normalizeYear(year);
  const branchCode = extractBranchShortCode(branch);
  const roll = normalizeRollNo(rollNo, 3);
  return yyyy + "ASM" + branchCode + roll;
}

function formatParentLoginId(studentLoginId) {
  const id = String(studentLoginId || "").trim().toUpperCase();
  if (!id) return "";
  return id.startsWith("P-") ? id : "P-" + id;
}

module.exports = {
  extractBranchShortCode,
  normalizeYear,
  normalizeRollNo,
  formatStudentLoginId,
  formatParentLoginId,
};
