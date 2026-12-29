const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const srvPath = path.join(root, "backend", "src", "server.js");
const bakDir = process.env.ASM_LAN_BAK_DIR;

const orig = fs.readFileSync(srvPath, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
let next = orig;
const changes = [];

const oldCors = [
  'const corsOrigin = process.env.CLIENT_URL || (process.env.NODE_ENV === "production"',
  '  ? "https://your-production-domain.com"',
  '  : (origin, callback) => {',
  '      if (!origin || /^https?:\\/\\/localhost(:\\d+)?$/.test(origin) || /^https?:\\/\\/127\\.0\\.0\\.1(:\\d+)?$/.test(origin)) {',
  '        return callback(null, true);',
  '      }',
  '      callback(new Error("Not allowed by CORS"));',
  '    });',
].join("\n");

const newCors = [
  'function isAllowedLanOrigin(origin) {',
  '  try {',
  '    const u = new URL(origin);',
  '    if (u.protocol !== "http:" && u.protocol !== "https:") return false;',
  '    const h = u.hostname.toLowerCase();',
  '    return (',
  '      h === "localhost" ||',
  '      h === "127.0.0.1" ||',
  '      /^192\\.168\\.\\d{1,3}\\.\\d{1,3}$/.test(h) ||',
  '      /^10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$/.test(h) ||',
  '      /^172\\.(1[6-9]|2\\d|3[0-1])\\.\\d{1,3}\\.\\d{1,3}$/.test(h)',
  '    );',
  '  } catch {',
  '    return false;',
  '  }',
  '}',
  '',
  'const configuredOrigins = String(process.env.CLIENT_URL || "")',
  '  .split(",")',
  '  .map((s) => s.trim().replace(/\\/$/, ""))',
  '  .filter(Boolean);',
  'const isProd = process.env.NODE_ENV === "production";',
  'const allowLanCors = !isProd || process.env.ALLOW_LAN_CORS === "true";',
  '',
  'const corsOrigin = (origin, callback) => {',
  '  if (!origin) return callback(null, true);',
  '  const cleanOrigin = origin.replace(/\\/$/, "");',
  '  if (configuredOrigins.includes(cleanOrigin)) return callback(null, true);',
  '  if (allowLanCors && isAllowedLanOrigin(cleanOrigin)) return callback(null, true);',
  '  if (isProd && configuredOrigins.length === 0 && cleanOrigin === "https://your-production-domain.com") {',
  '    return callback(null, true);',
  '  }',
  '  return callback(new Error("Not allowed by CORS"));',
  '};',
].join("\n");

if (!next.includes("isAllowedLanOrigin")) {
  if (next.includes(oldCors)) {
    next = next.replace(oldCors, newCors);
    changes.push("corsOrigin (dev private LAN IPs + comma-separated CLIENT_URL)");
  } else {
    console.log("[SKIP] corsOrigin exact block match nahi hua — server.js check karein.");
  }
} else {
  console.log("[SKIP] server.js mein isAllowedLanOrigin pehle se hai.");
}

const oldListen = [
  '    httpServer = app.listen(PORT, () => {',
  '      if (process.env.LOG_STARTUP !== "false") console.log(`ASM ERP API running on port ${PORT}`);',
  '    });',
].join("\n");

const newListen = [
  '    httpServer = app.listen(PORT, "0.0.0.0", () => {',
  '      if (process.env.LOG_STARTUP !== "false") console.log(`ASM ERP API running on http://0.0.0.0:${PORT}`);',
  '    });',
].join("\n");

if (next.includes(oldListen)) {
  next = next.replace(oldListen, newListen);
  changes.push('app.listen bound to "0.0.0.0"');
}

if (next !== orig) {
  new vm.Script(next, { filename: srvPath });
  fs.mkdirSync(bakDir, { recursive: true });
  fs.copyFileSync(srvPath, path.join(bakDir, "backend__src__server.js"));
  fs.writeFileSync(srvPath, next, "utf8");
  console.log("[OK] Patched backend/src/server.js -> " + changes.join(", "));
} else {
  console.log("[INFO] server.js mein koi naya change nahi hua.");
}

const envPath = path.join(root, "backend", ".env");
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, "utf8");
  const isEnvProd = /^\s*NODE_ENV\s*=\s*["']?production["']?\s*$/m.test(envText);
  console.log("[CHECK] backend/.env NODE_ENV=production -> " + isEnvProd);
  if (isEnvProd) {
    console.log("[WARN] Plain http://<LAN-IP> par cookies save nahi hongi jab tak NODE_ENV=production hai. Testing ke liye development rakhein.");
  }
}