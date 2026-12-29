const fs = require("fs");
const path = require("path");

const LOG_DIR = path.resolve(__dirname, "..", "..", "logs");
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB simple rotation
const SENSITIVE_KEYS = new Set([
  "password",
  "temppassword",
  "temporarypassword",
  "token",
  "refreshtoken",
  "accesstoken",
  "otp",
  "authorization",
  "cookie",
  "csrf",
]);

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function redact(value, depth = 0) {
  if (depth > 3 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(String(k).toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redact(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function writeLine(fileName, level, message, meta) {
  try {
    ensureLogDir();
    const filePath = path.join(LOG_DIR, fileName);
    try {
      const stat = fs.statSync(filePath);
      if (stat.size >= MAX_BYTES) {
        const prevPath = `${filePath}.prev`;
        if (fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
        fs.renameSync(filePath, prevPath);
      }
    } catch {
      // file does not exist yet
    }

    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message: String(message || ""),
      ...(meta ? { meta: redact(meta) } : {}),
    };
    fs.appendFileSync(filePath, `${JSON.stringify(entry)}\n`, "utf8");
  } catch {
    // Logging must never crash the API server
  }
}

function logError(errOrMsg, meta) {
  const isErr = errOrMsg instanceof Error;
  const msg = isErr ? `${errOrMsg.name}: ${errOrMsg.message}` : String(errOrMsg || "Error");
  const fullMeta = {
    ...(meta || {}),
    ...(isErr && errOrMsg.stack ? { stack: errOrMsg.stack.split("\n").slice(0, 8).join(" | ") } : {}),
  };
  writeLine("error.log", "ERROR", msg, fullMeta);
}

function logWarn(message, meta) {
  writeLine("app.log", "WARN", message, meta);
}

function logInfo(message, meta) {
  writeLine("app.log", "INFO", message, meta);
}

module.exports = { logError, logWarn, logInfo, LOG_DIR };