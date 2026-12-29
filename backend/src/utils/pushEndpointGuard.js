const dns = require("dns");
const net = require("net");

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa"];

function isPrivateOrReservedIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC 1918
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 168) return true; // RFC 1918
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast / reserved / broadcast
  return false;
}

function isPrivateOrReservedIp(rawIp) {
  const ip = String(rawIp || "").split("%")[0].trim().toLowerCase();
  const ver = net.isIP(ip);
  if (ver === 4) return isPrivateOrReservedIpv4(ip);
  if (ver === 6) {
    if (ip === "::" || ip === "::1") return true;
    // IPv4-mapped IPv6 (dotted quad or hex form)
    const mappedQuad = ip.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mappedQuad) return isPrivateOrReservedIpv4(mappedQuad[1]);
    const mappedHex = ip.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateOrReservedIpv4(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
    }
    const firstHextet = parseInt(ip.split(":")[0] || "0", 16);
    if (firstHextet >= 0xfc00 && firstHextet <= 0xfdff) return true; // Unique local
    if (firstHextet >= 0xfe80 && firstHextet <= 0xfebf) return true; // Link-local
    if (firstHextet >= 0xff00) return true; // Multicast
    if (/^2001:0?db8:/.test(ip)) return true; // Documentation
    return false;
  }
  return true;
}

function validatePushEndpointUrl(raw) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) {
    return { ok: false, reason: "Invalid push endpoint length." };
  }
  let u;
  try {
    u = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "Invalid push endpoint URL." };
  }
  if (u.protocol !== "https:") {
    return { ok: false, reason: "Push endpoint must use HTTPS." };
  }
  if (u.username || u.password) {
    return { ok: false, reason: "Push endpoint must not include credentials." };
  }
  if (u.port && u.port !== "443") {
    return { ok: false, reason: "Push endpoint must use standard HTTPS port 443." };
  }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!host || host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, reason: "Local or internal push endpoints are not allowed." };
  }
  if (!host.includes(".")) {
    return { ok: false, reason: "Push endpoint hostname must be a public domain." };
  }
  if (net.isIP(host) !== 0) {
    return { ok: false, reason: "Raw IP push endpoints are not allowed." };
  }
  return { ok: true, hostname: host, url: u.toString() };
}

async function assertPublicPushEndpoint(raw, { requireDns = true } = {}) {
  const check = validatePushEndpointUrl(raw);
  if (!check.ok) return check;
  try {
    const records = await dns.promises.lookup(check.hostname, { all: true, verbatim: true });
    if (!Array.isArray(records) || records.length === 0) {
      return requireDns
        ? { ok: false, reason: "Push endpoint hostname did not resolve." }
        : check;
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, reason: "Push endpoint resolves to a private or reserved IP." };
      }
    }
  } catch {
    if (requireDns) {
      return { ok: false, reason: "Could not verify push endpoint hostname." };
    }
  }
  return check;
}

module.exports = {
  isPrivateOrReservedIp,
  validatePushEndpointUrl,
  assertPublicPushEndpoint,
};
