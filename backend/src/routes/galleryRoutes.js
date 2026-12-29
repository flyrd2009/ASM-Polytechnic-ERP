const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const router = express.Router();

let sharp = null;
try { sharp = require("sharp"); } catch { sharp = null; }

const GalleryPhoto = require("../models/GalleryPhoto");
const { User } = require("../models");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");

const uploadDir = path.resolve(__dirname, "..", "..", "uploads", "gallery");
const thumbsDir = path.join(uploadDir, "thumbs");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(thumbsDir)) fs.mkdirSync(thumbsDir, { recursive: true });

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const ALLOWED_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + Math.round(Math.random() * 1e6) + "-" + safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ALLOWED_EXT.has(ext) && ALLOWED_MIME.has(file.mimetype)) return cb(null, true);
    const err = new Error("Only JPG, PNG, WebP, or GIF image files are allowed.");
    err.status = 400;
    return cb(err);
  },
});

function getThumbName(filename) {
  return path.parse(filename).name + ".webp";
}

async function generateThumbnail(filePath, filename) {
  if (!sharp) return null;
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".gif") return null;
  const thumbName = getThumbName(filename);
  const thumbPath = path.join(thumbsDir, thumbName);
  try {
    await sharp(filePath)
      .rotate()
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(thumbPath);
    return "/uploads/gallery/thumbs/" + thumbName;
  } catch {
    return null;
  }
}

function enrichPhoto(record) {
  const plain = typeof record.toJSON === "function" ? record.toJSON() : { ...record };
  const base = plain.imageUrl ? path.basename(plain.imageUrl) : "";
  const thumbName = base ? getThumbName(base) : "";
  const thumbExists = thumbName && fs.existsSync(path.join(thumbsDir, thumbName));
  return {
    ...plain,
    thumbUrl: thumbExists ? "/uploads/gallery/thumbs/" + thumbName : plain.imageUrl,
  };
}

function cleanupFiles(files) {
  for (const f of files || []) {
    if (f?.path && fs.existsSync(f.path)) {
      try { fs.unlinkSync(f.path); } catch {}
    }
    if (f?.filename) {
      const tp = path.join(thumbsDir, getThumbName(f.filename));
      if (fs.existsSync(tp)) { try { fs.unlinkSync(tp); } catch {} }
    }
  }
}

function handleGalleryUpload(req, res, next) {
  upload.array("photos", 12)(req, res, (err) => {
    if (!err) return next();
    let message = err.message || "Invalid image upload.";
    if (err.code === "LIMIT_FILE_SIZE") message = "Each photo must be 10 MB or smaller.";
    else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") message = "You can upload up to 12 photos at a time.";
    return res.status(400).json({ error: message });
  });
}

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

router.use(requireAuth);

router.get("/", async (req, res) => {
  const { category, album } = req.query;
  const where = {};
  if (category && category !== "ALL") where.category = String(category).trim();
  if (album && album !== "ALL") where.albumName = String(album).trim();
  const photos = await GalleryPhoto.findAll({ where, order: [["createdAt", "DESC"]] });
  return res.status(200).json({ photos: photos.map(enrichPhoto) });
});

router.post("/", requireRole("admin"), handleGalleryUpload, async (req, res) => {
  const uploadedFiles = Array.isArray(req.files) ? req.files : [];
  const title = String(req.body?.title || "").trim();
  const category = String(req.body?.category || "Campus").trim();
  const albumName = String(req.body?.albumName || "").trim();
  const eventDateRaw = String(req.body?.eventDate || "").trim();
  const description = String(req.body?.description || "").trim();

  if (uploadedFiles.length === 0) return res.status(400).json({ error: "Please select at least one image to upload." });
  if (!title) { cleanupFiles(uploadedFiles); return res.status(400).json({ error: "Photo title or caption is required." }); }
  let eventDate = null;
  if (eventDateRaw) {
    if (!isValidDateStr(eventDateRaw)) { cleanupFiles(uploadedFiles); return res.status(400).json({ error: "Event date must be in YYYY-MM-DD format." }); }
    eventDate = eventDateRaw;
  }

  try {
    const creator = await User.findByPk(req.user.sub).catch(() => null);
    const createdByName = creator?.fullName || "Admin";
    const created = [];
    for (const file of uploadedFiles) {
      await generateThumbnail(file.path, file.filename);
      const record = await GalleryPhoto.create({
        title,
        category: category || "Campus",
        albumName: albumName || null,
        eventDate,
        description: description || null,
        imageUrl: "/uploads/gallery/" + file.filename,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedBy: req.user.sub,
        uploadedByName: createdByName,
      });
      created.push(enrichPhoto(record));
    }
    broadcastUpdate("GalleryPhoto", { action: "created", count: created.length });
    return res.status(201).json({ message: created.length + " photo(s) uploaded to the gallery.", photos: created });
  } catch (err) {
    cleanupFiles(uploadedFiles);
    throw err;
  }
});

router.delete("/:id", requireRole("admin"), async (req, res) => {
  const photo = await GalleryPhoto.findByPk(req.params.id);
  if (!photo) return res.status(404).json({ error: "Photo not found." });
  if (photo.imageUrl && photo.imageUrl.startsWith("/uploads/gallery/")) {
    const fileName = path.basename(photo.imageUrl);
    const fullPath = path.resolve(uploadDir, fileName);
    if (fullPath.startsWith(uploadDir + path.sep) && fs.existsSync(fullPath)) {
      try { fs.unlinkSync(fullPath); } catch {}
    }
    const thumbPath = path.resolve(thumbsDir, getThumbName(fileName));
    if (thumbPath.startsWith(thumbsDir + path.sep) && fs.existsSync(thumbPath)) {
      try { fs.unlinkSync(thumbPath); } catch {}
    }
  }
  await photo.destroy();
  broadcastUpdate("GalleryPhoto", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Photo deleted from gallery." });
});

module.exports = router;
