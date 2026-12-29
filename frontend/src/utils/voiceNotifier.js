const PREFS_KEY = "asm_erp_notif_prefs";
const DEFAULT_PREFS = { mode: "voice", lang: "en-IN", volume: 0.9, rate: 1.0 };

let audioCtx = null;
let speechQueue = [];
let speaking = false;
let cachedVoices = [];

function loadVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length) cachedVoices = list;
  return cachedVoices;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

export function getNotifPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    const mode = ["voice", "chime", "silent"].includes(raw.mode) ? raw.mode : DEFAULT_PREFS.mode;
    const lang = ["en-IN", "hi-IN"].includes(raw.lang) ? raw.lang : DEFAULT_PREFS.lang;
    return {
      mode,
      lang,
      volume: Number.isFinite(raw.volume) ? Math.min(Math.max(raw.volume, 0), 1) : DEFAULT_PREFS.volume,
      rate: Number.isFinite(raw.rate) ? Math.min(Math.max(raw.rate, 0.7), 1.4) : DEFAULT_PREFS.rate,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveNotifPrefs(partial) {
  const next = { ...getNotifPrefs(), ...partial };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

export function unlockAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      loadVoices();
    }
  } catch {
    // ignore autoplay unlock errors
  }
}

export function playChime(volume = 0.7) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const playTone = (freq, startOffset, duration, gainPeak) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak * volume, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.22, 0.22);
    playTone(1174.66, 0.14, 0.30, 0.18);
  } catch {
    // ignore Web Audio failure
  }
}

function cleanSpeechText(input) {
  return String(input || "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[*_`#>~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

function pickVoice(lang) {
  const voices = cachedVoices.length ? cachedVoices : loadVoices();
  if (!voices.length) return null;
  const target = String(lang || "en-IN").toLowerCase();
  const base = target.split("-")[0];
  return (
    voices.find((v) => String(v.lang).toLowerCase() === target) ||
    voices.find((v) => String(v.lang).toLowerCase().startsWith(base)) ||
    voices.find((v) => String(v.lang).toLowerCase() === "en-in") ||
    null
  );
}

function drainQueue() {
  if (speaking || !speechQueue.length) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    speechQueue = [];
    return;
  }

  const item = speechQueue.shift();
  const utterance = new SpeechSynthesisUtterance(item.text);
  utterance.lang = item.lang;
  utterance.rate = item.rate;
  utterance.volume = item.volume;
  const voice = pickVoice(item.lang);
  if (voice) utterance.voice = voice;

  speaking = true;
  const done = () => {
    speaking = false;
    setTimeout(drainQueue, 120);
  };
  utterance.onend = done;
  utterance.onerror = done;

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    done();
  }
}

export function announceNotification(notif, overridePrefs = null) {
  const prefs = overridePrefs || getNotifPrefs();
  if (prefs.mode === "silent") return;

  playChime(prefs.volume);
  if (prefs.mode !== "voice") return;

  const text = cleanSpeechText(notif?.voiceText || `${notif?.title || "New notification"}. ${notif?.message || ""}`);
  if (!text) return;

  // Cap burst queue so audio never piles up
  if (speechQueue.length >= 4) speechQueue.shift();
  speechQueue.push({
    text,
    lang: prefs.lang,
    rate: prefs.rate,
    volume: prefs.volume,
  });
  setTimeout(drainQueue, 240);
}

export function stopAllVoice() {
  speechQueue = [];
  speaking = false;
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}