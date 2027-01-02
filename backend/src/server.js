const { attachStudentBranchScope } = require("./middleware/studentBranchScope");
const { enforceAllotmentScope } = require("./middleware/allotmentScopeMiddleware");
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { validateEnv } = require("./config/validateEnv");
validateEnv();

require("express-async-errors");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const path = require("path");
const { logError, logWarn } = require("./utils/logger");

const { sequelize } = require("./models");
const { ensurePerformanceIndexes } = require("./config/ensureIndexes");
const { attachRealtimeHooks, realtimeStreamHandler } = require("./utils/realtime");
attachRealtimeHooks(sequelize);

const { apiLimiter } = require("./middleware/rateLimiters");
const { sanitizeInput } = require("./middleware/sanitize");
const { preventParamPollution } = require("./middleware/paramPollution");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
// [RBAC_ACADEMIC_SCOPE_MOUNTED]
const { createAcademicScopeMiddleware } = require("./middleware/resolveAcademicScope");
const { createAcademicScopeAdapter } = require("./services/academicScopeAdapter");
const { createAcademicScopeRouter } = require("./routes/academicScopeRoutes");
const { createSemesterPromotionRouter } = require("./services/semesterPromotionService");
const importRoutes = require("./routes/importRoutes");
const studentRoutes = require("./routes/studentRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const noticeRoutes = require("./routes/noticeRoutes");
const messageRoutes = require("./routes/messageRoutes");
const homeworkRoutes = require("./routes/homeworkRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const feeRoutes = require("./routes/feeRoutes");
const financeRoutes = require("./routes/financeRoutes");
const parentRoutes = require("./routes/parentRoutes");
const calendarRoutes = require("./routes/calendarRoutes");
const galleryRoutes = require("./routes/galleryRoutes");
const performanceRoutes = require("./routes/performanceRoutes");
const resultRoutes = require("./routes/resultRoutes");
const syllabusRoutes = require("./routes/syllabusRoutes");
const libraryRoutes = require("./routes/libraryRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const libraryOpsRoutes = require("./routes/libraryOpsRoutes");
const approvalRoutes = require("./routes/approvalRoutes");
const timetableRoutes = require("./routes/timetableRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const pushRoutes = require("./routes/pushRoutes");
const { initWhatsApp, closeWhatsApp } = require("./utils/whatsapp");
const { requireSessionCookieOrAuth } = require("./middleware/auth");
const { uploadAccessGuard } = require("./middleware/uploadAccess");

const app = express();

app.set("trust proxy", 1);

app.use(compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers["x-no-compression"]) return false;
    if (req.path === "/api/realtime/stream") return false;
    return compression.filter(req, res);
  },
}));

app.use(
  helmet({
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
    contentSecurityPolicy: false,
    referrerPolicy: { policy: "no-referrer" },
    hsts: false,
    hidePoweredBy: true,
    crossOriginResourcePolicy: { policy: "same-site" },
    xssFilter: true,
    noSniff: true,
    frameguard: { action: "deny" },
  })
);

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  if (!origin) return callback(null, true);
  const normalized = origin.replace(/\/+$/, "");
  if (allowedOrigins.includes(normalized) || ["https://localhost", "http://localhost", "capacitor://localhost"].includes(normalized)) {
    return callback(null, true);
  }
  if (
    process.env.NODE_ENV !== "production" &&
    (/^https?:\/\/localhost(:\d+)?$/.test(normalized) ||
      /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(normalized))
  ) {
    return callback(null, true);
  }
  return callback(new Error(`Not allowed by CORS: ${normalized}`));
};

app.use(cors({
  origin: corsOrigin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Requested-With"],
  exposedHeaders: ["X-Total-Count", "X-Page-Count"],
  maxAge: 86400,
}));
app.options('*', cors({ origin: corsOrigin, credentials: true }));


// 5mb limit so bulk Excel student import works smoothly
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));
app.use(cookieParser());

app.use(sanitizeInput);
app.use(preventParamPollution);

const logRequests = process.env.LOG_REQUESTS === "true";
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const duration = Number(process.hrtime.bigint() - start) / 1e6;
    if (duration > 1000) {
      console.warn(`Slow request: ${req.method} ${req.originalUrl} - ${duration.toFixed(2)}ms`);
    }
    if (logRequests) {
      console.log(`${req.method} ${req.originalUrl} - ${duration.toFixed(2)}ms`);
    }
  });
  next();
});

app.use(
  "/uploads",
  uploadAccessGuard,
  express.static(path.join(__dirname, "..", "uploads"), { index: false, dotfiles: "ignore", etag: true })
);

if (process.env.SERVE_FRONTEND === "true") {
  // CSP relaxed for single-port LAN serving
}
app.use("/api/", (req, res, next) => {
  if (req.path === "/health" || req.path === "/realtime/stream") return next();
  if (process.env.NODE_ENV !== "production" && (req.ip === "127.0.0.1" || req.ip === "::1" || req.ip === "::ffff:127.0.0.1")) return next();
  return apiLimiter(req, res, next);
});

// Health & Real-Time SSE Stream
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", service: "ASM Polytechnic ERP API", timestamp: new Date().toISOString() })
);
app.get("/api/realtime/stream", requireSessionCookieOrAuth, realtimeStreamHandler);

// Auth & CSRF routes
app.use("/api/auth", authRoutes);
app.use("/api/access-codes", require("./routes/accessCodeRoutes"));
app.use("/api/csrf", require("./routes/csrfRoutes"));

// CSRF enforcement now runs directly inside requireAuth (after req.user is populated).

// Protected routes
app.use("/api/admin/import", importRoutes);

app.use("/api/enrollment", require("./routes/enrollmentRoutes"));
app.use("/api/admin", adminRoutes);
const academicScopeAdapter = createAcademicScopeAdapter(
  typeof sequelize !== "undefined" ? sequelize : null,
  async (sql, params = []) => {
    if (typeof sequelize === "undefined") throw new Error("sequelize not initialized");
    return sequelize.query(sql, { replacements: params });
  },
  async (sql, params = []) => {
    if (typeof sequelize === "undefined") throw new Error("sequelize not initialized");
    const [rows] = await sequelize.query(sql, { replacements: params });
    return rows;
  },
  typeof sequelize !== "undefined" && typeof sequelize.transaction === "function"
    ? (fn) => sequelize.transaction(() => fn())
    : undefined
);
const academicScopeMiddleware = createAcademicScopeMiddleware(academicScopeAdapter.queryAssignments);
app.use(
  "/api/admin/scope",
  requireSessionCookieOrAuth,
  academicScopeMiddleware,
  createAcademicScopeRouter({
    ...academicScopeAdapter,
    scopeMiddleware: academicScopeMiddleware,
  })
);
app.use(
  "/api/admin/promotions",
  requireSessionCookieOrAuth,
  academicScopeMiddleware,
  createSemesterPromotionRouter({
    ...academicScopeAdapter,
    scopeMiddleware: academicScopeMiddleware,
  })
);
app.use("/api/faculty-hod", require("./routes/facultyHodRoutes"));
app.use("/api/students", studentRoutes);
app.use("/api/attendance", enforceAllotmentScope, attendanceRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/homework", enforceAllotmentScope, attachStudentBranchScope, homeworkRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/admin/integrations", require("./routes/adminIntegrationsRoutes"));
app.use("/api/parents", parentRoutes);
app.use("/api/calendar", enforceAllotmentScope, attachStudentBranchScope, calendarRoutes);
app.use("/api/gallery", galleryRoutes);
app.use("/api/performance", enforceAllotmentScope, attachStudentBranchScope, performanceRoutes);
app.use("/api/results", enforceAllotmentScope, attachStudentBranchScope, resultRoutes);
app.use("/api/syllabus", enforceAllotmentScope, attachStudentBranchScope, syllabusRoutes);
app.use("/api/library", enforceAllotmentScope, attachStudentBranchScope, libraryRoutes);
app.use("/api/library-ops", libraryOpsRoutes);
app.use("/api/approvals", approvalRoutes);
app.use("/api/timetables", enforceAllotmentScope, attachStudentBranchScope, timetableRoutes);
app.use("/api/complaints", complaintRoutes);

app.use("/api/subjects", enforceAllotmentScope, attachStudentBranchScope, subjectRoutes);

app.use("/api/finance", financeRoutes);

app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/push", pushRoutes);

app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

// Optional single-port campus LAN / production serving (enable via SERVE_FRONTEND=true in backend/.env)
if (process.env.SERVE_FRONTEND === "true") {
  const distDir = path.resolve(__dirname, "..", "..", "frontend", "dist");
  const indexHtml = path.join(distDir, "index.html");
  if (require("fs").existsSync(indexHtml)) {
    // CSP disabled for LAN SPA
    app.use(express.static(distDir, {
      index: false,
      etag: true,
      maxAge: 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("sw.js") || filePath.endsWith("registerSW.js") || filePath.endsWith("manifest.webmanifest")) {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        } else if (filePath.includes("\\assets\\") || filePath.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    }));
    app.get(["/", "/{*splat}"], (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
      return res.sendFile(indexHtml);
    });
  } else {
    console.warn("SERVE_FRONTEND=true but frontend/dist/index.html is missing. Run npm run build inside frontend/ first.");
  }
}

app.use((err, req, res, next) => {
  console.error(err);
  logError(err, { method: req.method, url: req.originalUrl, userId: req.user?.sub || null });

  if (err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError") {
    return res.status(400).json({ error: "Invalid or duplicate data submitted." });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request too large." });
  }
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ error: "Malformed request." });
  }
  if (err.name === "SequelizeConnectionError" || err.name === "SequelizeConnectionRefusedError" || err.name === "SequelizeHostNotFoundError") {
    return res.status(503).json({ error: "Service temporarily unavailable. Please try again shortly." });
  }
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed." });
  }

  return res.status(err.status || 500).json({ error: "Something went wrong. Please try again." });
});

const PORT = process.env.PORT || 5001;
let httpServer;
let shuttingDown = false;

async function start() {
  try {
    await sequelize.authenticate();
    // [RBAC_ENSURE_TABLES]
    if (typeof academicScopeAdapter !== "undefined" && typeof academicScopeAdapter.ensureTables === "function") {
      await academicScopeAdapter.ensureTables();
    }
    const isSqlite = sequelize.getDialect() === "sqlite";
    await sequelize.sync(isSqlite ? {} : { alter: process.env.NODE_ENV !== "production" });
    if (!isSqlite) {
      await require("./utils/migrate").runMigrations();
    } else {
      await require("./utils/sqliteMigrations").runSqliteMigrations(sequelize);
    }
    await ensurePerformanceIndexes(sequelize).catch((e) => console.warn("Index setup warning:", e.message));
    if (process.env.LOG_STARTUP !== "false") {
      console.log(`Database connected (${sequelize.getDialect()}).`);
    }
    const { router: parentFeePaymentsRouter, ensurePaymentTable } = require('./routes/parentFeePayments');
    app.use('/api/parent/fees/payments', (req, res, next) => { if (app.get('db')) ensurePaymentTable(app.get('db')); next(); }, parentFeePaymentsRouter);
    initWhatsApp();

    httpServer = app.listen(PORT, "0.0.0.0", () => {
      if (process.env.LOG_STARTUP !== "false") console.log(`ASM ERP API running on port ${PORT}`);
    });

    httpServer.on("error", async (err) => {
      if (err.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is already in use. Close the existing backend terminal/window before starting a new one.`);
      } else {
        console.error("HTTP server error:", err);
      }
      try {
        await sequelize.close();
      } catch {}
      process.exit(1);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

function shutdown(signal) {
  try { closeWhatsApp(); } catch {}
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received. Closing server cleanly...`);

  const forceExit = setTimeout(() => process.exit(0), 2000);
  forceExit.unref();

  if (httpServer) {
    httpServer.close(async () => {
      try {
        await sequelize.close();
      } catch {}
      process.exit(0);
    });
    if (typeof httpServer.closeAllConnections === "function") {
      httpServer.closeAllConnections();
    }
  } else {
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  logError(reason, { type: "unhandledRejection" });
});

start();

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  logError(err, { type: "uncaughtException" });
  if (typeof shutdown === "function") shutdown("uncaughtException");
  else process.exit(1);
});


