const { fn, col, where, Op, literal } = require("sequelize");

// Reduces any phone input ("+91 98765-43210", "098765 43210", "9876543210")
// to its digits. Matching is done on the LAST 10 digits so the same number
// is recognised regardless of country-code/zero-prefix/spacing differences,
// both for existing rows and new input.
function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits;
}

// A Sequelize `where` that matches users.phone against the given number,
// ignoring formatting. Combine with others via [Op.and].
function phoneMatch(raw) {
  const tail = normalizePhone(raw).slice(-10);
  if (tail.length < 7) {
    return where(literal("1"), 0);
  }
  // Standard SQL REPLACE works on both SQLite and PostgreSQL without regexp_replace
  let expr = col("phone");
  for (const ch of [" ", "-", "+", "(", ")", ".", "/"]) {
    expr = fn("REPLACE", expr, ch, "");
  }
  return where(expr, { [Op.like]: `%${tail}` });
}

module.exports = { normalizePhone, phoneMatch };
