import { createPortal } from "react-dom";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";
import YearBranchSemesterPicker, { parseCategoryLabel } from "../components/YearBranchSemesterPicker";
import { useRealtimeSync, notifyLocalTabs } from "../hooks/useRealtimeSync";
import { useFeedback } from "../components/FeedbackProvider";
import { ErpTrendChart } from "../components/ErpCharts";
import { getLockedFacultyBranch } from "../utils/branchScope";


const EXCLUDED_LIBRARY_SUBJECTS = new Set([
  "general literature / fiction",
  "competitive exams & aptitude",
  "general",
]);
function filterLibrarySubjects(list = []) {
  return (Array.isArray(list) ? list : []).filter(
    (s) => !EXCLUDED_LIBRARY_SUBJECTS.has(String(s || "").trim().toLowerCase())
  );
}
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

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysStr(baseDateStr, days) {
  const [y, m, d] = String(baseDateStr || getTodayStr()).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const ry = dt.getFullYear();
  const rm = String(dt.getMonth() + 1).padStart(2, "0");
  const rd = String(dt.getDate()).padStart(2, "0");
  return `${ry}-${rm}-${rd}`;
}

function SearchableSelect({ label, required, value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const [menuRect, setMenuRect] = useState({ top: 0, left: 0, width: 240 }); // ERP_PORTAL_RECT_SYNC

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, query]);

  function handleSelect(val) {
    onChange(val);
    setOpen(false);
    setQuery("");
  }

  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const updateRect = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = containerRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const width = r.width || 240;
        const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
        const menuEst = 310;
        const spaceBelow = window.innerHeight - r.bottom;
        const top = spaceBelow < menuEst && r.top > menuEst ? Math.max(8, r.top - menuEst - 4) : r.bottom + 4;
        setMenuRect({ top, left, width });
      });
    };
    updateRect();
    window.addEventListener("scroll", updateRect, true);
    window.addEventListener("resize", updateRect); // ERP_RESIZE_OBSERVER_SYNC
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateRect) : null;
      if (ro && containerRef.current) ro.observe(containerRef.current);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateRect, true);
      window.removeEventListener("resize", updateRect);
      if (ro) ro.disconnect();
    };
  }, [open]);
  return (
    <div ref={containerRef} className="relative">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Borrowing Activity</p>
        </div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-primary)" }}>
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full h-10 px-3 rounded-lg border text-left text-sm flex items-center justify-between gap-2 transition-colors"
        style={{
          borderColor: open ? "var(--brand-primary, #2563eb)" : "var(--glass-surface-border)",
          backgroundColor: "var(--card-bg, var(--glass-surface-bg, #1e293b))",
          color: value ? "var(--text-primary)" : "var(--text-muted)",
          boxShadow: open ? "0 0 0 2px rgba(37, 99, 235, 0.14)" : "none",
        }}
      >
        <span className="truncate">{value || placeholder}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {value && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onChange("");
                }
              }}
              className="text-xs px-1 rounded hover:bg-slate-200/70"
              style={{ color: "var(--text-muted)" }}
              title="Clear selection"
            >
              x
            </span>
          )}
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            className={`transition-transform ${open ? "rotate-180" : ""}`}
            style={{ color: "var(--text-muted)" }}
          >
            <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && createPortal(
        <div
          className="asm-dropdown-solid rounded-lg border shadow-2xl overflow-hidden"
          style={{
            position: "fixed",
            zIndex: 9999,
            top: menuRect.top,
            left: menuRect.left,
            width: menuRect.width,
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="p-2 border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full h-9 px-3 rounded-md border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                borderColor: "#60a5fa",
                backgroundColor: "transparent",
                color: "inherit",
              }}
            />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => handleSelect("")}
              className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-slate-500/10"
              style={{ color: "var(--text-muted)" }}
            >
              {placeholder} (All)
            </button>

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-center" style={{ color: "var(--text-muted)" }}>
                No matches found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const selected = value === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className={`w-full px-3 py-2 text-left text-sm transition-colors ${
                      selected ? "font-semibold" : "hover:bg-slate-500/10"
                    }`}
                    style={{
                      backgroundColor: selected ? "rgba(37, 99, 235, 0.1)" : undefined,
                      color: selected ? "#2563eb" : "var(--text-primary)",
                    }}
                  >
                    {opt}
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default function Library() {
const { user } = useAuth();
  const lockedFacultyBranch = getLockedFacultyBranch(user);
  const { confirmDialog, toast } = useFeedback();
  const isAdmin = String(user?.role || "").toLowerCase() === "library";
  const manageFormRef = useRef(null);

  const [activeTab, setActiveTab] = useState("history"); // "history" | "search" | "manage"

  // Shared metadata
  const [bookTypes, setBookTypes] = useState(DEFAULT_BOOK_TYPES);
  const HIDDEN_LIBRARY_SUBJECTS = new Set([
  "general literature / fiction",
  "competitive exams & aptitude",
  "general",
]);
function filterLibrarySubjects(list = []) {
  return list.filter((s) => !HIDDEN_LIBRARY_SUBJECTS.has(String(s || "").trim().toLowerCase()));
}
const [subjects, setSubjects] = useState([]);
  const [borrowers, setBorrowers] = useState([]);

  // OPAC Search state
  const [searchBookType, setSearchBookType] = useState("");
  const [searchSubject, setSearchSubject] = useState("");
  const [searchKeywords, setSearchKeywords] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(true);

  // Full catalog for Admin tab
  const [catalogBooks, setCatalogBooks] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Issued Book History state
  const [issues, setIssues] = useState([]);
  const [loadingIssues, setLoadingIssues] = useState(true);
  const [historyStatus, setHistoryStatus] = useState("ALL");
  const [historySearch, setHistorySearch] = useState("");

  // Add / Edit Book Form (Admin)
  const [editingBookId, setEditingBookId] = useState(null);
  const [accessionNo, setAccessionNo] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [formBookType, setFormBookType] = useState("TEXT BOOK");
  const [formSubject, setFormSubject] = useState("");
  const [publisher, setPublisher] = useState("");
  const [isbn, setIsbn] = useState("");
  const [edition, setEdition] = useState("");
  const [branch, setBranch] = useState("ALL");
  const [year, setYear] = useState("");
  const [searchYear, setSearchYear] = useState("");
  const [searchBranch, setSearchBranch] = useState("");
  const [searchSemester, setSearchSemester] = useState("");
  const [semester, setSemester] = useState("ALL");
  const [rackLocation, setRackLocation] = useState("");
  const [totalCopies, setTotalCopies] = useState("1");
  const [description, setDescription] = useState("");
  const [savingBook, setSavingBook] = useState(false);

  // Issue Book Form (Admin — reusable in Manage tab and Quick Issue modal)
  const [issueModalBook, setIssueModalBook] = useState(null);
  const [issueBookId, setIssueBookId] = useState("");
  const [selectedBorrowerKey, setSelectedBorrowerKey] = useState("");
  const [borrowerName, setBorrowerName] = useState("");
  const [borrowerRole, setBorrowerRole] = useState("student");
  const [borrowerUserId, setBorrowerUserId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [borrowerLoginId, setBorrowerLoginId] = useState("");
  const [borrowerEnrollmentNo, setBorrowerEnrollmentNo] = useState("");
  const [issueDate, setIssueDate] = useState(() => getTodayStr());
  const [dueDate, setDueDate] = useState(() => addDaysStr(getTodayStr(), 14));
  const [issueRemarks, setIssueRemarks] = useState("");
  const [issuingBook, setIssuingBook] = useState(false);

  // Return Book Modal (Admin)
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnDate, setReturnDate] = useState(() => getTodayStr());
  const [fineAmount, setFineAmount] = useState("0");
  const [returnRemarks, setReturnRemarks] = useState("");
  const [returningBook, setReturningBook] = useState(false);

  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const loadMeta = useCallback(async () => {
    try {
      const { data } = await api.get("/library/meta");
      if (Array.isArray(data?.bookTypes) && data.bookTypes.length > 0) {
        setBookTypes(data.bookTypes);
      }
      if (Array.isArray(data?.subjects)) {
        setSubjects(filterLibrarySubjects(data.subjects));
      }
    } catch {
      // keep defaults
    }
  }, []);
  // SCROLL_SYNC_WIRED
  useEffect(() => {
    const onScrollOrResize = () => window.dispatchEvent(new Event("erp-dropdown-sync"));
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  const loadBorrowers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await api.get("/library/borrowers");
      setBorrowers(Array.isArray(data?.borrowers) ? data.borrowers : []);
    } catch {
      setBorrowers([]);
    }
  }, [isAdmin]);

  const runBookSearch = useCallback(
    async (overrides) => {
      setSearching(true);
      try {
        const bt = overrides?.bookType !== undefined ? overrides.bookType : searchBookType;
        const sub = overrides?.subject !== undefined ? overrides.subject : searchSubject;
        const kw = overrides?.keywords !== undefined ? overrides.keywords : searchKeywords;
        const params = {};
        if (bt) params.bookType = bt;
        if (sub) params.subject = sub;
        if (kw.trim()) params.keywords = kw.trim();

        const { data } = await api.get("/library/books", { params });
        setSearchResults(Array.isArray(data?.books) ? data.books : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not search library catalog."));
      } finally {
        setSearching(false);
      }
    },
    [searchBookType, searchSubject, searchKeywords]
  );

  const loadCatalog = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingCatalog(true);
    try {
      const { data } = await api.get("/library/books");
      setCatalogBooks(Array.isArray(data?.books) ? data.books : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load full catalog."));
    } finally {
      setLoadingCatalog(false);
    }
  }, [isAdmin]);

  const loadIssues = useCallback(async () => {
    setLoadingIssues(true);
    try {
      const { data } = await api.get("/library/issues");
      setIssues(Array.isArray(data?.issues) ? data.issues : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load issued book history."));
    } finally {
      setLoadingIssues(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    loadMeta();
    runBookSearch();
    loadIssues();
    if (isAdmin) {
      loadCatalog();
      loadBorrowers();
    }
  }, [loadMeta, runBookSearch, loadIssues, isAdmin, loadCatalog, loadBorrowers]);

  useEffect(() => {
    loadMeta();
    runBookSearch({ bookType: "", subject: "", keywords: "" });
    loadIssues();
    if (isAdmin) {
      loadCatalog();
      loadBorrowers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useRealtimeSync(["LibraryBook", "LibraryIssue"], () => {
    loadMeta();
    runBookSearch();
    loadIssues();
    if (isAdmin) loadCatalog();
  });

  const filteredIssues = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return issues.filter((row) => {
      if (historyStatus === "issued" && row.status !== "issued") return false;
      if (historyStatus === "overdue" && !row.isOverdue) return false;
      if (historyStatus === "returned" && row.status !== "returned") return false;
      if (q) {
        const hay = `${row.bookTitle || ""} ${row.accessionNo || ""} ${row.subject || ""} ${row.bookType || ""} ${row.borrowerName || ""} ${row.borrowerEnrollmentNo || ""} ${row.borrowerLoginId || ""}`.toLowerCase();
        return matchesSearchQuery(hay, q);
      }
      return true;
    });
  }, [issues, historyStatus, historySearch]);

  const historyStats = useMemo(() => {
    const total = issues.length;
    const active = issues.filter((r) => r.status === "issued").length;
    const overdue = issues.filter((r) => r.isOverdue).length;
    const returned = issues.filter((r) => r.status === "returned").length;
    return { total, active, overdue, returned };
  }, [issues]);

  const availableBooksForIssue = useMemo(
    () => catalogBooks.filter((b) => Number(b.availableCopies) > 0),
    [catalogBooks]
  );

  function handleSearchSubmit(e) {
    e.preventDefault();
    setError("");
    setMsg("");
    runBookSearch();
  }

  function handleResetSearch() {
    setSearchBookType("");
    setSearchSubject("");
    setSearchKeywords("");
    setSearchYear("");
    setSearchBranch("");
    setSearchSemester("");
    setError("");
    setMsg("");
    runBookSearch({ bookType: "", subject: "", keywords: "" });
  }

  function resetBookForm() {
    setEditingBookId(null);
    setAccessionNo("");
    setBookTitle("");
    setAuthor("");
    setFormBookType("TEXT BOOK");
    setFormSubject("");
    setPublisher("");
    setIsbn("");
    setEdition("");
    setBranch("ALL");
    setYear("");

    setSemester("ALL");
    setRackLocation("");
    setTotalCopies("1");
    setDescription("");
  }

  function resetIssueForm() {
    setIssueBookId("");
    setSelectedBorrowerKey("");
    setBorrowerName("");
    setBorrowerRole("student");
    setBorrowerUserId("");
    setStudentId("");
    setBorrowerLoginId("");
    setBorrowerEnrollmentNo("");
    const today = getTodayStr();
    setIssueDate(today);
    setDueDate(addDaysStr(today, 14));
    setIssueRemarks("");
  }

  function handlePickBorrower(key) {
    setSelectedBorrowerKey(key);
    if (!key) {
      setBorrowerUserId("");
      setStudentId("");
      setBorrowerLoginId("");
      setBorrowerEnrollmentNo("");
      return;
    }
    const found = borrowers.find((b) => b.key === key);
    if (!found) return;
    setBorrowerName(found.borrowerName);
    setBorrowerRole(found.borrowerRole);
    setBorrowerUserId(found.borrowerUserId || "");
    setStudentId(found.studentId || "");
    setBorrowerLoginId(found.borrowerLoginId || "");
    setBorrowerEnrollmentNo(found.borrowerEnrollmentNo || "");
  }

  function handleEditBook(book) {
    setEditingBookId(book.id);
    setAccessionNo(book.accessionNo || "");
    setBookTitle(book.title || "");
    setAuthor(book.author || "");
    setFormBookType(book.bookType || "TEXT BOOK");
    setFormSubject(book.subject || "");
    setPublisher(book.publisher || "");
    setIsbn(book.isbn || "");
    setEdition(book.edition || "");
    setBranch(book.branch || "ALL");
    const _semNum = Number(book.semester || 0);
    const derivedYear = _semNum >= 1 && _semNum <= 2 ? "1st Year" : _semNum >= 3 && _semNum <= 4 ? "2nd Year" : _semNum >= 5 && _semNum <= 6 ? "3rd Year" : "";
    setYear(derivedYear);
    setSemester(book.semester ? String(book.semester) : "ALL");
    setRackLocation(book.rackLocation || "");
    setTotalCopies(String(book.totalCopies ?? 1));
    setDescription(book.description || "");
    setActiveTab("manage");
    setMsg("");
    setError("");
    setTimeout(() => manageFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function handleSaveBook(e) {
    e.preventDefault();
    if (!bookTitle.trim() || !author.trim() || !formBookType.trim() || !formSubject.trim()) {
      setError("Title, Author, Book Type, and Subject are required.");
      return;
    }
    setSavingBook(true);
    setError("");
    setMsg("");

    try {
      const payload = {
        accessionNo: accessionNo.trim(),
        title: bookTitle.trim(),
        author: author.trim(),
        bookType: formBookType.trim().toUpperCase(),
        subject: formSubject.trim(),
        publisher: publisher.trim(),
        isbn: isbn.trim(),
        edition: edition.trim(),
        branch: year === "1st Year" || branch === "ALL" ? "" : branch,
        semester: semester === "ALL" ? "" : Number(semester),
        rackLocation: rackLocation.trim(),
        totalCopies: Number(totalCopies),
        description: description.trim(),
      };

      if (editingBookId) {
        await api.patch(`/library/books/${editingBookId}`, payload);
        setMsg("Book updated in catalog.");
      } else {
        await api.post("/library/books", payload);
        setMsg("Book added to library catalog.");
      }
      resetBookForm();
      notifyLocalTabs("LibraryBook");
      refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save book."));
    } finally {
      setSavingBook(false);
    }
  }

  async function handleDeleteBook(book) {
    if (!(await confirmDialog({ title: "Confirm Delete", message: `Delete "${book.title}" (${book.accessionNo}) from catalog?`, confirmText: "Delete", danger: true }))) return;
    setError("");
    setMsg("");
    try {
      await api.delete(`/library/books/${book.id}`);
      if (editingBookId === book.id) resetBookForm();
      setMsg("Book removed from catalog.");
      notifyLocalTabs("LibraryBook");
      refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete book."));
    }
  }

  function openQuickIssueModal(book) {
    resetIssueForm();
    setIssueBookId(book.id);
    setIssueModalBook(book);
    setError("");
    setMsg("");
  }

  async function handleIssueBookSubmit(e) {
    e.preventDefault();
    const targetBookId = issueModalBook ? issueModalBook.id : issueBookId;
    if (!targetBookId || !borrowerName.trim()) {
      setError("Please select an available book and enter/select a borrower.");
      return;
    }
    if (dueDate < issueDate) {
      setError("Due date cannot be earlier than issue date.");
      return;
    }

    setIssuingBook(true);
    setError("");
    setMsg("");

    try {
      await api.post("/library/issues", {
        bookId: targetBookId,
        borrowerUserId,
        studentId,
        borrowerLoginId: borrowerLoginId.trim(),
        borrowerEnrollmentNo: borrowerEnrollmentNo.trim(),
        borrowerName: borrowerName.trim(),
        borrowerRole,
        issueDate,
        dueDate,
        issueRemarks: issueRemarks.trim(),
      });
      setMsg("Book issued and synced in real time.");
      setIssueModalBook(null);
      resetIssueForm();
      notifyLocalTabs("LibraryBook");
      notifyLocalTabs("LibraryIssue");
      refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not issue book."));
    } finally {
      setIssuingBook(false);
    }
  }

  function openReturnModal(issueRow) {
    setReturnTarget(issueRow);
    setReturnDate(getTodayStr());
    setFineAmount("0");
    setReturnRemarks("");
    setError("");
    setMsg("");
  }

  async function handleConfirmReturn(e) {
    e.preventDefault();
    if (!returnTarget) return;
    setReturningBook(true);
    setError("");
    setMsg("");
    try {
      await api.patch(`/library/issues/${returnTarget.id}/return`, {
        returnDate,
        fineAmount: Number(fineAmount || 0),
        returnRemarks: returnRemarks.trim(),
      });
      setMsg(`"${returnTarget.bookTitle}" marked as returned.`);
      setReturnTarget(null);
      notifyLocalTabs("LibraryBook");
      notifyLocalTabs("LibraryIssue");
      refreshAll();
    } catch (err) {
      setError(getErrorMessage(err, "Could not mark book returned."));
    } finally {
      setReturningBook(false);
    }
  }

  async function handleDeleteIssue(row) {
    if (!(await confirmDialog({ title: "Confirm Delete", message: `Delete returned history record for "${row.bookTitle}"?`, confirmText: "Delete", danger: true }))) return;
    setError("");
    setMsg("");
    try {
      await api.delete(`/library/issues/${row.id}`);
      setMsg("History record deleted.");
      notifyLocalTabs("LibraryIssue");
      loadIssues();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete record."));
    }
  }

  function exportBooksExcel() {
    if (searchResults.length === 0) return;
    const rows = searchResults.map((b) => ({
      "Accession No": b.accessionNo,
      Title: b.title,
      Author: b.author,
      "Book Type": b.bookType,
      Subject: b.subject,
      Publisher: b.publisher || "",
      ISBN: b.isbn || "",
      Branch: b.branch || "All",
      Semester: b.semester || "All",
      "Rack Location": b.rackLocation || "",
      Available: b.availableCopies,
      "Total Copies": b.totalCopies,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Library Books");
    XLSX.writeFile(wb, "ASM_Library_OPAC.xlsx");
  }

  function exportHistoryExcel() {
    if (filteredIssues.length === 0) return;
    const rows = filteredIssues.map((r) => ({
      "Accession No": r.accessionNo,
      "Book Title": r.bookTitle,
      "Book Type": r.bookType,
      Subject: r.subject,
      Borrower: r.borrowerName,
      "Enrollment / ID": r.borrowerEnrollmentNo || r.borrowerLoginId || "",
      Role: r.borrowerRole,
      "Issue Date": r.issueDate,
      "Due Date": r.dueDate,
      "Return Date": r.returnDate || "",
      Status: r.displayStatus,
      "Overdue Days": r.daysOverdue || 0,
      "Fine (INR)": r.fineAmount || 0,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Issued History");
    XLSX.writeFile(wb, "ASM_Library_Issue_History.xlsx");
  }

  const tabs = [
    { id: "history", label: "Issued Book History" },
    { id: "search", label: "Search Books / OPAC" },
    ...(isAdmin ? [{ id: "manage", label: "Manage Books & Issue" }] : []),
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
          Library
        </h1>
      </div>

      {/* Horizontal Tab Bar (Matches Screenshot Layout) */}
      <div className="flex flex-wrap border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError("");
                setMsg("");
              }}
              className="px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor: isActive ? "rgba(59, 130, 246, 0.09)" : "transparent",
                color: isActive ? "var(--brand-primary, #2563eb)" : "var(--text-secondary)",
                borderBottom: isActive ? "2px solid var(--brand-primary, #2563eb)" : "2px solid transparent",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info" role="status">
          <span>i</span>
          <div>{msg}</div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span>!</span>
          <div>{error}</div>
        </div>
      )}

      {/* TAB 1: ISSUED BOOK HISTORY */}
      {activeTab === "history" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="erp-card p-4">
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>Total Records</div>
              <div className="text-2xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
                {historyStats.total}
              </div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>Currently Issued</div>
              <div className="text-2xl font-bold mt-1" style={{ color: "var(--brand-primary)" }}>
                {historyStats.active}
              </div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>Overdue</div>
              <div className="text-2xl font-bold mt-1" style={{ color: "var(--danger-text)" }}>
                {historyStats.overdue}
              </div>
            </div>
            <div className="erp-card p-4">
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>Returned</div>
              <div className="text-2xl font-bold mt-1" style={{ color: "var(--success-text)" }}>
                {historyStats.returned}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 flex-1">
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search book, accession no, borrower, enrollment..."
                className="glass-input flex-1 min-w-[220px]"
              />
              <select
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
                className="glass-input w-auto"
              >
                <option value="ALL">All Statuses</option>
                <option value="issued">Currently Issued</option>
                <option value="overdue">Overdue</option>
                <option value="returned">Returned</option>
              </select>
            </div>
            <button
              type="button"
              onClick={exportHistoryExcel}
              disabled={filteredIssues.length === 0}
              className="erp-btn erp-btn-secondary disabled:opacity-50"
            >
              Export Excel
            </button>
          </div>

          <div className="erp-card">
            <div className="erp-table-container">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Book</th>
                    {isAdmin && <th>Borrower</th>}
                    <th>Issue Date</th>
                    <th>Due Date</th>
                    <th>Return Date</th>
                    <th>Status</th>
                    <th>Fine (INR)</th>
                    {isAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loadingIssues ? (
                    <tr>
                      <td colSpan={isAdmin ? 8 : 6} className="erp-table-empty">
                        Loading issued book history...
                      </td>
                    </tr>
                  ) : filteredIssues.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 8 : 6} className="erp-table-empty">
                        No issued book history found.
                      </td>
                    </tr>
                  ) : (
                    filteredIssues.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                            {row.bookTitle}
                          </div>
                          <div className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                            {row.accessionNo} - {row.bookType} - {row.subject}
                          </div>
                        </td>
                        {isAdmin && (
                          <td>
                            <div className="font-medium text-sm" style={{ color: "var(--text-primary)" }}>
                              {row.borrowerName}
                            </div>
                            <div className="text-xs capitalize" style={{ color: "var(--text-muted)" }}>
                              {row.borrowerRole}
                              {row.borrowerEnrollmentNo || row.borrowerLoginId
                                ? ` | ${row.borrowerEnrollmentNo || row.borrowerLoginId}`
                                : ""}
                            </div>
                          </td>
                        )}
                        <td className="font-mono text-xs whitespace-nowrap">{row.issueDate}</td>
                        <td className="font-mono text-xs whitespace-nowrap">{row.dueDate}</td>
                        <td className="font-mono text-xs whitespace-nowrap">{row.returnDate || "-"}</td>
                        <td>
                          <span
                            className={`erp-badge ${
                              row.status === "returned"
                                ? "erp-badge-success"
                                : row.isOverdue
                                ? "erp-badge-danger"
                                : "erp-badge-warning"
                            }`}
                          >
                            {row.status === "returned"
                              ? "Returned"
                              : row.isOverdue
                              ? `Overdue (${row.daysOverdue}d)`
                              : "Issued"}
                          </span>
                        </td>
                        <td className="font-mono text-xs">
                          {Number(row.fineAmount || 0) > 0
                            ? `Rs. ${Number(row.fineAmount).toFixed(2)}`
                            : "-"}
                        </td>
                        {isAdmin && (
                          <td className="space-x-2 whitespace-nowrap">
                            {row.status === "issued" ? (
                              <button
                                type="button"
                                onClick={() => openReturnModal(row)}
                                className="erp-btn erp-btn-primary erp-btn-sm"
                              >
                                Mark Returned
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDeleteIssue(row)}
                                className="text-xs hover:underline font-medium"
                                style={{ color: "var(--danger-text)" }}
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEARCH BOOKS / OPAC (Matches Screenshot) */}
      {activeTab === "search" && (
        <div className="space-y-5">
          <form onSubmit={handleSearchSubmit} className="erp-card p-6 space-y-5 relative z-50 overflow-visible" style={{ position: "relative", zIndex: 50, overflow: "visible" }}>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              Search Books / OPAC
            </h2>

            <div className="space-y-4">
              <div>
                <YearBranchSemesterPicker
                  year={searchYear}
                  branch={searchBranch}
                  semester={searchSemester ? Number(searchSemester) : ""}
                  includeAllOption={true}
                  onChange={({ year: y, branch: b, semester: s }) => {
                    setSearchYear(y);
                    setSearchBranch(b);
                    setSearchSemester(s ? String(s) : "");
                  }}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                <SearchableSelect
                  label="Subject"
                  required
                  value={searchSubject}
                  onChange={setSearchSubject}
                  options={filterLibrarySubjects(subjects)}
                  placeholder="Select Subject"
                />

                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-primary)" }}>
                    Keywords
                  </label>
                  <input
                    type="text"
                    value={searchKeywords}
                    onChange={(e) => setSearchKeywords(e.target.value)}
                    placeholder="Enter Keywords"
                    className="w-full h-10 px-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    style={{
                      borderColor: "var(--glass-surface-border)",
                      backgroundColor: "var(--card-bg, var(--glass-surface-bg, #1e293b))",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={handleResetSearch}
                className="h-10 px-8 rounded-lg border text-sm font-medium transition-colors hover:bg-slate-500/10"
                style={{
                  borderColor: "var(--glass-surface-border)",
                  color: "var(--text-primary)",
                  backgroundColor: "var(--card-bg, var(--glass-surface-bg, #1e293b))",
                }}
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={searching}
                className="h-10 px-8 rounded-lg text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                style={{ backgroundColor: "var(--brand-primary, #2563eb)" }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                {searching ? "Searching..." : "Search"}
              </button>
            </div>
          </form>

          {/* OPAC Search Results */}
          <div className="erp-card relative z-0" style={{ position: "relative", zIndex: 1 }}>
            <div
              className="p-4 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: "var(--glass-surface-border)" }}
            >
              <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
                Search Results ({searchResults.length})
              </h3>
              <button
                type="button"
                onClick={exportBooksExcel}
                disabled={searchResults.length === 0}
                className="erp-btn erp-btn-secondary erp-btn-sm disabled:opacity-50"
              >
                Export Excel
              </button>
            </div>

            <div className="erp-table-container">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Accession No</th>
                    <th>Title &amp; Author</th>
                    <th>Book Type / Subject</th>
                    <th>Branch / Rack</th>
                    <th>Availability</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {searching ? (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="erp-table-empty">
                        Searching catalog...
                      </td>
                    </tr>
                  ) : searchResults.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="erp-table-empty">
                        {isAdmin
                          ? "No matching books found. Add books from the 'Manage Books & Issue' tab."
                          : "No matching books found for your search."}
                      </td>
                    </tr>
                  ) : (
                    searchResults.map((b) => (
                      <tr key={b.id}>
                        <td className="font-mono text-xs whitespace-nowrap">{b.accessionNo}</td>
                        <td>
                          <div className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>
                            {b.title}
                          </div>
                          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                            {b.author}
                            {b.publisher ? ` - ${b.publisher}` : ""}
                            {b.edition ? ` (${b.edition})` : ""}
                          </div>
                          {b.isbn && (
                            <div className="text-[11px] font-mono" style={{ color: "var(--text-muted)" }}>
                              ISBN: {b.isbn}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="erp-badge erp-badge-primary">{b.bookType}</span>
                          <div className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                            {b.subject}
                          </div>
                        </td>
                        <td className="text-xs">
                          <div>{b.semester && Number(b.semester) <= 2 ? `1st Year (Sem ${b.semester})` : `${b.branch || "All Branches"}${b.semester ? ` (Sem ${b.semester})` : ""}`}</div>
                          <div style={{ color: "var(--text-muted)" }}>
                            {b.rackLocation ? `Rack: ${b.rackLocation}` : "Rack: -"}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`erp-badge ${
                              Number(b.availableCopies) > 0 ? "erp-badge-success" : "erp-badge-danger"
                            }`}
                          >
                            {b.availableCopies} / {b.totalCopies} Available
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={Number(b.availableCopies) <= 0}
                              onClick={() => openQuickIssueModal(b)}
                              className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-40"
                            >
                              Issue
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditBook(b)}
                              className="text-xs hover:underline font-medium"
                              style={{ color: "var(--brand-primary)" }}
                            >
                              Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MANAGE BOOKS & ISSUE (Admin Only) */}
      {isAdmin && activeTab === "manage" && (
        <div className="space-y-6">
          {/* Issue Book Form */}
          <form onSubmit={handleIssueBookSubmit} className="erp-card p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
              + Issue Book to Student / Faculty
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="erp-label">Select Available Book *</label>
                <select
                  value={issueBookId}
                  onChange={(e) => setIssueBookId(e.target.value)}
                  className="glass-input"
                  required
                >
                  <option value="">-- Choose Book --</option>
                  {availableBooksForIssue.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.accessionNo}) - {b.availableCopies} left
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="erp-label">Quick Pick Borrower (Student / Staff)</label>
                <select
                  value={selectedBorrowerKey}
                  onChange={(e) => handlePickBorrower(e.target.value)}
                  className="glass-input"
                >
                  <option value="">-- Pick Enrolled User (or type below) --</option>
                  {borrowers.map((br) => (
                    <option key={br.key} value={br.key}>
                      {br.borrowerName} ({br.meta})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="erp-label">Borrower Name *</label>
                <input
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="Full name"
                  className="glass-input"
                  required
                />
              </div>
              <div>
                <label className="erp-label">Enrollment No. / Login ID</label>
                <input
                  value={borrowerEnrollmentNo || borrowerLoginId}
                  onChange={(e) => {
                    setBorrowerEnrollmentNo(e.target.value);
                    setBorrowerLoginId(e.target.value);
                  }}
                  placeholder="e.g., E26169538900001"
                  className="glass-input font-mono"
                />
              </div>
              <div>
                <label className="erp-label">Role</label>
                <select
                  value={borrowerRole}
                  onChange={(e) => setBorrowerRole(e.target.value)}
                  className="glass-input"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="erp-label">Remarks (Optional)</label>
                <input
                  value={issueRemarks}
                  onChange={(e) => setIssueRemarks(e.target.value)}
                  placeholder="Condition / note"
                  className="glass-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="erp-label">Issue Date *</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => {
                    setIssueDate(e.target.value);
                    if (dueDate < e.target.value) setDueDate(addDaysStr(e.target.value, 14));
                  }}
                  className="glass-input"
                  required
                />
              </div>
              <div>
                <label className="erp-label">Due Date *</label>
                <input
                  type="date"
                  value={dueDate}
                  min={issueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="glass-input"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={issuingBook || availableBooksForIssue.length === 0}
                className="erp-btn erp-btn-primary w-full disabled:opacity-50"
              >
                {issuingBook ? "Issuing..." : "Issue Book"}
              </button>
            </div>
          </form>

          {/* Add / Edit Book Form */}
          <form ref={manageFormRef} onSubmit={handleSaveBook} className="erp-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--brand-primary)" }}>
                {editingBookId ? "Edit Catalog Book" : "+ Add New Book to Catalog"}
              </h2>
              {editingBookId && (
                <button type="button" onClick={resetBookForm} className="erp-btn erp-btn-secondary erp-btn-sm">
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="erp-label">Accession No. (Auto if blank)</label>
                <input
                  value={accessionNo}
                  onChange={(e) => setAccessionNo(e.target.value)}
                  placeholder="e.g., ASM-LIB-101"
                  className="glass-input font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="erp-label">Book Title *</label>
                <input
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="e.g., Database System Concepts"
                  className="glass-input"
                  required
                />
              </div>
              <div>
                <label className="erp-label">Author *</label>
                <input
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g., Silberschatz, Korth"
                  className="glass-input"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="erp-label">Book Type *</label>
                <select
                  value={formBookType}
                  onChange={(e) => setFormBookType(e.target.value)}
                  className="glass-input"
                  required
                >
                  {bookTypes.map((bt) => (
                    <option key={bt} value={bt}>{bt}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="erp-label">Subject *</label>
                <input
                  list="asm-library-subjects"
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  placeholder="Choose or type subject name"
                  className="glass-input"
                  required
                />
                <datalist id="asm-library-subjects">
                  {subjects.map((sub) => (
                    <option key={sub} value={sub} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="erp-label">Total Copies *</label>
                <input
                  type="number"
                  min={1}
                  value={totalCopies}
                  onChange={(e) => setTotalCopies(e.target.value)}
                  className="glass-input"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <YearBranchSemesterPicker
                  year={year}
                  branch={branch === "ALL" ? "" : branch}
                  semester={semester === "ALL" ? "" : Number(semester)}
                  onChange={({ year: y, branch: b, semester: s }) => {
                    setYear(y);
                    setBranch(b || "ALL");
                    setSemester(s ? String(s) : "ALL");
                  }}
                />
              </div>
              <div>
                <label className="erp-label">Rack / Shelf Location</label>
                <input
                  value={rackLocation}
                  onChange={(e) => setRackLocation(e.target.value)}
                  placeholder="e.g., Rack A-2"
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Publisher</label>
                <input
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="e.g., McGraw Hill"
                  className="glass-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="erp-label">ISBN</label>
                <input
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="Optional ISBN"
                  className="glass-input font-mono"
                />
              </div>
              <div>
                <label className="erp-label">Edition</label>
                <input
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                  placeholder="e.g., 7th Ed."
                  className="glass-input"
                />
              </div>
              <div>
                <label className="erp-label">Keywords / Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Extra search keywords..."
                  className="glass-input"
                />
              </div>
              <button type="submit" disabled={savingBook} className="erp-btn erp-btn-primary w-full">
                {savingBook ? "Saving..." : editingBookId ? "Update Book" : "Add Book"}
              </button>
            </div>
          </form>

          {/* Full Catalog Inventory Table */}
          <div className="erp-card">
            <div className="p-4 border-b" style={{ borderColor: "var(--glass-surface-border)" }}>
              <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
                Catalog Inventory ({catalogBooks.length})
              </h2>
            </div>
            <div className="erp-table-container">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Accession No</th>
                    <th>Title &amp; Author</th>
                    <th>Type / Subject</th>
                    <th>Copies</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingCatalog ? (
                    <tr>
                      <td colSpan={5} className="erp-table-empty">Loading catalog...</td>
                    </tr>
                  ) : catalogBooks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="erp-table-empty">No books added yet.</td>
                    </tr>
                  ) : (
                    catalogBooks.map((b) => (
                      <tr key={b.id}>
                        <td className="font-mono text-xs">{b.accessionNo}</td>
                        <td>
                          <div className="font-medium text-sm">{b.title}</div>
                          <div className="text-xs" style={{ color: "var(--text-muted)" }}>{b.author}</div>
                        </td>
                        <td>
                          <span className="erp-badge erp-badge-primary">{b.bookType}</span>
                          <div className="text-xs mt-0.5">{b.subject}</div>
                        </td>
                        <td>
                          <span className={`erp-badge ${Number(b.availableCopies) > 0 ? "erp-badge-success" : "erp-badge-danger"}`}>
                            {b.availableCopies} / {b.totalCopies}
                          </span>
                        </td>
                        <td className="space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={Number(b.availableCopies) <= 0}
                            onClick={() => openQuickIssueModal(b)}
                            className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-40"
                          >
                            Issue
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditBook(b)}
                            className="text-xs hover:underline font-medium"
                            style={{ color: "var(--brand-primary)" }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBook(b)}
                            className="text-xs hover:underline font-medium"
                            style={{ color: "var(--danger-text)" }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Quick Issue Book Modal (Admin) */}
      {issueModalBook && (
        <div className="erp-modal-backdrop" onClick={() => setIssueModalBook(null)} role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: "560px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <div className="erp-modal-header">
              <div>
                <h3 className="erp-modal-title">Issue Book</h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  {issueModalBook.title} ({issueModalBook.accessionNo}) - {issueModalBook.availableCopies} available
                </p>
              </div>
              <button type="button" onClick={() => setIssueModalBook(null)} className="erp-modal-close">
                x
              </button>
            </div>
            <form onSubmit={handleIssueBookSubmit}>
              <div className="erp-modal-body space-y-3">
                <div>
                  <label className="erp-label">Pick Enrolled Student / Staff</label>
                  <select
                    value={selectedBorrowerKey}
                    onChange={(e) => handlePickBorrower(e.target.value)}
                    className="glass-input"
                  >
                    <option value="">-- Choose User (or enter manually) --</option>
                    {borrowers.map((br) => (
                      <option key={br.key} value={br.key}>
                        {br.borrowerName} ({br.meta})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="erp-label">Borrower Name *</label>
                    <input
                      value={borrowerName}
                      onChange={(e) => setBorrowerName(e.target.value)}
                      className="glass-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="erp-label">Enrollment No. / Login ID</label>
                    <input
                      value={borrowerEnrollmentNo || borrowerLoginId}
                      onChange={(e) => {
                        setBorrowerEnrollmentNo(e.target.value);
                        setBorrowerLoginId(e.target.value);
                      }}
                      className="glass-input font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="erp-label">Issue Date *</label>
                    <input
                      type="date"
                      value={issueDate}
                      onChange={(e) => {
                        setIssueDate(e.target.value);
                        if (dueDate < e.target.value) setDueDate(addDaysStr(e.target.value, 14));
                      }}
                      className="glass-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="erp-label">Due Date *</label>
                    <input
                      type="date"
                      value={dueDate}
                      min={issueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="glass-input"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="erp-label">Remarks (Optional)</label>
                  <input
                    value={issueRemarks}
                    onChange={(e) => setIssueRemarks(e.target.value)}
                    placeholder="Book condition or note"
                    className="glass-input"
                  />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" onClick={() => setIssueModalBook(null)} className="erp-btn erp-btn-secondary erp-btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={issuingBook} className="erp-btn erp-btn-primary erp-btn-sm">
                  {issuingBook ? "Issuing..." : "Confirm Issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Book Modal (Admin) */}
      {returnTarget && (
        <div className="erp-modal-backdrop" onClick={() => setReturnTarget(null)} role="dialog" aria-modal="true">
          <div className="erp-modal" style={{ maxWidth: "460px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <div className="erp-modal-header">
              <div>
                <h3 className="erp-modal-title">Mark Book Returned</h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  {returnTarget.bookTitle} - {returnTarget.borrowerName}
                </p>
              </div>
              <button type="button" onClick={() => setReturnTarget(null)} className="erp-modal-close">
                x
              </button>
            </div>
            <form onSubmit={handleConfirmReturn}>
              <div className="erp-modal-body space-y-3">
                <div>
                  <label className="erp-label">Return Date *</label>
                  <input
                    type="date"
                    value={returnDate}
                    min={returnTarget.issueDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="glass-input"
                    required
                  />
                </div>
                <div>
                  <label className="erp-label">Late / Damage Fine (INR)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={fineAmount}
                    onChange={(e) => setFineAmount(e.target.value)}
                    className="glass-input font-mono"
                  />
                </div>
                <div>
                  <label className="erp-label">Return Remarks (Optional)</label>
                  <input
                    value={returnRemarks}
                    onChange={(e) => setReturnRemarks(e.target.value)}
                    placeholder="Returned in good condition"
                    className="glass-input"
                  />
                </div>
              </div>
              <div className="erp-modal-footer">
                <button type="button" onClick={() => setReturnTarget(null)} className="erp-btn erp-btn-secondary erp-btn-sm">
                  Cancel
                </button>
                <button type="submit" disabled={returningBook} className="erp-btn erp-btn-primary erp-btn-sm">
                  {returningBook ? "Saving..." : "Confirm Return"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}