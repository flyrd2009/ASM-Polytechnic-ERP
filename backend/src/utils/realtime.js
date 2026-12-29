const EventEmitter = require("events");

const emitter = new EventEmitter();
emitter.setMaxListeners(200);

// Stores { res, role, userId }
const clients = new Set();

const TRACKED_MODELS = new Set([
  "User",
  "Student",
  "Parent",
  "StudentDocument",
  "Homework",
  "LeaveApplication",
  "SecuritySetting",
  "FeeRecord",
  "ExpenseRecord",
  "SalaryRecord",
  "FeeAdjustment",
  "BankReconciliation",
  "AttendanceRecord",
  "Announcement",
  "MessageThread",
  "CalendarEvent",
  "GalleryPhoto",
  "PerformanceRecord",
  "ResultRecord",
  "SyllabusItem",
  "LibraryBook",
  "LibraryIssue",
  "Department",
  "Subject",
  "FacultyAssignment",
  "LibraryPolicy",
  "LibraryCategory",
  "LibraryRenewalLog",
  "LibraryFineRecord",
  "LibraryLostBook",
  "Timetable",
  "Complaint",
  "SeatTenure",
]);

const TOPIC_ROLES = {
  securitysetting: new Set(["admin"]),
  seattenure: new Set(["admin", "director"]),
  feerecord: new Set(["admin", "accounts", "student", "parent"]),
  attendancerecord: new Set(["admin", "faculty", "student", "parent"]),
  homework: new Set(["admin", "faculty", "student", "parent"]),
  syllabusitem: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  timetable: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  performancerecord: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  resultrecord: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  librarybook: new Set(["admin", "faculty", "student", "parent", "library"]),
  libraryissue: new Set(["admin", "faculty", "student", "parent", "library"]),
  complaint: new Set(["admin", "student", "parent"]),
  librarypolicy: new Set(["admin", "faculty", "student", "parent", "library"]),
  librarycategory: new Set(["admin", "faculty", "student", "parent", "library"]),
  libraryrenewallog: new Set(["admin", "faculty", "student", "parent", "library"]),
  libraryfinerecord: new Set(["admin", "faculty", "student", "parent", "library"]),
  librarylostbook: new Set(["admin", "faculty", "student", "parent", "library"]),
  department: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  subject: new Set(["admin", "faculty", "student", "parent", "director", "admissions", "img", "tp_cell"]),
  facultyassignment: new Set(["admin", "faculty", "student", "parent"]),
  expenserecord: new Set(["admin", "accounts"]),
  salaryrecord: new Set(["admin", "accounts", "faculty"]),
  feeadjustment: new Set(["admin", "accounts", "student", "parent"]),
  bankreconciliation: new Set(["admin", "accounts"]),
  messagethread: new Set(["admin", "faculty", "parent", "director", "admissions", "img", "tp_cell"]),
};

function broadcastUpdate(topic, payload = {}) {
  const topicKey = String(topic || "").toLowerCase();
  const allowed = TOPIC_ROLES[topicKey] || null;
  const safePayload = { action: payload?.action || "updated", id: payload?.id || null };
  const message = JSON.stringify({
    topic,
    payload: safePayload,
    timestamp: new Date().toISOString(),
  });

  for (const client of clients) {
    if (allowed && client.role !== "admin" && !allowed.has(client.role)) continue;
    try {
      client.res.write("data: " + message + "\n\n");
    } catch {
      clients.delete(client);
    }
  }
}

// Strictly targeted SSE delivery (only matching recipient userId sockets)
function sendToUsers(userIds, topic, payload = {}) {
  const list = Array.isArray(userIds) ? userIds : [userIds];
  const targets = new Set(list.filter(Boolean).map((id) => String(id)));
  if (targets.size === 0) return 0;

  const message = JSON.stringify({
    topic,
    payload,
    timestamp: new Date().toISOString(),
  });

  let delivered = 0;
  for (const client of clients) {
    if (!client.userId || !targets.has(String(client.userId))) continue;
    try {
      client.res.write("data: " + message + "\n\n");
      delivered++;
    } catch {
      clients.delete(client);
    }
  }
  return delivered;
}

function attachRealtimeHooks(sequelize) {
  if (!sequelize || sequelize.__realtimeHooksAttached) return;
  sequelize.__realtimeHooksAttached = true;

  const emitForInstance = (action) => (instance) => {
    const modelName = instance?.constructor?.name;
    if (!modelName || !TRACKED_MODELS.has(modelName)) return;
    broadcastUpdate(modelName, {
      action,
      id: instance.id || instance.role || null,
    });
  };

  sequelize.addHook("afterCreate", emitForInstance("created"));
  sequelize.addHook("afterUpdate", emitForInstance("updated"));
  sequelize.addHook("afterDestroy", emitForInstance("deleted"));
}

function realtimeStreamHandler(req, res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const client = {
    res,
    role: String(req.user?.role || "").toLowerCase(),
    userId: req.user?.sub || null,
  };
  res.write("data: " + JSON.stringify({ topic: "connected", timestamp: new Date().toISOString() }) + "\n\n");
  clients.add(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(heartbeat);
      clients.delete(client);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

module.exports = { broadcastUpdate, sendToUsers, attachRealtimeHooks, realtimeStreamHandler };