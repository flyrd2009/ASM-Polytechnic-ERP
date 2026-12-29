const bcrypt = require("bcryptjs");

async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plain, salt);
}

async function comparePassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

// Relaxed rule: at least 6 characters with a letter and a number
function isStrongPassword(password) {
  const rules = [
    { test: /.{6,}/, msg: "at least 6 characters" },
    { test: /[A-Za-z]/, msg: "a letter" },
    { test: /[0-9]/, msg: "a number" },
  ];
  const failed = rules.filter((r) => !r.test.test(password)).map((r) => r.msg);
  return { valid: failed.length === 0, missing: failed };
}

// Generates a simple readable 8-character temp password (e.g. Asm48291)
function generateTempPassword() {
  const digits = Math.floor(10000 + Math.random() * 90000);
  return `Asm${digits}`;
}

module.exports = { hashPassword, comparePassword, isStrongPassword, generateTempPassword };