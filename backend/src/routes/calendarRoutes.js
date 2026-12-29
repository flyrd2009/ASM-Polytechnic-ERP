const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const router = express.Router();

const CalendarEvent = require("../models/CalendarEvent");
const { User } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");
const { parseCalendarFile } = require("../utils/calendarParser");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "calendar");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ALLOWED_EXT.has(ext) || ALLOWED_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error("Only PDF, JPG, PNG, or WebP calendar files are allowed.");
    err.status = 400;
    return cb(err);
  },
});

function handleCalendarUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Calendar file must be 15 MB or smaller."
        : err.message || "Invalid file upload.";
    return res.status(400).json({ error: message });
  });
}

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

router.use(requireAuth);

// GET /api/calendar — All authenticated roles can read calendar events and PDFs
router.get("/", async (req, res) => {
  const { category, academicYear } = req.query;
  const where = {};
  if (category && category !== "ALL") where.category = String(category).trim();
  if (academicYear && academicYear !== "ALL") where.academicYear = String(academicYear).trim();

  const events = await CalendarEvent.findAll({
    where,
    order: [
      ["eventDate", "ASC"],
      ["createdAt", "DESC"],
    ],
  });

  return res.status(200).json({ events });
});

// POST /api/calendar — Admin only: add event and/or upload official calendar file
router.post("/", requireRole("admin"), handleCalendarUpload, async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const category = String(req.body?.category || "Academic").trim();
  const eventDate = String(req.body?.eventDate || "").trim();
  const endDateRaw = String(req.body?.endDate || "").trim();
  const academicYear = String(req.body?.academicYear || "2026-27").trim();
  const description = String(req.body?.description || "").trim();

  if (!title || !isValidDateStr(eventDate)) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(400).json({
      error: "Title and a valid start date (YYYY-MM-DD) are required.",
    });
  }

  let endDate = null;
  if (endDateRaw) {
    if (!isValidDateStr(endDateRaw) || endDateRaw < eventDate) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        error: "End date must be valid and on or after the start date.",
      });
    }
    endDate = endDateRaw;
  }

  const creator = await User.findByPk(req.user.sub).catch(() => null);

  const event = await CalendarEvent.create({
    title,
    category,
    eventDate,
    endDate,
    academicYear: academicYear || "2026-27",
    description: description || null,
    fileUrl: req.file ? `/uploads/calendar/${req.file.filename}` : null,
    fileName: req.file ? req.file.originalname : null,
    fileMimeType: req.file ? req.file.mimetype : null,
    fileSize: req.file ? req.file.size : null,
    createdBy: req.user.sub,
    createdByName: creator?.fullName || "Admin",
  });

  broadcastUpdate("CalendarEvent", { action: "created", id: event.id });
  return res.status(201).json({
    message: "Calendar entry published for all users.",
    event,
  });
});

// POST /api/calendar/parse — Admin only: read uploaded PDF or image & extract candidate events
router.post("/parse", requireRole("admin"), handleCalendarUpload, async (req, res) => {
  if (!req.file || !req.file.path) {
    return res.status(400).json({ error: "Please attach a PDF, JPG, PNG, or WebP calendar file." });
  }
  const academicYear = String(req.body?.academicYear || "2026-27").trim();
  const tempPath = req.file.path;
  try {
    const buffer = fs.readFileSync(tempPath);
    const { rawText, events, method } = await parseCalendarFile({
      buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
      academicYear,
    });

    const existing = await CalendarEvent.findAll({ attributes: ["eventDate", "title"], raw: true });
    const existingSet = new Set(existing.map((e) => `${e.eventDate}|${String(e.title || "").trim().toLowerCase()}`));
    const enriched = events.map((ev) => ({
      ...ev,
      academicYear,
      isDuplicate: existingSet.has(`${ev.eventDate}|${ev.title.toLowerCase()}`),
    }));

    return res.status(200).json({
      fileName: req.file.originalname,
      method,
      count: enriched.length,
      events: enriched,
      rawText,
      warning: method === "pdf-scanned-empty"
        ? "This PDF appears to be a scanned image without embedded text. Save/screenshot it as PNG or JPG and upload again for OCR reading."
        : enriched.length === 0
          ? "No dated events were automatically matched. Inspect the extracted text below or add rows manually."
          : null,
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Could not read calendar file." });
  } finally {
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch {}
    }
  }
});

// POST /api/calendar/bulk — Admin only: apply reviewed/edited events to main calendar
router.post("/bulk", requireRole("admin"), async (req, res) => {
  const rawEvents = Array.isArray(req.body?.events) ? req.body.events : [];
  const defaultYear = String(req.body?.academicYear || "2026-27").trim() || "2026-27";
  if (!rawEvents.length) {
    return res.status(400).json({ error: "No events selected to apply." });
  }

  const creator = await User.findByPk(req.user.sub).catch(() => null);
  const existing = await CalendarEvent.findAll({ attributes: ["eventDate", "title"], raw: true });
  const existingSet = new Set(existing.map((e) => `${e.eventDate}|${String(e.title || "").trim().toLowerCase()}`));

  const toCreate = [];
  let skippedCount = 0;

  for (const item of rawEvents) {
    const title = String(item?.title || "").trim();
    const eventDate = String(item?.eventDate || "").trim();
    const endDateRaw = String(item?.endDate || "").trim();
    const category = String(item?.category || "Academic").trim() || "Academic";
    const academicYear = String(item?.academicYear || defaultYear).trim() || defaultYear;
    const description = String(item?.description || "").trim();

    if (!title || !isValidDateStr(eventDate)) {
      skippedCount++;
      continue;
    }
    const endDate = endDateRaw && isValidDateStr(endDateRaw) && endDateRaw >= eventDate ? endDateRaw : null;
    const key = `${eventDate}|${title.toLowerCase()}`;
    if (existingSet.has(key)) {
      skippedCount++;
      continue;
    }
    existingSet.add(key);
    toCreate.push({
      title,
      category,
      eventDate,
      endDate,
      academicYear,
      description: description || null,
      createdBy: req.user.sub,
      createdByName: creator?.fullName || "Admin",
    });
  }

  if (!toCreate.length) {
    return res.status(200).json({
      message: `No new events added (${skippedCount} duplicate or invalid skipped).`,
      createdCount: 0,
      skippedCount,
      events: [],
    });
  }

  const created = await CalendarEvent.sequelize.transaction(async (t) => {
    return CalendarEvent.bulkCreate(toCreate, { transaction: t, hooks: false });
  });

  broadcastUpdate("CalendarEvent", { action: "created", count: created.length });
  return res.status(201).json({
    message: `Applied ${created.length} event(s) to the main calendar${skippedCount ? ` (${skippedCount} skipped)` : ""}.`,
    createdCount: created.length,
    skippedCount,
    events: created,
  });
});
// DELETE /api/calendar/:id — Admin only
router.delete("/:id", requireRole("admin"), async (req, res) => {
  const event = await CalendarEvent.findByPk(req.params.id);
  if (!event) {
    return res.status(404).json({ error: "Calendar entry not found." });
  }

  if (event.fileUrl && event.fileUrl.startsWith("/uploads/calendar/")) {
    const fileName = path.basename(event.fileUrl);
    const fullPath = path.resolve(uploadDir, fileName);
    if (fullPath.startsWith(uploadDir + path.sep) && fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore disk cleanup failure
      }
    }
  }

  await event.destroy();
  broadcastUpdate("CalendarEvent", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Calendar entry deleted." });
});

module.exports = router;