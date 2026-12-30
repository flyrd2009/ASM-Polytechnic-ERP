const ROLL_NO_REGEX = /^\d{2}ASM[A-Z]{2,6}\d{1,5}$/;
const ENROLLMENT_REGEX = /^E\d{2}\d{5,9}(?:000\d{2}|0000\d)$/;

function normalizeId(value) {
  return String(value ?? "").trim().toUpperCase();
}

function normalizeEnrollmentNo(value) {
  return normalizeId(value);
}

function isValidRollNo(value) {
  return ROLL_NO_REGEX.test(normalizeId(value));
}

function isValidEnrollmentNo(value) {
  return ENROLLMENT_REGEX.test(normalizeId(value));
}

function parseEnrollmentNo(value) {
  const normalized = normalizeEnrollmentNo(value);
  const match = normalized.match(/^E(\d{2})(\d{5,9})(000\d{2}|0000\d)$/);
  if (!match) return null;
  return {
    enrollmentNo: normalized,
    batchYear: match[1],
    branchAndCollegeCode: match[2],
    serial: match[3],
  };
}

module.exports = {
  ROLL_NO_REGEX,
  ENROLLMENT_REGEX,
  normalizeId,
  normalizeEnrollmentNo,
  isValidRollNo,
  isValidEnrollmentNo,
  parseEnrollmentNo,
};
