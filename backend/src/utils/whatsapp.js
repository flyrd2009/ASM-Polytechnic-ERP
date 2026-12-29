// Sends OTPs over WhatsApp using Baileys (@whiskeysockets/baileys) — an
// open-source WhatsApp Web client. Free and self-hosted: no Meta business
// account or paid API. The server logs in as a normal WhatsApp account
// (the "sender") by scanning a QR code once; the session is saved to
// backend/.wa-auth/ and reconnects automatically on restart.
//
// IMPORTANT caveats:
//   - Baileys is an UNOFFICIAL client. Use a dedicated sender SIM, never a
//     personal number. For compliant production delivery, use the official
//     WhatsApp Cloud API.
//   - Keep backend/.wa-auth/ private (it holds live session credentials).

const path = require("path");

const AUTH_DIR = path.join(__dirname, "..", "..", ".wa-auth");

let sock = null;
let status = "disabled"; // disabled | connecting | open | logged_out | replaced
let reconnectTimer = null;
let initializing = false;
let shuttingDown = false;
let lastQrAt = null;
let lastQr = null;
let lastError = null;

function isEnabled() {
  return String(process.env.WHATSAPP_ENABLED || "").trim().toLowerCase() === "true";
}

function getDefaultCountryCode() {
  return String(process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || "91").replace(/\D/g, "") || "91";
}

function cleanupSocket() {
  if (!sock) return;
  const old = sock;
  sock = null;
  try { old.ev.removeAllListeners("creds.update"); } catch {}
  try { old.ev.removeAllListeners("connection.update"); } catch {}
  try { old.end(undefined); } catch {}
}

function scheduleReconnect(delayMs) {
  if (shuttingDown || !isEnabled()) return;
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    initWhatsApp().catch((e) => console.error("WhatsApp reconnect failed:", e.message));
  }, delayMs);
  if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
}

async function fetchVersionWithTimeout(fetchLatestBaileysVersion, ms = 4000) {
  if (typeof fetchLatestBaileysVersion !== "function") return null;
  let timer;
  try {
    const res = await Promise.race([
      fetchLatestBaileysVersion(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("version fetch timeout")), ms);
        if (typeof timer.unref === "function") timer.unref();
      }),
    ]);
    return res?.version || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function initWhatsApp() {
  if (shuttingDown) return;
  if (!isEnabled()) {
    status = "disabled";
    console.log("WhatsApp OTP delivery is disabled (set WHATSAPP_ENABLED=true in backend/.env to enable).");
    return;
  }
  if (initializing) return;
  initializing = true;

  try {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    cleanupSocket();

    const baileys = await import("@whiskeysockets/baileys");
    const pino = require("pino");
    const qrcode = require("qrcode-terminal");

    const makeWASocket = baileys.makeWASocket || baileys.default?.default || baileys.default;
    const useMultiFileAuthState = baileys.useMultiFileAuthState || baileys.default?.useMultiFileAuthState;
    const DisconnectReason = baileys.DisconnectReason || baileys.default?.DisconnectReason;
    const fetchLatestBaileysVersion = baileys.fetchLatestBaileysVersion || baileys.default?.fetchLatestBaileysVersion;

    const [{ state, saveCreds }, version] = await Promise.all([
      useMultiFileAuthState(AUTH_DIR),
      fetchVersionWithTimeout(fetchLatestBaileysVersion, 4000),
    ]);

    if (shuttingDown) return;
    status = "connecting";
    lastError = null;

    const activeSock = makeWASocket({
      auth: state,
      ...(version ? { version } : {}),
      logger: pino({ level: "silent" }),
      browser: ["ASM ERP", "Chrome", "1.0"],
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });
    sock = activeSock;

    activeSock.ev.on("creds.update", saveCreds);

    activeSock.ev.on("connection.update", (update) => {
      if (sock !== activeSock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        lastQrAt = new Date().toISOString();
      lastQr = qr;
        console.log("\nWhatsApp: scan this QR with the sender phone (WhatsApp > Settings > Linked devices > Link a device):\n");
        qrcode.generate(qr, { small: true });
      }

      if (connection === "open") {
        status = "open";
        lastError = null;
        lastQrAt = null;
        lastQr = null;
        console.log("WhatsApp connected — OTPs will be delivered over WhatsApp.");
      }

      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        lastError = lastDisconnect?.error?.message || (code ? `Disconnect code ${code}` : "Connection closed");

        if (shuttingDown) {
          status = "disabled";
          cleanupSocket();
          return;
        }

        if (DisconnectReason && code === DisconnectReason.loggedOut) {
          status = "logged_out";
          cleanupSocket();
          console.error(
            "WhatsApp session was logged out (401). Delete backend/.wa-auth/ and restart the backend to scan a new QR."
          );
          return;
        }

        if (DisconnectReason && code === DisconnectReason.connectionReplaced) {
          status = "replaced";
          cleanupSocket();
          console.error(
            "WhatsApp session was replaced by another running instance (440). Stop duplicate backend processes and restart."
          );
          return;
        }

        if (DisconnectReason && code === DisconnectReason.restartRequired) {
          status = "connecting";
          console.log("WhatsApp pairing restart requested (515) — reconnecting...");
          scheduleReconnect(1000);
          return;
        }

        status = "connecting";
        console.warn(`WhatsApp disconnected (code: ${code ?? "unknown"}). Reconnecting in 5s...`);
        scheduleReconnect(5000);
      }
    });
  } catch (err) {
    status = "connecting";
    lastError = err.message;
    console.error("WhatsApp failed to start:", err.message);
  } finally {
    initializing = false;
  }
}

function closeWhatsApp() {
  shuttingDown = true;
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  cleanupSocket();
  status = "disabled";
}


async function disconnectWhatsApp() {
  try {
    if (activeSock) {
      try { await activeSock.logout(); } catch {}
    }
  } catch {}
  try {
    cleanupSocket();
  } catch {}
  try {
    const fs = require("fs");
    const path = require("path");
    const authDir = path.resolve(__dirname, "../../.wa-auth");
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true });
    }
  } catch {}
  lastQr = null;
  lastQrAt = null;
  status = "disconnected";
  setTimeout(() => {
    try { initWhatsApp(); } catch {}
  }, 1000);
  return { ok: true };
}

function getWhatsAppStatus() {
  return {
    enabled: isEnabled(),
    status,
    lastQrAt,

    lastQr,
    lastError,
  };
}

// Digits only, with country code (default India 91).
// Handles 10-digit ("9876543210"), 11-digit leading-zero ("09876543210"),
// international prefix ("0091..."), and E.164 ("+91 98765 43210").
function toWhatsAppNumber(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  const cc = getDefaultCountryCode();
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = cc + digits.slice(1);
  } else if (digits.length === 10) {
    digits = cc + digits;
  }
  return digits;
}

async function sendWhatsAppMessage(to, text) {
  if (!isEnabled() || !sock || status !== "open") {
    console.warn(
      `WhatsApp not ready (status: ${status}${lastError ? `, lastError: ${lastError}` : ""}) — message to ${to} was NOT delivered.`
    );
    return { delivered: false, reason: "whatsapp_not_ready", status };
  }

  const number = toWhatsAppNumber(to);
  if (number.length < 11 || number.length > 15) {
    throw new Error("Invalid phone number for WhatsApp.");
  }

  let targetJid = `${number}@s.whatsapp.net`;
  try {
    const lookup = await sock.onWhatsApp(targetJid);
    const result = Array.isArray(lookup) ? lookup[0] : null;
    if (result?.exists && result?.jid) {
      targetJid = result.jid;
    } else if (Array.isArray(lookup) && lookup.length > 0 && !result?.exists) {
      throw new Error("That number is not registered on WhatsApp.");
    }
  } catch (lookupErr) {
    if (lookupErr.message === "That number is not registered on WhatsApp.") throw lookupErr;
    console.warn(`[WA] onWhatsApp lookup failed for ${number} (${lookupErr.message}) — falling back to direct JID`);
  }

  try {
    await sock.sendMessage(targetJid, { text });
    return { delivered: true };
  } catch (sendErr) {
    console.error(`[WA] sendMessage failed for ${targetJid}:`, sendErr?.output?.payload || sendErr?.message || sendErr);
    throw sendErr;
  }
}

function otpWhatsAppMessage(otp, purpose, ttlMinutes = 15) {
  const purposeText = {
    password_reset: "reset your ASM Polytechnic ERP password",
    admin_unlock_reset: "reset your ASM Polytechnic ERP password",
    otp_login: "log in to ASM Polytechnic ERP",
  }[purpose] || "verify your identity";

  return `*${otp}* is your code to ${purposeText}.\nIt expires in ${ttlMinutes} minutes. Never share this code with anyone.`;
}

module.exports = {
  initWhatsApp,
  closeWhatsApp,
  disconnectWhatsApp,
  getWhatsAppStatus,
  sendWhatsAppMessage,
  otpWhatsAppMessage,
  toWhatsAppNumber,
};