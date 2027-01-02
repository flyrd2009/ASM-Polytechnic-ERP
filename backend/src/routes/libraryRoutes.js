const express = require("express");
const { Op } = require("sequelize");
const router = express.Router();

const LibraryBook = require("../models/LibraryBook");
const LibraryIssue = require("../models/LibraryIssue");
const models = require("../models");
const db = require("../config/db");
const sequelize = models.sequelize || db.sequelize || db;
const { User, Student, Parent } = models;

const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/rbac");
const { broadcastUpdate } = require("../utils/realtime");
const { logAudit, auditMiddleware } = require("../utils/audit");

const DEFAULT_BOOK_TYPES = [
  "FICTION",
  "REFERENCE",
  "SAMPLE PAPER",
  "TEXT BOOK",
  "NOVEL",
  "QUESTION BANK",
  "ENGLISH LANGUAGE",
  "COMPETITIVE EXAM",
  "LAB MANUAL",
  "PROJECT REPORT",
  "JOURNAL / MAGAZINE",
  "OTHER",
];

const EXCLUDED_LIBRARY_SUBJECTS = new Set([
  "general literature / fiction",
  "competitive exams & aptitude",
  "general",
]);
function filterLibrarySubjects(list = []) {
  return list.filter((s) => !EXCLUDED_LIBRARY_SUBJECTS.has(String(s || "").trim().toLowerCase()));
}
const DEFAULT_SUBJECTS = [
  "Applied Mathematics",
  "Applied Physics",
  "Applied Chemistry",
  "Communication Skills",
  "English Language",
  "Computer Science & Engineering",
  "Programming in C / C++",
  "Database Management Systems",
  "Operating Systems",
  "Computer Networks",
  "Web Development / JavaScript",
  "Python Programming",
  "Electrical Engineering",
  "Electronics Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
];

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function diffDaysUtc(startDateStr, endDateStr) {
  if (!isValidDateStr(startDateStr) || !isValidDateStr(endDateStr)) return 0;
  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const [ey, em, ed] = endDateStr.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000));
}

function enrichIssueRow(row) {
  const plain = typeof row.toJSON === "function" ? row.toJSON() : { ...row };
  const today = getTodayStr();
  let isOverdue = false;
  let daysOverdue = 0;

  if (plain.status === "issued" && isValidDateStr(plain.dueDate) && plain.dueDate < today) {
    isOverdue = true;
    daysOverdue = diffDaysUtc(plain.dueDate, today);
  }

  return {
    ...plain,
    isOverdue,
    daysOverdue,
    displayStatus: plain.status === "returned" ? "Returned" : isOverdue ? "Overdue" : "Issued",
  };
}

function mergeUniqueStrings(defaults, extras) {
  defaults = Array.isArray(defaults) ? defaults : [];
  extras = Array.isArray(extras) ? extras : [];
  const seen = new Set();
  const result = [];
  for (const raw of [...defaults, ...extras]) {
    const val = String(raw || "").trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(val);
    }
  }
  return result;
}

async function getParentChildren(userId) {
  if (!Parent || !Student) return [];
  const parent = await Parent.findOne({ where: { userId } });
  if (!parent) return [];

  try {
    const direct = await Student.findAll({ where: { parentId: parent.id } });
    if (direct.length > 0) return direct;
  } catch {
    // fallback if parentId column is not present
  }

  if (typeof parent.getStudents === "function") {
    try {
      return await parent.getStudents();
    } catch {
      return [];
    }
  }
  return [];
}

router.use(requireAuth);

// GET /api/library/meta — Book types & subjects for OPAC searchable dropdowns
router.get("/meta", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const books = await LibraryBook.findAll({
    attributes: ["bookType", "subject"],
  });

  const dbTypes = books.map((b) => b.bookType).filter(Boolean);
  const dbSubjects = books.map((b) => b.subject).filter(Boolean);

  return res.status(200).json({
    bookTypes: mergeUniqueStrings(DEFAULT_BOOK_TYPES, dbTypes),
    subjects: filterLibrarySubjects(mergeUniqueStrings(DEFAULT_SUBJECTS, dbSubjects)),
  });
});

// GET /api/library/borrowers — Admin only: list students & faculty for Issue Book picker
router.get("/borrowers", requireRole("library"), async (req, res) => {
  const users = User
    ? await User.findAll({
        attributes: ["id", "fullName", "loginId", "role"],
        order: [["fullName", "ASC"]],
      }).catch(() => [])
    : [];

  const userById = new Map();
  for (const u of users) {
    userById.set(String(u.id), u);
  }

  const students = Student
    ? await Student.findAll({
        attributes: ["id", "userId", "enrollmentNo", "branch", "currentSemester"],
      }).catch(() => [])
    : [];

  const studentByUserId = new Map();
  const borrowers = [];

  for (const s of students) {
    const linkedUser = s.userId ? userById.get(String(s.userId)) : null;
    if (linkedUser) studentByUserId.set(String(linkedUser.id), s);
    const fullName = linkedUser?.fullName || s.enrollmentNo || "Student";
    borrowers.push({
      key: `student:${s.id}`,
      borrowerRole: "student",
      studentId: String(s.id),
      borrowerUserId: s.userId ? String(s.userId) : "",
      borrowerLoginId: linkedUser?.loginId || "",
      borrowerEnrollmentNo: s.enrollmentNo || "",
      borrowerName: fullName,
      meta: `${s.enrollmentNo || linkedUser?.loginId || "No Enr"}${s.currentSemester ? ` - Sem ${s.currentSemester}` : ""}`,
    });
  }

  for (const u of users) {
    const role = String(u.role || "").toLowerCase();
    if (role === "parent") continue;
    if (studentByUserId.has(String(u.id))) continue;
    borrowers.push({
      key: `user:${u.id}`,
      borrowerRole: role || "faculty",
      studentId: "",
      borrowerUserId: String(u.id),
      borrowerLoginId: u.loginId || "",
      borrowerEnrollmentNo: "",
      borrowerName: u.fullName || u.loginId || "Staff",
      meta: `${u.loginId || ""} - ${role}`,
    });
  }

  borrowers.sort((a, b) => a.borrowerName.localeCompare(b.borrowerName));
  return res.status(200).json({ borrowers });
});

// GET /api/library/books — Search Books / OPAC (All 4 academic roles)
router.get("/books", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const { bookType, subject, keywords, year, branch, semester, availability } = req.query;

  let books = await LibraryBook.findAll({
    order: [
      ["title", "ASC"],
      ["createdAt", "DESC"],
    ],
  });

  if (bookType && String(bookType).trim() && String(bookType).trim().toUpperCase() !== "ALL") {
    const bt = String(bookType).trim().toLowerCase();
    books = books.filter((b) => String(b.bookType || "").trim().toLowerCase() === bt);
  }

  if (subject && String(subject).trim() && String(subject).trim().toUpperCase() !== "ALL") {
    const sub = String(subject).trim().toLowerCase();
    books = books.filter((b) => String(b.subject || "").trim().toLowerCase() === sub);
  }

  if (branch && String(branch).trim() && String(branch).trim().toUpperCase() !== "ALL") {
    const br = String(branch).trim().toLowerCase();
    books = books.filter((b) => String(b.branch || "").trim().toLowerCase() === br);
  }

  if (year && String(year).trim() && String(year).trim().toUpperCase() !== "ALL") {
    const yearMap = { "1st Year": [1, 2], "2nd Year": [3, 4], "3rd Year": [5, 6] };
    const allowedSems = yearMap[String(year).trim()];
    if (allowedSems) books = books.filter((b) => allowedSems.includes(Number(b.semester)));
  }
  if (semester && String(semester).trim() && String(semester).trim().toUpperCase() !== "ALL") {
    const semNum = Number(semester);
    if (semNum >= 1 && semNum <= 6) {
      books = books.filter((b) => Number(b.semester) === semNum);
    }
  }

  if (availability === "available") {
    books = books.filter((b) => Number(b.availableCopies) > 0);
  } else if (availability === "unavailable") {
    books = books.filter((b) => Number(b.availableCopies) <= 0);
  }

  if (keywords && String(keywords).trim()) {
    const tokens = String(keywords).trim().toLowerCase().split(/\s+/).filter(Boolean);
    books = books.filter((b) => {
      const hay = `${b.accessionNo || ""} ${b.title || ""} ${b.author || ""} ${b.bookType || ""} ${b.subject || ""} ${b.publisher || ""} ${b.isbn || ""} ${b.rackLocation || ""} ${b.branch || ""} ${b.description || ""}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }

  return res.status(200).json({ books });
});

// POST /api/library/books — Admin only: add book to catalog
router.post("/books", requireRole("library"), auditMiddleware("library.book.create", "LibraryBook"), async (req, res) => {
  const rawAccession = String(req.body?.accessionNo || "").trim();
  const title = String(req.body?.title || "").trim();
  const author = String(req.body?.author || "").trim();
  const bookType = String(req.body?.bookType || "TEXT BOOK").trim().toUpperCase();
  const subject = String(req.body?.subject || "").trim();
  const publisher = String(req.body?.publisher || "").trim();
  const isbn = String(req.body?.isbn || "").trim();
  const edition = String(req.body?.edition || "").trim();
  const branch = String(req.body?.branch || "").trim();
  const semesterRaw = String(req.body?.semester || "").trim();
  const rackLocation = String(req.body?.rackLocation || "").trim();
  const description = String(req.body?.description || "").trim();
  const totalCopies = Number(req.body?.totalCopies ?? 1);

  if (!title || !author || !bookType || !subject) {
    return res.status(400).json({
      error: "Title, Author, Book Type, and Subject are required.",
    });
  }

  if (!Number.isInteger(totalCopies) || totalCopies < 1) {
    return res.status(400).json({ error: "Total copies must be a whole number of at least 1." });
  }

  let semester = null;
  if (semesterRaw && semesterRaw !== "ALL") {
    const semNum = Number(semesterRaw);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 6) {
      return res.status(400).json({ error: "Semester must be between 1 and 6." });
    }
    semester = semNum;
  }

  const accessionNo = rawAccession || `ASM-LIB-${Date.now().toString().slice(-6)}`;
  const existing = await LibraryBook.findOne({ where: { accessionNo } });
  if (existing) {
    return res.status(400).json({ error: `Accession No "${accessionNo}" already exists.` });
  }

  const creator = User ? await User.findByPk(req.user.sub).catch(() => null) : null;

  const book = await LibraryBook.create({
    accessionNo,
    title,
    author,
    bookType,
    subject,
    publisher: publisher || null,
    isbn: isbn || null,
    edition: edition || null,
    branch: branch && branch !== "ALL" ? branch : null,
    semester,
    rackLocation: rackLocation || null,
    totalCopies,
    availableCopies: totalCopies,
    description: description || null,
    addedBy: req.user.sub,
    addedByName: creator?.fullName || "Admin",
  });

  broadcastUpdate("LibraryBook", { action: "created", id: book.id });
  return res.status(201).json({
    message: "Book added to library catalog.",
    book,
  });
});

// PATCH /api/library/books/:id — Admin only: update catalog details & copy count safely
router.patch("/books/:id", requireRole("library"), auditMiddleware("library.book.update", "LibraryBook"), async (req, res) => {
  const book = await LibraryBook.findByPk(req.params.id);
  if (!book) {
    return res.status(404).json({ error: "Book not found." });
  }

  const accessionNo =
    req.body?.accessionNo !== undefined ? String(req.body.accessionNo).trim() : book.accessionNo;
  const title = req.body?.title !== undefined ? String(req.body.title).trim() : book.title;
  const author = req.body?.author !== undefined ? String(req.body.author).trim() : book.author;
  const bookType =
    req.body?.bookType !== undefined
      ? String(req.body.bookType).trim().toUpperCase()
      : book.bookType;
  const subject = req.body?.subject !== undefined ? String(req.body.subject).trim() : book.subject;
  const totalCopies =
    req.body?.totalCopies !== undefined ? Number(req.body.totalCopies) : Number(book.totalCopies);

  if (!accessionNo || !title || !author || !bookType || !subject) {
    return res.status(400).json({
      error: "Accession No, Title, Author, Book Type, and Subject are required.",
    });
  }

  if (accessionNo !== book.accessionNo) {
    const dup = await LibraryBook.findOne({ where: { accessionNo } });
    if (dup) {
      return res.status(400).json({ error: `Accession No "${accessionNo}" already exists.` });
    }
  }

  if (!Number.isInteger(totalCopies) || totalCopies < 1) {
    return res.status(400).json({ error: "Total copies must be a whole number of at least 1." });
  }

  const activeIssued = await LibraryIssue.count({
    where: { bookId: book.id, status: "issued" },
  });
  if (totalCopies < activeIssued) {
    return res.status(400).json({
      error: `Cannot reduce total copies below the ${activeIssued} currently issued copy(ies).`,
    });
  }

  let semester = book.semester;
  if (req.body?.semester !== undefined) {
    const semesterRaw = String(req.body.semester || "").trim();
    if (!semesterRaw || semesterRaw === "ALL") {
      semester = null;
    } else {
      const semNum = Number(semesterRaw);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 6) {
        return res.status(400).json({ error: "Semester must be between 1 and 6." });
      }
      semester = semNum;
    }
    // 1st Year common rule: Sem 1-2 have no branch
    if (semester && Number(semester) <= 2) { branch = null; }
  }

  const branchRaw =
    req.body?.branch !== undefined ? String(req.body.branch || "").trim() : book.branch || "";

  await book.update({
    accessionNo,
    title,
    author,
    bookType,
    subject,
    publisher:
      req.body?.publisher !== undefined
        ? String(req.body.publisher || "").trim() || null
        : book.publisher,
    isbn:
      req.body?.isbn !== undefined ? String(req.body.isbn || "").trim() || null : book.isbn,
    edition:
      req.body?.edition !== undefined
        ? String(req.body.edition || "").trim() || null
        : book.edition,
    branch: branchRaw && branchRaw !== "ALL" ? branchRaw : null,
    semester,
    rackLocation:
      req.body?.rackLocation !== undefined
        ? String(req.body.rackLocation || "").trim() || null
        : book.rackLocation,
    totalCopies,
    availableCopies: totalCopies - activeIssued,
    description:
      req.body?.description !== undefined
        ? String(req.body.description || "").trim() || null
        : book.description,
  });

  broadcastUpdate("LibraryBook", { action: "updated", id: book.id });
  return res.status(200).json({ message: "Book updated.", book });
});

// DELETE /api/library/books/:id — Admin only (blocked if active issued copies exist)
router.delete("/books/:id", requireRole("library", "admin", "director"), async (req, res) => {
  await logAudit(req, { action: "library.book.delete_blocked", resource: "LibraryBook", resourceId: req.params.id });
  return res.status(403).json({ error: "Direct book deletion is restricted. Submit a book_category_delete or archive approval request." });
}, async (req, res) => {
  const book = await LibraryBook.findByPk(req.params.id);
  if (!book) {
    return res.status(404).json({ error: "Book not found." });
  }

  const activeIssued = await LibraryIssue.count({
    where: { bookId: book.id, status: "issued" },
  });
  if (activeIssued > 0) {
    return res.status(400).json({
      error: `Cannot delete "${book.title}" while ${activeIssued} copy(ies) are still issued out. Mark them returned first.`,
    });
  }

  await book.destroy();
  broadcastUpdate("LibraryBook", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Book deleted from catalog." });
});

// GET /api/library/issues — Issued Book History (Admin: all; Faculty/Student: own; Parent: linked child)
router.get("/issues", requireRole("admin", "library", "faculty", "student", "parent", "director"), async (req, res) => {
  const role = String(req.user.role || "").toLowerCase();
  const { status, borrowerRole, search } = req.query;
  const where = {};

  if (role === "student") {
    const student = Student ? await Student.findOne({ where: { userId: req.user.sub } }) : null;
    const userDoc = User ? await User.findByPk(req.user.sub).catch(() => null) : null;
    const orClauses = [{ borrowerUserId: String(req.user.sub) }];
    if (student?.id) orClauses.push({ studentId: String(student.id) });
    if (student?.enrollmentNo) {
      const rawEnr = String(student.enrollmentNo).trim();
      orClauses.push({
        borrowerEnrollmentNo: { [Op.in]: [rawEnr, rawEnr.toUpperCase(), rawEnr.toLowerCase()] },
      });
    }
    if (userDoc?.loginId) {
      const rawLogin = String(userDoc.loginId).trim();
      orClauses.push({
        borrowerLoginId: { [Op.in]: [rawLogin, rawLogin.toUpperCase(), rawLogin.toLowerCase()] },
      });
    }
    where[Op.or] = orClauses;
  } else if (role === "faculty") {
    const userDoc = User ? await User.findByPk(req.user.sub).catch(() => null) : null;
    const orClauses = [{ borrowerUserId: String(req.user.sub) }];
    if (userDoc?.loginId) {
      const rawLogin = String(userDoc.loginId).trim();
      orClauses.push({
        borrowerLoginId: { [Op.in]: [rawLogin, rawLogin.toUpperCase(), rawLogin.toLowerCase()] },
      });
    }
    where[Op.or] = orClauses;
  } else if (role === "parent") {
    const children = await getParentChildren(req.user.sub);
    if (children.length === 0) {
      return res.status(200).json({ issues: [] });
    }
    const orClauses = [];
    for (const child of children) {
      if (child.id) orClauses.push({ studentId: String(child.id) });
      if (child.userId) orClauses.push({ borrowerUserId: String(child.userId) });
      if (child.enrollmentNo) {
        const rawEnr = String(child.enrollmentNo).trim();
        orClauses.push({
          borrowerEnrollmentNo: { [Op.in]: [rawEnr, rawEnr.toUpperCase(), rawEnr.toLowerCase()] },
        });
      }
    }
    if (orClauses.length === 0) {
      return res.status(200).json({ issues: [] });
    }
    where[Op.or] = orClauses;
  } else if (borrowerRole && borrowerRole !== "ALL") {
    where.borrowerRole = String(borrowerRole).trim().toLowerCase();
  }

  const rows = await LibraryIssue.findAll({
    where,
    order: [
      ["issueDate", "DESC"],
      ["createdAt", "DESC"],
    ],
  });

  let enriched = rows.map(enrichIssueRow);

  if (status && status !== "ALL") {
    const st = String(status).trim().toLowerCase();
    if (st === "overdue") {
      enriched = enriched.filter((r) => r.isOverdue);
    } else {
      enriched = enriched.filter((r) => String(r.status || "").toLowerCase() === st);
    }
  }

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    enriched = enriched.filter((r) =>
      `${r.bookTitle || ""} ${r.accessionNo || ""} ${r.subject || ""} ${r.bookType || ""} ${r.borrowerName || ""} ${r.borrowerEnrollmentNo || ""} ${r.borrowerLoginId || ""}`
        .toLowerCase()
        .includes(q)
    );
  }

  return res.status(200).json({ issues: enriched });
});

// POST /api/library/issues — Admin only: issue a book and decrement availableCopies
router.post("/issues", requireRole("library"), auditMiddleware("library.issue.create", "LibraryIssue"), async (req, res) => {
  const bookId = String(req.body?.bookId || "").trim();
  const borrowerName = String(req.body?.borrowerName || "").trim();
  const borrowerRole = String(req.body?.borrowerRole || "student").trim().toLowerCase();
  let borrowerUserId = String(req.body?.borrowerUserId || "").trim() || null;
  let studentId = String(req.body?.studentId || "").trim() || null;
  let borrowerLoginId = String(req.body?.borrowerLoginId || "").trim() || null;
  let borrowerEnrollmentNo = String(req.body?.borrowerEnrollmentNo || "").trim() || null;
  const issueDate = String(req.body?.issueDate || getTodayStr()).trim();
  const dueDate = String(req.body?.dueDate || "").trim();
  const issueRemarks = String(req.body?.issueRemarks || "").trim();

  if (!bookId || !borrowerName || !isValidDateStr(issueDate) || !isValidDateStr(dueDate)) {
    return res.status(400).json({
      error: "Book, Borrower Name, valid Issue Date, and valid Due Date are required.",
    });
  }

  if (dueDate < issueDate) {
    return res.status(400).json({ error: "Due date cannot be earlier than issue date." });
  }

  // Read-only auto-link outside transaction to prevent SQLite lock contention
  if ((!studentId || !borrowerUserId) && borrowerEnrollmentNo && Student) {
    const matched = await Student.findOne({
      where: {
        enrollmentNo: {
          [Op.in]: [
            borrowerEnrollmentNo,
            borrowerEnrollmentNo.toUpperCase(),
            borrowerEnrollmentNo.toLowerCase(),
          ],
        },
      },
    }).catch(() => null);
    if (matched) {
      if (!studentId && matched.id) studentId = String(matched.id);
      if (!borrowerUserId && matched.userId) borrowerUserId = String(matched.userId);
    }
  }

  if (!borrowerUserId && borrowerLoginId && User) {
    const matchedUser = await User.findOne({
      where: {
        loginId: {
          [Op.in]: [borrowerLoginId, borrowerLoginId.toUpperCase(), borrowerLoginId.toLowerCase()],
        },
      },
    }).catch(() => null);
    if (matchedUser?.id) borrowerUserId = String(matchedUser.id);
  }

  const creator = User ? await User.findByPk(req.user.sub).catch(() => null) : null;

  const outcome = await sequelize.transaction(async (t) => {
    const book = await LibraryBook.findByPk(bookId, { transaction: t });
    if (!book) {
      return { status: 404, error: "Selected book not found." };
    }
    if (Number(book.availableCopies) <= 0) {
      return { status: 400, error: `"${book.title}" has no available copies left to issue.` };
    }

    await book.update(
      { availableCopies: Number(book.availableCopies) - 1 },
      { transaction: t }
    );

    const issue = await LibraryIssue.create(
      {
        bookId: book.id,
        accessionNo: book.accessionNo,
        bookTitle: book.title,
        bookType: book.bookType,
        subject: book.subject,
        borrowerUserId,
        studentId,
        borrowerLoginId,
        borrowerEnrollmentNo,
        borrowerName,
        borrowerRole: ["student", "faculty", "admin", "accounts", "library"].includes(borrowerRole)
          ? borrowerRole
          : "student",
        issueDate,
        dueDate,
        returnDate: null,
        status: "issued",
        fineAmount: 0,
        issueRemarks: issueRemarks || null,
        issuedBy: req.user.sub,
        issuedByName: creator?.fullName || "Admin",
      },
      { transaction: t }
    );

    return { status: 201, issue };
  });

  if (outcome.error) {
    return res.status(outcome.status).json({ error: outcome.error });
  }

  broadcastUpdate("LibraryBook", { action: "updated", id: bookId });
  broadcastUpdate("LibraryIssue", { action: "created", id: outcome.issue.id });
  return res.status(201).json({
    message: "Book issued and history updated in real time.",
    issue: enrichIssueRow(outcome.issue),
  });
});

// PATCH /api/library/issues/:id/return — Admin only: mark issued book as returned
router.patch("/issues/:id/return", requireRole("library"), auditMiddleware("library.issue.return", "LibraryIssue"), async (req, res) => {
  const returnDate = String(req.body?.returnDate || getTodayStr()).trim();
  const fineAmountRaw = req.body?.fineAmount !== undefined ? Number(req.body.fineAmount) : 0;
  const returnRemarks = String(req.body?.returnRemarks || "").trim();

  if (!isValidDateStr(returnDate)) {
    return res.status(400).json({ error: "Return date must be in YYYY-MM-DD format." });
  }
  if (!Number.isFinite(fineAmountRaw) || fineAmountRaw < 0) {
    return res.status(400).json({ error: "Fine amount must be 0 or greater." });
  }

  const receiver = User ? await User.findByPk(req.user.sub).catch(() => null) : null;

  const outcome = await sequelize.transaction(async (t) => {
    const issue = await LibraryIssue.findByPk(req.params.id, { transaction: t });
    if (!issue) {
      return { status: 404, error: "Issue record not found." };
    }
    if (issue.status === "returned") {
      return { status: 400, error: "This book has already been marked as returned." };
    }
    if (returnDate < issue.issueDate) {
      return { status: 400, error: "Return date cannot be earlier than issue date." };
    }

    await issue.update(
      {
        status: "returned",
        returnDate,
        fineAmount: Number(fineAmountRaw.toFixed(2)),
        returnRemarks: returnRemarks || null,
        receivedBy: req.user.sub,
        receivedByName: receiver?.fullName || "Admin",
      },
      { transaction: t }
    );

    const book = await LibraryBook.findByPk(issue.bookId, { transaction: t });
    if (book) {
      const nextAvailable = Math.min(Number(book.totalCopies), Number(book.availableCopies) + 1);
      await book.update({ availableCopies: nextAvailable }, { transaction: t });
    }

    return { status: 200, issue, bookId: issue.bookId };
  });

  if (outcome.error) {
    return res.status(outcome.status).json({ error: outcome.error });
  }

  broadcastUpdate("LibraryBook", { action: "updated", id: outcome.bookId });
  broadcastUpdate("LibraryIssue", { action: "updated", id: outcome.issue.id });
  return res.status(200).json({
    message: "Book marked as returned and copy restored.",
    issue: enrichIssueRow(outcome.issue),
  });
});

// DELETE /api/library/issues/:id — Admin only (only already-returned records)
router.delete("/issues/:id", requireRole("library", "admin", "director"), async (req, res) => {
  await logAudit(req, { action: "library.issue.delete_blocked", resource: "LibraryIssue", resourceId: req.params.id });
  return res.status(403).json({ error: "Issued book records cannot be permanently deleted." });
}, async (req, res) => {
  const issue = await LibraryIssue.findByPk(req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue record not found." });
  }
  if (issue.status === "issued") {
    return res.status(400).json({
      error: "Mark this book as returned before deleting the history record.",
    });
  }

  await issue.destroy();
  broadcastUpdate("LibraryIssue", { action: "deleted", id: req.params.id });
  return res.status(200).json({ message: "Issue history record deleted." });
});

module.exports = router;