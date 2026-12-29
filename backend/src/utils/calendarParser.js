const fs = require("fs");
const path = require("path");

const MONTHS = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const MONTH_NAME_RE = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

function toIsoDate(y, m, d) {
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (!year || year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalizeYear(rawYear, month, startYear, endYear) {
  if (rawYear !== undefined && rawYear !== null && String(rawYear).trim() !== "") {
    const n = Number(rawYear);
    if (n >= 0 && n < 100) return 2000 + n;
    if (n >= 2000 && n <= 2100) return n;
  }
  return Number(month) >= 7 ? startYear : endYear;
}

function parseAcademicYears(academicYear) {
  const m = String(academicYear || "").match(/(\d{4})\D+(\d{2,4})/);
  if (m) {
    const y1 = Number(m[1]);
    const y2 = m[2].length === 2 ? Number(String(y1).slice(0, 2) + m[2]) : Number(m[2]);
    return { startYear: y1, endYear: y2 >= y1 ? y2 : y1 + 1 };
  }
  const now = new Date();
  const sy = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return { startYear: sy, endYear: sy + 1 };
}

function inferCategory(title) {
  const s = String(title || "").toLowerCase();
  if (/(practical|viva|lab exam|project evaluation|jury)/.test(s)) return "Practical / Viva";
  if (/(exam|sessional|mid[-\s]?term|end[-\s]?term|internal assessment|back paper|semester test|theory)/.test(s)) return "Exam";
  if (/(holiday|vacation|break|jayanti|diwali|deepawali|holi|eid|id-ul|christmas|dussehra|raksha|navratri|shivratri|pongal|baisakhi|republic day|independence day|gandhi|ambedkar|mahavir|buddha|guru nanak|sunday|chhath|janmashtami|ram navami|good friday)/.test(s)) return "Holiday";
  if (/(seminar|workshop|webinar|orientation|fresher|farewell|fest|sports|event|cultural|convocation|navankur|induction|meeting|ptm|competition|hackathon|annual day|celebration)/.test(s)) return "Event / Seminar";
  return "Academic";
}

function cleanTitle(raw) {
  return String(raw || "")
    .replace(/\u2013|\u2014/g, " - ")
    .replace(/^\s*(?:s\.?\s*no\.?\s*)?\d{1,3}[\)\.]\s+/i, "")
    .replace(/^[\s\-:|,;.\u2022*]+|[\s\-:|,;.\u2022*]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isNoiseTitle(title) {
  if (!title || title.length < 3 || title.length > 180) return true;
  if (/^(date|day|month|event|events|holiday|description|remarks|particulars|s\.?no|academic calendar|page\s*\d+|sun|mon|tue|wed|thu|fri|sat)$/i.test(title)) {
    return true;
  }
  if (/^\d[\d\s\-/:.]*$/.test(title)) return true;
  return false;
}

function extractEventsFromText(rawText, academicYear = "2026-27") {
  const { startYear, endYear } = parseAcademicYears(academicYear);
  const lines = String(rawText || "")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\t+/g, "  ").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const results = [];
  const seen = new Set();
  let ctxMonth = null;
  let ctxYear = null;

  function addEvent(titleRaw, startIso, endIso) {
    const title = cleanTitle(titleRaw);
    if (!startIso || isNoiseTitle(title)) return;
    const finalEnd = endIso && endIso >= startIso && endIso !== startIso ? endIso : null;
    const key = `${startIso}|${finalEnd || ""}|${title.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({
      title,
      eventDate: startIso,
      endDate: finalEnd,
      category: inferCategory(title),
      description: null,
    });
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/\u2013|\u2014/g, "-");

    // 0. Pure month header e.g. "OCTOBER 2026" or "Nov-2026"
    const headerMatch = line.match(new RegExp(`^(${MONTH_NAME_RE})[\\s,\\-/'’]*(\\d{2,4})?$`, "i"));
    if (headerMatch) {
      const mNum = MONTHS[headerMatch[1].toLowerCase()];
      if (mNum) {
        ctxMonth = mNum;
        ctxYear = normalizeYear(headerMatch[2], mNum, startYear, endYear);
        continue;
      }
    }

    // 1. Numeric date range: "01/11/2026 - 05/11/2026 Event" or "Event 01-11-2026 to 05-11-2026"
    const numRangeRe = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\s*(?:to|-|till|through)\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/i;
    const nr = line.match(numRangeRe);
    if (nr) {
      const sIso = toIsoDate(normalizeYear(nr[3], nr[2], startYear, endYear), nr[2], nr[1]);
      const eIso = toIsoDate(normalizeYear(nr[6], nr[5], startYear, endYear), nr[5], nr[4]);
      if (sIso) {
        const title = line.replace(nr[0], " ");
        addEvent(title, sIso, eIso);
        continue;
      }
    }

    // 2. Day range with month name: "10-12 Oct 2026 Sessional" or "10 to 12 October, 2026 ..."
    const textRangeSameMonthRe = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|-)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME_RE})[.,\\s]*(\\d{2,4})?\\b`, "i");
    const tr = line.match(textRangeSameMonthRe);
    if (tr) {
      const mNum = MONTHS[tr[3].toLowerCase()];
      const yNum = normalizeYear(tr[4], mNum, startYear, endYear);
      const sIso = toIsoDate(yNum, mNum, tr[1]);
      const eIso = toIsoDate(yNum, mNum, tr[2]);
      if (sIso) {
        addEvent(line.replace(tr[0], " "), sIso, eIso);
        continue;
      }
    }

    // 3. Two text dates: "10 Oct 2026 to 15 Oct 2026 ..."
    const twoTextRe = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME_RE})[.,\\s]*(\\d{2,4})?\\s*(?:to|-|till)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME_RE})[.,\\s]*(\\d{2,4})?\\b`, "i");
    const tt = line.match(twoTextRe);
    if (tt) {
      const m1 = MONTHS[tt[2].toLowerCase()];
      const m2 = MONTHS[tt[5].toLowerCase()];
      const sIso = toIsoDate(normalizeYear(tt[3], m1, startYear, endYear), m1, tt[1]);
      const eIso = toIsoDate(normalizeYear(tt[6], m2, startYear, endYear), m2, tt[4]);
      if (sIso) {
        addEvent(line.replace(tt[0], " "), sIso, eIso);
        continue;
      }
    }

    // 4. ISO single date: "2026-08-15 Independence Day"
    const isoRe = /\b(\d{4})-(\d{2})-(\d{2})\b/;
    const ir = line.match(isoRe);
    if (ir) {
      const sIso = toIsoDate(ir[1], ir[2], ir[3]);
      if (sIso) {
        addEvent(line.replace(ir[0], " "), sIso, null);
        continue;
      }
    }

    // 5. Numeric single date: "15/08/2026 Independence Day" or "Event 15-08-2026"
    const numDateRe = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/;
    const nd = line.match(numDateRe);
    if (nd) {
      const sIso = toIsoDate(normalizeYear(nd[3], nd[2], startYear, endYear), nd[2], nd[1]);
      if (sIso) {
        addEvent(line.replace(nd[0], " "), sIso, null);
        continue;
      }
    }

    // 6. Day + Month name: "15 Aug 2026 Independence Day" or "2 Oct Gandhi Jayanti"
    const dmyRe = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-,]+(${MONTH_NAME_RE})[.,\\s\\-]*(\\d{2,4})?\\b`, "i");
    const dmy = line.match(dmyRe);
    if (dmy) {
      const mNum = MONTHS[dmy[2].toLowerCase()];
      const yNum = normalizeYear(dmy[3], mNum, startYear, endYear);
      const sIso = toIsoDate(yNum, mNum, dmy[1]);
      if (sIso) {
        addEvent(line.replace(dmy[0], " "), sIso, null);
        continue;
      }
    }

    // 7. Month name + Day: "Aug 15, 2026 Independence Day"
    const mdyRe = new RegExp(`\\b(${MONTH_NAME_RE})[.\\s]+(\\d{1,2})(?:st|nd|rd|th)?(?:[\\s,]+(\\d{2,4}))?\\b`, "i");
    const mdy = line.match(mdyRe);
    if (mdy) {
      const mNum = MONTHS[mdy[1].toLowerCase()];
      const yNum = normalizeYear(mdy[3], mNum, startYear, endYear);
      const sIso = toIsoDate(yNum, mNum, mdy[2]);
      if (sIso) {
        addEvent(line.replace(mdy[0], " "), sIso, null);
        continue;
      }
    }

    // 8. Under active month header: "15 - Independence Day" or "12-14 First Sessional"
    if (ctxMonth && ctxYear) {
      const ctxRange = line.match(/^(\d{1,2})(?:st|nd|rd|th)?\s*(?:to|-)\s*(\d{1,2})(?:st|nd|rd|th)?[\s:\-\u2022|]+(.+)$/i);
      if (ctxRange) {
        const sIso = toIsoDate(ctxYear, ctxMonth, ctxRange[1]);
        const eIso = toIsoDate(ctxYear, ctxMonth, ctxRange[2]);
        if (sIso) {
          addEvent(ctxRange[3], sIso, eIso);
          continue;
        }
      }
      const ctxDay = line.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s:\-\u2022|]+([A-Za-z].+)$/);
      if (ctxDay) {
        const sIso = toIsoDate(ctxYear, ctxMonth, ctxDay[1]);
        if (sIso) {
          addEvent(ctxDay[2], sIso, null);
          continue;
        }
      }
    }
  }

  results.sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.title.localeCompare(b.title));
  return results;
}

async function extractTextFromPdf(buffer) {
  let pdfParseMod;
  try {
    pdfParseMod = require("pdf-parse");
  } catch {
    const err = new Error("PDF text reader (pdf-parse) is not installed. Run: npm install pdf-parse@1.1.1 inside backend.");
    err.status = 503;
    throw err;
  }

  if (typeof pdfParseMod === "function") {
    const data = await pdfParseMod(buffer);
    return String(data?.text || "");
  }
  if (pdfParseMod && typeof pdfParseMod.PDFParse === "function") {
    const parser = new pdfParseMod.PDFParse({ data: buffer });
    const res = await parser.getText();
    if (typeof parser.destroy === "function") await parser.destroy().catch(() => {});
    return String(res?.text || "");
  }
  throw new Error("Unsupported pdf-parse version installed.");
}

async function extractTextFromImage(buffer) {
  let sharpMod = null;
  try {
    sharpMod = require("sharp");
  } catch {
    sharpMod = null;
  }

  let inputBuffer = buffer;
  if (sharpMod) {
    try {
      const meta = await sharpMod(buffer).metadata();
      let pipeline = sharpMod(buffer).rotate().grayscale().normalize();
      if (meta.width && meta.width < 1600) {
        pipeline = pipeline.resize({ width: 1800, withoutEnlargement: false });
      }
      inputBuffer = await pipeline.sharpen().png().toBuffer();
    } catch {
      inputBuffer = buffer;
    }
  }

  let tesseract;
  try {
    tesseract = require("tesseract.js");
  } catch {
    const err = new Error("Image OCR reader (tesseract.js) is not installed. Run: npm install tesseract.js inside backend.");
    err.status = 503;
    throw err;
  }

  const tessCacheDir = path.resolve(__dirname, "..", "..", "data", "tessdata");
  if (!fs.existsSync(tessCacheDir)) {
    fs.mkdirSync(tessCacheDir, { recursive: true });
  }

  const worker = await tesseract.createWorker("eng", 1, { cachePath: tessCacheDir });
  try {
    const ret = await worker.recognize(inputBuffer);
    return String(ret?.data?.text || "");
  } finally {
    await worker.terminate().catch(() => {});
  }
}

async function parseCalendarFile({ buffer, mimetype, originalname, academicYear = "2026-27" }) {
  const ext = path.extname(originalname || "").toLowerCase();
  const isPdf = mimetype === "application/pdf" || ext === ".pdf";
  let rawText = "";
  let method = isPdf ? "pdf-text" : "image-ocr";

  if (isPdf) {
    rawText = await extractTextFromPdf(buffer);
    if (!rawText.trim()) {
      method = "pdf-scanned-empty";
    }
  } else {
    rawText = await extractTextFromImage(buffer);
  }

  const events = extractEventsFromText(rawText, academicYear);
  return { rawText: rawText.slice(0, 20000), events, method };
}

module.exports = { parseCalendarFile, extractEventsFromText, inferCategory };