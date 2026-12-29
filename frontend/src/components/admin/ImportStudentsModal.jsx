import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { notifyLocalTabs } from "../../hooks/useRealtimeSync";

const IGNORED_SHEETS = new Set(["summary", "instructions", "instruction", "readme", "guide", "notes"]);

function normKey(key) {
  return String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function excelDateToIso(val) {
  if (!val && val !== 0) return "";
  if (typeof val === "number" && Number.isFinite(val)) {
    const parsed = XLSX.SSF?.parse_date_code?.(val);
    if (parsed?.y && parsed?.m && parsed?.d) {
      return parsed.y + "-" + String(parsed.m).padStart(2, "0") + "-" + String(parsed.d).padStart(2, "0");
    }
  }
  return String(val).trim();
}

function pickValue(rowMap, keys) {
  for (const k of keys) {
    if (rowMap[k] !== undefined && rowMap[k] !== null && String(rowMap[k]).trim() !== "") {
      return rowMap[k];
    }
  }
  return "";
}

function parseStudentWorkbook(wb) {
  const sheets = wb.SheetNames || [];
  const dataSheets = sheets.filter((name) => !IGNORED_SHEETS.has(String(name).trim().toLowerCase()));
  const studentSheet = dataSheets.find((name) => String(name).trim().toLowerCase() === "students");
  const targets = studentSheet ? [studentSheet] : (dataSheets.length > 0 ? dataSheets : sheets.slice(0, 1));

  const parsed = [];
  for (const sheetName of targets) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rawObjects = XLSX.utils.sheet_to_json(ws, { defval: "" });

    for (let i = 0; i < rawObjects.length; i += 1) {
      const rowMap = {};
      for (const [k, v] of Object.entries(rawObjects[i])) {
        rowMap[normKey(k)] = v;
      }

      const enrollmentNo = String(pickValue(rowMap, ["enrollmentno", "enrollmentnumber", "enrollment", "enrno", "bteupenrollment"])).trim();
      const studentCode = String(pickValue(rowMap, ["studentid", "studentcode", "loginid", "userid", "rollno"])).trim();
      const fullName = String(pickValue(rowMap, ["fullname", "studentname", "name"])).trim();

      // Skip blank template rows or header repeats
      if (!enrollmentNo && !studentCode && !fullName) continue;

      const branchRaw = String(pickValue(rowMap, ["branch", "department", "trade", "coursebranch"])).trim();
      const branch = branchRaw || (targets.length > 1 ? sheetName : "");
      const semRaw = String(pickValue(rowMap, ["semester", "sem", "currentsemester", "yearsem"])).trim();
      const semMatch = semRaw.match(/[1-6]/);
      const semester = semMatch ? Number(semMatch[0]) : 1;

      const address = String(pickValue(rowMap, ["permanentaddress", "address", "homeaddress"])).trim();
      const fatherName = String(pickValue(rowMap, ["fathername", "fathersname", "guardianname"])).trim();

      parsed.push({
        rowNo: i + 2,
        sheetName,
        enrollmentNo,
        studentCode: studentCode || enrollmentNo,
        fullName,
        branch,
        semester,
        email: String(pickValue(rowMap, ["email", "emailid", "studentemail"])).trim().toLowerCase(),
        phone: String(pickValue(rowMap, ["phone", "mobile", "mobileno", "studentphone", "contact", "contactno"])).replace(/\D/g, ""),
        fatherName,
        guardianName: fatherName,
        parentPhone: String(pickValue(rowMap, ["parentphone", "guardianphone", "fathermobile", "parentmobile", "fathersphone"])).replace(/\D/g, ""),
        category: String(pickValue(rowMap, ["category", "caste", "reservation"])).trim(),
        permanentAddress: address,
        permanentPin: String(pickValue(rowMap, ["permanentpin", "pincode", "pin"])).replace(/\D/g, ""),
        communicationAddress: String(pickValue(rowMap, ["communicationaddress", "currentaddress", "correspondenceaddress"])).trim() || address,
        communicationPin: String(pickValue(rowMap, ["communicationpin", "currentpin"])).replace(/\D/g, ""),
        residenceType: String(pickValue(rowMap, ["residencetype", "hostelerdayscholar", "residence"])).trim(),
        batch: String(pickValue(rowMap, ["batch", "session", "academicsession"])).trim() || "2026-2029",
        yearSem: String(pickValue(rowMap, ["yearsem", "year"])).trim() || ("Sem " + semester),
        registrationDate: excelDateToIso(pickValue(rowMap, ["registrationdate", "admissiondate", "dateofadmission"])),
        parentLoginId: String(pickValue(rowMap, ["parentloginid", "parentid"])).trim(),
      });
    }
  }
  return { parsed, sheetsUsed: targets };
}

export default function ImportStudentsModal({ open, isOpen, onClose, onImported, onSuccess, onDone }) {
  const visible = open !== undefined ? Boolean(open) : (isOpen !== undefined ? Boolean(isOpen) : false);
  const fileRef = useRef(null);
  const [rawRows, setRawRows] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [sheetsUsed, setSheetsUsed] = useState([]);
  const [fileName, setFileName] = useState("");
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  if (!visible) return null;

  function handleDownloadTemplate() {
    const sample = [
      {
        "Enrollment No": "E26169538900001",
        "Student ID": "2026ASMCS001",
        "Full Name": "Rahul Sharma",
        Branch: "",
        Semester: 3,
        Batch: "2025-2028",
        Email: "rahul.sharma@bsacet.org",
        Phone: "9876543210",
        Category: "GEN",
        "Father Name": "Rakesh Sharma",
        "Parent Phone": "9876543211",
        Address: "Mathura, UP",
        "Permanent Pin": "281001",
        "Residence Type": "Day Scholar",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "ASM_Student_Import_Template.xlsx");
  }

  async function handleFileChange(e) {
    setError("");
    setReport(null);
    setPreviewRows([]);
    setRawRows([]);
    setSheetsUsed([]);
    const file = e.target.files?.[0];
    if (!file) {
      setFileName("");
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const { parsed, sheetsUsed: used } = parseStudentWorkbook(wb);
      if (parsed.length === 0) {
        setError("No student rows found in the selected workbook.");
        return;
      }
      if (parsed.length > 500) {
        setError("Found " + parsed.length + " rows. Maximum 500 rows are allowed per batch upload.");
        return;
      }
      setFileName(file.name);
      setSheetsUsed(used);
      setRawRows(parsed);
      setValidating(true);
      const { data } = await api.post("/admin/import/students", { rows: parsed, dryRun: true });
      setPreviewRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not validate this Excel/CSV file."));
    } finally {
      setValidating(false);
    }
  }

  async function handleRunImport() {
    if (rawRows.length === 0) return;
    setImporting(true);
    setError("");
    try {
      const { data } = await api.post("/admin/import/students", { rows: rawRows, dryRun: false });
      setReport({
        createdCount: data?.createdCount || 0,
        failedCount: data?.failedCount || 0,
        outcomes: Array.isArray(data?.outcomes) ? data.outcomes : [],
      });
      try {
        notifyLocalTabs("Student");
        notifyLocalTabs("User");
      } catch {}
      const notify = onImported || onSuccess || onDone;
      notify?.(data?.message || "Student batch import complete.");
    } catch (err) {
      setError(getErrorMessage(err, "Student batch import failed."));
    } finally {
      setImporting(false);
    }
  }

  function handleDownloadReport() {
    if (!report?.outcomes?.length) return;
    const ws = XLSX.utils.json_to_sheet(report.outcomes);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Import Report");
    XLSX.writeFile(wb, "ASM_Student_Import_Credentials.xlsx");
  }

  const validCount = previewRows.filter((r) => r.valid).length;
  const invalidCount = previewRows.length - validCount;

  return (
    <div className="erp-modal-backdrop" onClick={() => !importing && onClose?.()} role="dialog" aria-modal="true">
      <div className="erp-modal" style={{ maxWidth: "880px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Import Students (Batch Atomic Excel Upload)</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Supports single Students sheet or multi-sheet branch-wise workbooks (max 500 rows/batch)
            </p>
          </div>
          <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-modal-close">x</button>
        </div>

        <div className="erp-modal-body space-y-4">
          {error && (
            <div className="erp-alert erp-alert-danger" role="alert">
              <span>!</span>
              <div>{error}</div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              disabled={importing || validating}
              className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"
            />
            <button type="button" onClick={handleDownloadTemplate} className="erp-btn erp-btn-secondary erp-btn-sm">
              Download Sample Template
            </button>
          </div>

          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Security note: The Password column in the Excel file is ignored — a fresh temporary password is automatically generated for each new student and must be reset on first login.
          </div>

          {validating && <div className="text-xs" style={{ color: "var(--text-muted)" }}>Validating rows against SQLite database...</div>}

          {previewRows.length > 0 && !report && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium">{fileName}</span>
                {sheetsUsed.length > 0 && (
                  <span style={{ color: "var(--text-muted)" }}>Sheets: {sheetsUsed.join(", ")}</span>
                )}
                <span className="erp-badge erp-badge-success">{validCount} Valid</span>
                {invalidCount > 0 && <span className="erp-badge erp-badge-danger">{invalidCount} Will Skip</span>}
              </div>
              <div className="erp-table-container max-h-64 overflow-y-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Enrollment No</th>
                      <th>Name</th>
                      <th>Branch</th>
                      <th>Sem</th>
                      <th>Server Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.slice(0, 100).map((r, idx) => (
                      <tr key={idx + "-" + (r.enrollmentNo || r.rowNo)}>
                        <td className="font-mono text-xs">{r.rowNo}</td>
                        <td className="font-mono text-xs">{r.enrollmentNo || "-"}</td>
                        <td className="text-xs font-medium">{r.fullName || "-"}</td>
                        <td className="text-xs">{r.branch || "-"}</td>
                        <td className="text-xs">{r.currentSemester || "-"}</td>
                        <td>
                          {r.valid ? (
                            <span className="erp-badge erp-badge-success">Ready</span>
                          ) : (
                            <span className="erp-badge erp-badge-danger" title={r.issues.join(", ")}>{r.issues[0]}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {previewRows.length > 100 && (
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Showing first 100 of {previewRows.length} rows. All {validCount} valid rows will be imported.
                </div>
              )}
            </div>
          )}

          {report && (
            <div className="space-y-3">
              <div className="erp-alert erp-alert-info">
                <span>OK</span>
                <div>
                  Import complete: <strong>{report.createdCount}</strong> created, <strong>{report.failedCount}</strong> skipped.
                </div>
              </div>
              <div className="erp-table-container max-h-64 overflow-y-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Enrollment No</th>
                      <th>Name</th>
                      <th>Branch</th>
                      <th>Status</th>
                      <th>Temp Password / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.outcomes.slice(0, 100).map((o, idx) => (
                      <tr key={idx}>
                        <td className="font-mono text-xs">{o["Enrollment No"]}</td>
                        <td className="text-xs">{o["Full Name"]}</td>
                        <td className="text-xs">{o.Branch}</td>
                        <td>
                          <span className={"erp-badge " + (o.Status === "Created" ? "erp-badge-success" : "erp-badge-danger")}>
                            {o.Status}
                          </span>
                        </td>
                        <td className="font-mono text-xs">{o.Status === "Created" ? o["Temp Password"] : o.Error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="erp-modal-footer flex-wrap justify-between">
          <div>
            {report && (
              <button type="button" onClick={handleDownloadReport} className="erp-btn erp-btn-secondary erp-btn-sm">
                Download Credentials (.xlsx)
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={importing} onClick={() => onClose?.()} className="erp-btn erp-btn-secondary erp-btn-sm">
              Close
            </button>
            {!report && (
              <button
                type="button"
                disabled={importing || validating || validCount === 0}
                onClick={handleRunImport}
                className="erp-btn erp-btn-primary erp-btn-sm disabled:opacity-50"
              >
                {importing ? "Importing..." : ("Import " + validCount + " Valid Student(s)")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
