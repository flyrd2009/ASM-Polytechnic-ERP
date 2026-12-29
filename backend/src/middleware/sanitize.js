// Replaces xss-clean, which is unmaintained and crashes on current Express
// 4.x versions: Express made `req.query` a getter-only property (as part of
// hardening against prototype-pollution attacks), and xss-clean tries to do
// `req.query = <new object>` — a whole-object reassignment — which throws
// `TypeError: Cannot set property query of #<IncomingMessage> which has
// only a getter` on the very first request that reaches it.
//
// This does the same job (strip script/HTML injection attempts from string
// input) but only ever mutates VALUES inside req.body/req.query/req.params,
// never reassigns the objects themselves — which is safe under a getter too.

// Fields that are meant to be stored verbatim (names, addresses, guardian
// names, reasons, notes). Stripping HTML from these used to corrupt real
// data — e.g. a guardian named "O'Brien" was fine, but a student whose
// guardian worked at "Smith & Co." or a leave reason mentioning "<care>" got
// mangled silently. These are validated and parameterized before reaching
// the DB, so the real defense against stored XSS is escaping at render
// time (which this JSON API does not do — it returns raw values for the
// frontend to render safely), not stripping at ingest.
const PRESERVE_FIELDS = new Set([
  "fullName",
  "guardianName",
  "address",
  "reason",
  "adminNote",
  "title",
  "description",
  "content",
  "body",
  "name",
  "fileName",
]);

// Only strip the specific, high-risk payloads — a bare <script> tag or an
// event-handler attribute. Anything else (a stray "<" in a name, a "<3"
// heart in a note) is left alone so legitimate input isn't corrupted.
const DANGEROUS_PATTERNS = [
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /<\s*(iframe|object|embed|applet|meta|link|base|form|input|button|svg)\b[^>]*>/gi,
  /\son\w+\s*=\s*["'][^"']*["']/gi,
  /javascript:\s*/gi,
];

function sanitizeValue(value, key) {
  if (typeof value !== "string") return value;
  if (key && PRESERVE_FIELDS.has(key)) return value.trim();
  let out = value;
  for (const re of DANGEROUS_PATTERNS) out = out.replace(re, "");
  return out.trim();
}

function sanitizeInput(req, res, next) {
  if (req.body && typeof req.body === "object") {
    for (const key of Object.keys(req.body)) {
      req.body[key] = sanitizeValue(req.body[key], key);
    }
  }
  if (req.query && typeof req.query === "object") {
    for (const key of Object.keys(req.query)) {
      req.query[key] = sanitizeValue(req.query[key], key);
    }
  }
  if (req.params && typeof req.params === "object") {
    for (const key of Object.keys(req.params)) {
      req.params[key] = sanitizeValue(req.params[key], key);
    }
  }
  next();
}

module.exports = { sanitizeInput };