const ROLE_ALIASES = {
  hod: ["hod", "head of department", "branch head"],
  "t&p": ["tp", "t&p", "placement", "training and placement", "tp_cell"],
  img: ["img", "media", "information"],
  admin: ["admin", "administrator", "system admin"],
  director: ["director", "principal"],
  admissions: ["admission", "admissions"],
  accounts: ["accounts", "account", "fee", "fees"],
  library: ["library", "librarian"],
  faculty: ["faculty", "teacher", "lecturer", "staff"],
  student: ["student", "scholar", "enrollment"],
  parent: ["parent", "guardian", "father", "mother"],
};

const BRANCH_ALIASES = {
  cse: ["cse", "cs", "computer", "computer science", "comp"],
  ece: ["ece", "electronics", "ec"],
  eee: ["eee", "electrical", "ee"],
  me: ["me", "mechanical", "mech"],
  ce: ["ce", "civil"],
  it: ["it", "information technology"],
};

function expandAliasTokens(token) {
  const out = new Set([token]);
  for (const group of [ROLE_ALIASES, BRANCH_ALIASES]) {
    for (const [key, list] of Object.entries(group)) {
      if (key === token || key.startsWith(token) || token.startsWith(key) || list.includes(token) || list.some((x) => x.startsWith(token))) {
        out.add(key);
        for (const item of list) out.add(item);
      }
    }
  }
  return Array.from(out);
}

export function normalizeSearchText(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    try {
      return Object.values(value).map(normalizeSearchText).join(" ");
    } catch {
      return "";
    }
  }
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9@._&/-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesSearchQuery(recordOrFields, query) {
  const q = normalizeSearchText(query);
  if (!q) return true;

  const tokens = q.split(" ").filter(Boolean);
  const haystack = Array.isArray(recordOrFields)
    ? recordOrFields.map(normalizeSearchText).join(" ")
    : normalizeSearchText(recordOrFields);

  if (!haystack) return false;

  return tokens.every((token) => {
    const candidates = expandAliasTokens(token);
    return candidates.some((cand) => haystack.includes(cand));
  });
}
