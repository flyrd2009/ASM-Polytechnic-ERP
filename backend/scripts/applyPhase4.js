const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "_backups", "phase4-" + stamp);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readUtf8(p) {
  return fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
}

function backupFile(fp) {
  if (!fs.existsSync(fp)) return;
  ensureDir(backupDir);
  const rel = path.relative(root, fp).replace(/[\\/]/g, "__");
  fs.copyFileSync(fp, path.join(backupDir, rel));
}

function writeFile(fp, content, label) {
  ensureDir(path.dirname(fp));
  if (fs.existsSync(fp)) backupFile(fp);
  fs.writeFileSync(fp, content, "utf8");
  console.log("[OK] " + label);
}

// 1. Create frontend/src/components/admin/ImportStudentsModal.jsx
const impStudentsPath = path.join(frontend, "src", "components", "admin", "ImportStudentsModal.jsx");
const impStudentsCode = [
  'import { useState, useRef } from "react";',
  'import * as XLSX from "xlsx";',
  'import api from "../../api/client";',
  'import { getErrorMessage } from "../../utils/apiError";',
  'import { notifyLocalTabs } from "../../hooks/useRealtimeSync";',
  '',
  'const IGNORED_SHEETS = new Set(["summary", "instructions", "instruction", "readme", "guide", "notes"]);',
  '',
  'function normKey(key) {',
  '  return String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");',
  '}',
  '',
  'function excelDateToIso(val) {',
  '  if (!val && val !== 0) return "";',
  '  if (typeof val === "number" && Number.isFinite(val)) {',
  '    const parsed = XLSX.SSF?.parse_date_code?.(val);',
  '    if (parsed?.y && parsed?.m && parsed?.d) {',
  '      return parsed.y + "-" + String(parsed.m).padStart(2, "0") + "-" + String(parsed.d).padStart(2, "0");',
  '    }',
  '  }',
  '  return String(val).trim();',
  '}',
  '',
  'function pickValue(rowMap, keys) {',
  '  for (const k of keys) {',
  '    if (rowMap[k] !== undefined && rowMap[k] !== null && String(rowMap[k]).trim() !== "") {',
  '      return rowMap[k];',
  '    }',
  '  }',
  '  return "";',
  '}',
  '',
  'function parseStudentWorkbook(wb) {',
  '  const sheets = wb.SheetNames || [];',
  '  const dataSheets = sheets.filter((name) => !IGNORED_SHEETS.has(String(name).trim().toLowerCase()));',
  '  const studentSheet = dataSheets.find((name) => String(name).trim().toLowerCase() === "students");',
  '  const targets = studentSheet ? [studentSheet] : (dataSheets.length > 0 ? dataSheets : sheets.slice(0, 1));',
  '',
  '  const parsed = [];',
  '  for (const sheetName of targets) {',
  '    const ws = wb.Sheets[sheetName];',
  '    if (!ws) continue;',
  '    const rawObjects = XLSX.utils.sheet_to_json(ws, { defval: "" });',
  '',
  '    for (let i = 0; i < rawObjects.length; i += 1) {',
  '      const rowMap = {};',
  '      for (const [k, v] of Object.entries(rawObjects[i])) {',
  '        rowMap[normKey(k)] = v;',
  '      }',
  '',
  '      const enrollmentNo = String(pickValue(rowMap, ["enrollmentno", "enrollmentnumber", "enrollment", "enrno", "bteupenrollment"])).trim();',
  '      const studentCode = String(pickValue(rowMap, ["studentid", "studentcode", "loginid", "userid", "rollno"])).trim();',
  '      const fullName = String(pickValue(rowMap, ["fullname", "studentname", "name"])).trim();',
  '',
  '      // Skip blank template rows or header repeats',
  '      if (!enrollmentNo && !studentCode && !fullName) continue;',
  '',
  '      const branchRaw = String(pickValue(rowMap, ["branch", "department", "trade", "coursebranch"])).trim();',
  '      const branch = branchRaw || (targets.length > 1 ? sheetName : "");',
  '      const semRaw = String(pickValue(rowMap, ["semester", "sem", "currentsemester", "yearsem"])).trim();',
  '      const semMatch = semRaw.match(/[1-6]/);',
  '      const semester = semMatch ? Number(semMatch[0]) : 1;',
  '',
  '      const address = String(pickValue(rowMap, ["permanentaddress", "address", "homeaddress"])).trim();',
  '      const fatherName = String(pickValue(rowMap, ["fathername", "fathersname", "guardianname"])).trim();',
  '',
  '      parsed.push({',
  '        rowNo: i + 2,',
  '        sheetName,',
  '        enrollmentNo,',
  '        studentCode: studentCode || enrollmentNo,',
  '        fullName,',
  '        branch,',
  '        semester,',
  '        email: String(pickValue(rowMap, ["email", "emailid", "studentemail"])).trim().toLowerCase(),',
  '        phone: String(pickValue(rowMap, ["phone", "mobile", "mobileno", "studentphone", "contact", "contactno"])).replace(/\\D/g, ""),',
  '        fatherName,',
  '        guardianName: fatherName,',
  '        parentPhone: String(pickValue(rowMap, ["parentphone", "guardianphone", "fathermobile", "parentmobile", "fathersphone"])).replace(/\\D/g, ""),',
  '        category: String(pickValue(rowMap, ["category", "caste", "reservation"])).trim(),',
  '        permanentAddress: address,',
  '        permanentPin: String(pickValue(rowMap, ["permanentpin", "pincode", "pin"])).replace(/\\D/g, ""),',
  '        communicationAddress: String(pickValue(rowMap, ["communicationaddress", "currentaddress", "correspondenceaddress"])).trim() || address,',
  '        communicationPin: String(pickValue(rowMap, ["communicationpin", "currentpin"])).replace(/\\D/g, ""),',
  '        residenceType: String(pickValue(rowMap, ["residencetype", "hostelerdayscholar", "residence"])).trim(),',
  '        batch: String(pickValue(rowMap, ["batch", "session", "academicsession"])).trim() || "2026-2029",',
  '        yearSem: String(pickValue(rowMap, ["yearsem", "year"])).trim() || ("Sem " + semester),',
  '        registrationDate: excelDateToIso(pickValue(rowMap, ["registrationdate", "admissiondate", "dateofadmission"])),',
  '        parentLoginId: String(pickValue(rowMap, ["parentloginid", "parentid"])).trim(),',
  '      });',
  '    }',
  '  }',
  '  return { parsed, sheetsUsed: targets };',
  '}',
  '',
  'export default function ImportStudentsModal({ isOpen = true, onClose, onImported }) {',
  '  const fileRef = useRef(null);',
  '  const [rawRows, setRawRows] = useState([]);',
  '  const [previewRows, setPreviewRows] = useState([]);',
  '  const [sheetsUsed, setSheetsUsed] = useState([]);',
  '  const [fileName, setFileName] = useState("");',
  '  const [validating, setValidating] = useState(false);',
  '  const [importing, setImporting] = useState(false);',
  '  const [report, setReport] = useState(null);',
  '  const [error, setError] = useState("");',
  '',
  '  if (!isOpen) return null;',
  '',
  '  function handleDownloadTemplate() {',
  '    const sample = [',
  '      {',
  '        "Enrollment No": "E26169538900001",',
  '        "Student ID": "STU26-1695CS-001",',
  '        "Full Name": "Rahul Sharma",',
  '        Branch: "Computer Science & Engineering (BTE Code-1695)",',
  '        Semester: 3,',
  '        Batch: "2025-2028",',
  '        Email: "rahul.sharma@asmp.ac.in",',
  '        Phone: "9876543210",',
  '        Category: "GEN",',
  '        "Father Name": "Rakesh Sharma",',
  '        "Parent Phone": "9876543211",',
  '        Address: "Mathura, UP",',
  '        "Permanent Pin": "281001",',
  '        "Residence Type": "Day Scholar",',
  '      },',
  '    ];',
  '    const ws = XLSX.utils.json_to_sheet(sample);',
  '    const wb = XLSX.utils.book_new();',
  '    XLSX.utils.book_append_sheet(wb, ws, "Students");',
  '    XLSX.writeFile(wb, "ASM_Student_Import_Template.xlsx");',
  '  }',
  '',
  '  async function handleFileChange(e) {',
  '    setError("");',
  '    setReport(null);',
  '    setPreviewRows([]);',
  '    setRawRows([]);',
  '    setSheetsUsed([]);',
  '    const file = e.target.files?.[0];',
  '    if (!file) {',
  '      setFileName("");',
  '      return;',
  '    }',
  '',
  '    try {',
  '      const buffer = await file.arrayBuffer();',
  '      const wb = XLSX.read(buffer, { type: "array" });',
  '      const { parsed, sheetsUsed: used } = parseStudentWorkbook(wb);',
  '      if (parsed.length === 0) {',
  '        setError("No student rows found in the selected workbook.");',
  '        return;',
  '      }',
  '      if (parsed.length > 500) {',
  '        setError("Found " + parsed.length + " rows. Maximum 500 rows are allowed per batch upload.");',
  '        return;',
  '      }',
  '      setFileName(file.name);',
  '      setSheetsUsed(used);',
  '      setRawRows(parsed);',
  '      setValidating(true);',
  '      const { data } = await api.post("/admin/import/students", { rows: parsed, dryRun: true });',
  '      setPreviewRows(Array.isArray(data?.rows) ? data.rows : []);',
  '    } catch (err) {',
  '      setError(getErrorMessage(err, "Could not validate this Excel/CSV file."));',
  '    } finally {',
  '      setValidating(false);',
  '    }',
  '  }',
  '',
  '  async function handleRunImport() {',
  '    if (rawRows.length === 0) return;',
  '    setImporting(true);',
  '    setError("");',
  '    try {',
  '      const { data } = await api.post("/admin/import/students", { rows: rawRows, dryRun: false });',
  '      setReport({',
  '        createdCount: data?.createdCount || 0,',
  '        failedCount: data?.failedCount || 0,',
  '        outcomes: Array.isArray(data?.outcomes) ? data.outcomes : [],',
  '      });',
  '      try {',
  '        notifyLocalTabs("Student");',
  '        notifyLocalTabs("User");',
  '      } catch {}',
  '      onImported?.(data?.message || "Student batch import complete.");',
  '    } catch (err) {',
  '      setError(getErrorMessage(err, "Student batch import failed."));',
  '    } finally {',
  '      setImporting(false);',
  '    }',
  '  }',
  '',
  '  function handleDownloadReport() {',
  '    if (!report?.outcomes?.length) return;',
  '    const ws = XLSX.utils.json_to_sheet(report.outcomes);',
  '    const wb = XLSX.utils.book_new();',
  '    XLSX.utils.book_append_sheet(wb, ws, "Import Report");',
  '    XLSX.writeFile(wb, "ASM_Student_Import_Credentials.xlsx");',
  '  }',
  '',
  '  const validCount = previewRows.filter((r) => r.valid).length;',
  '  const invalidCount = previewRows.length - validCount;',
  '',
  '  return (',
  '    <div className="erp-modal-backdrop" onClick={() => !importing && onClose?.()} role="dialog" aria-modal="true">',
  '      <div className="erp-modal" style={{ maxWidth: "880px", width: "100%" }} onClick={(e) => e.stopPropagation()}>',
  '        <div className="erp-modal-header">',
  '          <div>',
  '            <h3 className="erp-modal-title">Import Students (Batch Atomic Excel Upload)</h3>',
  '            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>',
  '              Supports single Students sheet or multi-sheet branch-wise workbooks (max 500 rows/batch)',
  '            </p>',
  '          </div>',
  '          <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-modal-close">x</button>',
  '        </div>',
  '',
  '        <div className="erp-modal-body space-y-4">',
  '          {error && (',
  '            <div className="erp-alert erp-alert-danger" role="alert">',
  '              <span>!</span>',
  '              <div>{error}</div>',
  '            </div>',
  '          )}',
  '',
  '          <div className="flex flex-wrap items-center justify-between gap-3">',
  '            <input',
  '              ref={fileRef}',
  '              type="file"',
  '              accept=".xlsx,.xls,.csv"',
  '              onChange={handleFileChange}',
  '              disabled={importing || validating}',
  '              className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"',
  '            />',
  '            <button type="button" onClick={handleDownloadTemplate} className="erp-btn erp-btn-secondary erp-btn-sm">',
  '              Download Sample Template',
  '            </button>',
  '          </div>',
  '',
  '          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>',
  '            Security note: Excel file ka Password column ignore kiya jata hai — har naye student ke liye fresh temporary password auto-generate hota hai aur first login par reset required hota hai.',
  '          </div>',
  '',
  '          {validating && <div className="text-xs" style={{ color: "var(--text-muted)" }}>Validating rows against SQLite database...</div>}',
  '',
  '          {previewRows.length > 0 && !report && (',
  '            <div className="space-y-2">',
  '              <div className="flex flex-wrap items-center gap-2 text-xs">',
  '                <span className="font-medium">{fileName}</span>',
  '                {sheetsUsed.length > 0 && (',
  '                  <span style={{ color: "var(--text-muted)" }}>Sheets: {sheetsUsed.join(", ")}</span>',
  '                )}',
  '                <span className="erp-badge erp-badge-success">{validCount} Valid</span>',
  '                {invalidCount > 0 && <span className="erp-badge erp-badge-danger">{invalidCount} Will Skip</span>}',
  '              </div>',
  '              <div className="erp-table-container max-h-64 overflow-y-auto">',
  '                <table className="erp-table">',
  '                  <thead>',
  '                    <tr>',
  '                      <th>Row</th>',
  '                      <th>Enrollment No</th>',
  '                      <th>Name</th>',
  '                      <th>Branch</th>',
  '                      <th>Sem</th>',
  '                      <th>Server Check</th>',
  '                    </tr>',
  '                  </thead>',
  '                  <tbody>',
  '                    {previewRows.slice(0, 100).map((r, idx) => (',
  '                      <tr key={idx + "-" + (r.enrollmentNo || r.rowNo)}>',
  '                        <td className="font-mono text-xs">{r.rowNo}</td>',
  '                        <td className="font-mono text-xs">{r.enrollmentNo || "-"}</td>',
  '                        <td className="text-xs font-medium">{r.fullName || "-"}</td>',
  '                        <td className="text-xs">{r.branch || "-"}</td>',
  '                        <td className="text-xs">{r.currentSemester || "-"}</td>',
  '                        <td>',
  '                          {r.valid ? (',
  '                            <span className="erp-badge erp-badge-success">Ready</span>',
  '                          ) : (',
  '                            <span className="erp-badge erp-badge-danger" title={r.issues.join(", ")}>{r.issues[0]}</span>',
  '                          )}',
  '                        </td>',
  '                      </tr>',
  '                    ))}',
  '                  </tbody>',
  '                </table>',
  '              </div>',
  '              {previewRows.length > 100 && (',
  '                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>',
  '                  Showing first 100 of {previewRows.length} rows. All {validCount} valid rows will be imported.',
  '                </div>',
  '              )}',
  '            </div>',
  '          )}',
  '',
  '          {report && (',
  '            <div className="space-y-3">',
  '              <div className="erp-alert erp-alert-info">',
  '                <span>OK</span>',
  '                <div>',
  '                  Import complete: <strong>{report.createdCount}</strong> created, <strong>{report.failedCount}</strong> skipped.',
  '                </div>',
  '              </div>',
  '              <div className="erp-table-container max-h-64 overflow-y-auto">',
  '                <table className="erp-table">',
  '                  <thead>',
  '                    <tr>',
  '                      <th>Enrollment No</th>',
  '                      <th>Name</th>',
  '                      <th>Branch</th>',
  '                      <th>Status</th>',
  '                      <th>Temp Password / Note</th>',
  '                    </tr>',
  '                  </thead>',
  '                  <tbody>',
  '                    {report.outcomes.slice(0, 100).map((o, idx) => (',
  '                      <tr key={idx}>',
  '                        <td className="font-mono text-xs">{o["Enrollment No"]}</td>',
  '                        <td className="text-xs">{o["Full Name"]}</td>',
  '                        <td className="text-xs">{o.Branch}</td>',
  '                        <td>',
  '                          <span className={"erp-badge " + (o.Status === "Created" ? "erp-badge-success" : "erp-badge-danger")}>',
  '                            {o.Status}',
  '                          </span>',
  '                        </td>',
  '                        <td className="font-mono text-xs">{o.Status === "Created" ? o["Temp Password"] : o.Error}</td>',
  '                      </tr>',
  '                    ))}',
  '                  </tbody>',
  '                </table>',
  '              </div>',
  '            </div>',
  '          )}',
  '        </div>',
  '',
  '        <div className="erp-modal-footer flex-wrap justify-between">',
  '          <div>',
  '            {report && (',
  '              <button type="button" onClick={handleDownloadReport} className="erp-btn erp-btn-secondary erp-btn-sm">',
  '                Download Credentials (.xlsx)',
  '              </button>',
  '            )}',
  '          </div>',
  '          <div className="flex items-center gap-2">',
  '            <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-btn erp-btn-secondary erp-btn-sm">',
  '              Close',
  '            </button>',
  '            {!report && (',
  '              <button',
  '                type="button"',
  '                disabled={importing || validating || validCount === 0}',
  '                onClick={handleRunImport}',
  '                className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-50"',
  '              >',
  '                {importing ? "Importing..." : ("Import " + validCount + " Valid Student(s)")}',
  '              </button>',
  '            )}',
  '          </div>',
  '        </div>',
  '      </div>',
  '    </div>',
  '  );',
  '}',
  '',
].join("\n");
writeFile(impStudentsPath, impStudentsCode, "frontend/src/components/admin/ImportStudentsModal.jsx");

// 2. Wire ImportStudentsModal into AdminUsers.jsx (safe anchors with explicit skip notice)
const adminUsersPath = path.join(frontend, "src", "pages", "admin", "AdminUsers.jsx");
if (fs.existsSync(adminUsersPath)) {
  let au = readUtf8(adminUsersPath);
  const patchedParts = [];
  const skippedParts = [];

  if (!au.includes("ImportStudentsModal")) {
    const nextImp = au.replace(
      'import ImportStaffModal from "../../components/admin/ImportStaffModal";',
      'import ImportStaffModal from "../../components/admin/ImportStaffModal";\nimport ImportStudentsModal from "../../components/admin/ImportStudentsModal";'
    );
    if (nextImp !== au) { au = nextImp; patchedParts.push("import"); } else skippedParts.push("import");

    const nextSt = au.replace(
      "const [showImportStaff, setShowImportStaff] = useState(false);",
      "const [showImportStaff, setShowImportStaff] = useState(false);\n  const [showImportStudents, setShowImportStudents] = useState(false);"
    );
    if (nextSt !== au) { au = nextSt; patchedParts.push("state"); } else skippedParts.push("state");

    const stuBtnBlock = [
      '          {activeTab === "students" && (',
      '            <button',
      '              type="button"',
      '              onClick={() => setShowImportStudents(true)}',
      '              className="erp-btn erp-btn-secondary"',
      '            >',
      '              Import Students Excel',
      '            </button>',
      '          )}',
    ].join("\n");

    const nextBtn = au.replace(
      /(\{\(activeTab === "users" \|\| activeTab === "staff"\) && \([\s\S]*?<\/button>\s*<\/>\s*\)\})/,
      "$1\n" + stuBtnBlock
    );
    if (nextBtn !== au) { au = nextBtn; patchedParts.push("students header button"); } else skippedParts.push("students header button");

    const stuModalBlock = [
      '      {showImportStudents && (',
      '        <ImportStudentsModal',
      '          isOpen={showImportStudents}',
      '          onClose={() => setShowImportStudents(false)}',
      '          onImported={(message) => {',
      '            if (message) setActionMsg(message);',
      '            loadUsers();',
      '          }}',
      '        />',
      '      )}',
    ].join("\n");

    const nextModal = au.replace(
      /([ \t]*\{showImportStaff && \()/,
      stuModalBlock + "\n\n$1"
    );
    if (nextModal !== au) { au = nextModal; patchedParts.push("modal render"); } else skippedParts.push("modal render");

    if (patchedParts.length > 0 && skippedParts.length === 0) {
      writeFile(adminUsersPath, au, "AdminUsers.jsx wired ImportStudentsModal (" + patchedParts.join(", ") + ")");
    } else {
      console.log("[SKIP] AdminUsers.jsx partial match — patched=" + patchedParts.join(",") + " skipped=" + skippedParts.join(","));
      console.log("  Paste lines containing 'ImportStaffModal' or 'showImportStaff' if you want manual wiring.");
    }
  } else {
    console.log("[SKIP] AdminUsers.jsx already imports ImportStudentsModal.");
  }
}

// 3. Replace remaining native confirm() / window.confirm() calls with FeedbackProvider confirmDialog
const confirmTargets = [
  "frontend/src/pages/Homework.jsx",
  "frontend/src/pages/ManageStudent.jsx",
  "frontend/src/pages/Notices.jsx",
  "frontend/src/pages/admin/AdminUsers.jsx",
];

function isInsideAsyncFunction(lines, lineIdx) {
  for (let i = lineIdx; i >= Math.max(0, lineIdx - 25); i--) {
    const l = lines[i];
    if (/\basync\s+function\b|\basync\s*\([^)]*\)\s*=>|\basync\s+[a-zA-Z0-9_$]+\s*=>/.test(l)) {
      return true;
    }
    if (/^\s*function\s+[a-zA-Z0-9_$]+\s*\(/.test(l) && !/\basync\b/.test(l)) {
      return false;
    }
  }
  return false;
}

for (const rel of confirmTargets) {
  const fp = path.join(root, rel);
  if (!fs.existsSync(fp)) continue;
  let orig = readUtf8(fp);
  let lines = orig.split(/\r?\n/);
  let replaced = 0;
  let skippedSync = 0;

  const nextLines = lines.map((line, idx) => {
    const m = line.match(/if\s*\(\s*!(?:window\.)?confirm\((`[^`]*`|"[^"]*"|'[^']*')\)\s*\)\s*return;/);
    if (!m) return line;
    if (!isInsideAsyncFunction(lines, idx)) {
      skippedSync += 1;
      console.log("[SKIP-SYNC] " + rel + ":" + (idx + 1) + " is not confirmed inside an async function.");
      return line;
    }
    const msgExpr = m[1];
    const isDanger = /delete|remove|disable/i.test(msgExpr);
    replaced += 1;
    return line.replace(
      m[0],
      'if (!(await confirmDialog({ title: "Please Confirm", message: ' + msgExpr + ', confirmText: "Confirm", danger: ' + (isDanger ? "true" : "false") + " }))) return;"
    );
  });

  if (replaced > 0) {
    let next = nextLines.join("\n");
    if (!next.includes("useFeedback")) {
      const importRel = rel.includes("/admin/") ? "../../components/FeedbackProvider" : "../components/FeedbackProvider";
      next = next.replace(
        /(import[^\n]+;\r?\n)/,
        '$1import { useFeedback } from "' + importRel + '";\n'
      );
    }
    if (!/confirmDialog/.test(next.split("return (")[0].match(/useFeedback\s*\(\s*\)/) ? "ok" : "")) {
      // Check if destructured already
      const hasDestructure = /const\s*\{[^}]*\bconfirmDialog\b[^}]*\}\s*=\s*useFeedback\(\)/.test(next);
      if (!hasDestructure) {
        let injected = false;
        const withAuth = next.replace(
          /(const\s*\{[^}]*\}\s*=\s*useAuth\(\);)/,
          "$1\n  const { confirmDialog } = useFeedback();"
        );
        if (withAuth !== next) {
          next = withAuth;
          injected = true;
        } else {
          // Insert right inside export default function X(...) {
          const withExportFn = next.replace(
            /(export\s+default\s+function\s+\w+\s*\([^)]*\)\s*\{)/,
            "$1\n  const { confirmDialog } = useFeedback();"
          );
          if (withExportFn !== next) {
            next = withExportFn;
            injected = true;
          }
        }
        if (!injected) {
          console.log("[SKIP] " + rel + " — could not locate component hook anchor for useFeedback().");
          continue;
        }
      }
    }
    writeFile(fp, next, rel + " (replaced " + replaced + " native confirm() call(s)" + (skippedSync ? ", skipped " + skippedSync : "") + ")");
  } else {
    console.log("[SKIP] " + rel + " — no replaceable async confirm() found.");
  }
}

// 4. Make mergeStudentRegistrationMeta & mergeStaffMeta strictly DB-first (preserve legacy rows only when DB column is empty)
const dbFirstHelper = [
  "function dbFirstMerge(legacy, record) {",
  "  if (!legacy) return record;",
  "  const merged = { ...legacy };",
  "  for (const [k, v] of Object.entries(record || {})) {",
  '    if (v !== null && v !== undefined && v !== "") {',
  "      merged[k] = v;",
  "    } else if (!(k in merged)) {",
  "      merged[k] = v;",
  "    }",
  "  }",
  "  return merged;",
  "}",
].join("\n");

const staffModalPath = path.join(frontend, "src", "components", "admin", "AddStaffModal.jsx");
if (fs.existsSync(staffModalPath)) {
  const orig = readUtf8(staffModalPath);
  if (orig.includes("return { ...found, ...user };")) {
    const next = orig
      .replace(
        "export function mergeStaffMeta(user) {",
        dbFirstHelper + "\n\nexport function mergeStaffMeta(user) {"
      )
      .replace(
        "if (found) return { ...found, ...user };",
        "if (found) return dbFirstMerge(found, user);"
      );
    writeFile(staffModalPath, next, "AddStaffModal.jsx (mergeStaffMeta switched to DB-first merge)");
  }
}

const enrollFormPath = path.join(frontend, "src", "components", "EnrollStudentForm.jsx");
if (fs.existsSync(enrollFormPath)) {
  const orig = readUtf8(enrollFormPath);
  if (/return\s*\{\s*\.\.\.found\s*,\s*\.\.\.student\s*\};/.test(orig)) {
    const next = orig
      .replace(
        "export function mergeStudentRegistrationMeta(student) {",
        dbFirstHelper + "\n\nexport function mergeStudentRegistrationMeta(student) {"
      )
      .replace(
        /return\s*\{\s*\.\.\.found\s*,\s*\.\.\.student\s*\};/,
        "return dbFirstMerge(found, student);"
      );
    writeFile(enrollFormPath, next, "EnrollStudentForm.jsx (mergeStudentRegistrationMeta switched to DB-first merge)");
  }
}

// 5. Read-only audit: verify listUsers & studentController SELECT attributes don't strip new DB columns
console.log("\n=== DB Column Return Audit (read-only) ===");
const adminCtrlPath = path.join(backend, "src", "controllers", "adminController.js");
if (fs.existsSync(adminCtrlPath)) {
  const lines = readUtf8(adminCtrlPath).split(/\r?\n/);
  console.log("-- adminController.js (listUsers / attributes lines) --");
  lines.forEach((l, i) => {
    if (/async function listUsers|attributes:|designation|department/i.test(l)) {
      console.log(String(i + 1).padStart(4, " ") + ": " + l);
    }
  });
}

const stCtrlPath = path.join(backend, "src", "controllers", "studentController.js");
if (fs.existsSync(stCtrlPath)) {
  const lines = readUtf8(stCtrlPath).split(/\r?\n/);
  console.log("-- studentController.js (attributes / update / create lines) --");
  lines.forEach((l, i) => {
    if (/async function (getMyProfile|listStudents|getStudent|createProfile|updateStudent)|attributes:|fatherName|permanentAddress/i.test(l)) {
      console.log(String(i + 1).padStart(4, " ") + ": " + l);
    }
  });
}

// 6. Frontend production build verification
console.log("\n=== Running Frontend Production Build Check (vite build) ===");
try {
  execSync("npm run build", { cwd: frontend, stdio: "inherit" });
  console.log("[PASS] Frontend production build succeeded cleanly!");
} catch {
  console.log("[WARN] Frontend build failed — backups in " + backupDir + " (or revert via git checkout).");
  process.exitCode = 1;
}

console.log("\nBackups saved to: " + backupDir);