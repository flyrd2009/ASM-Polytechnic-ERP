import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { notifyLocalTabs } from "../../hooks/useRealtimeSync";

function normKey(key) {
  return String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function excelDateToIso(val) {
  if (!val && val !== 0) return "";
  if (typeof val === "number" && Number.isFinite(val)) {
    const parsed = XLSX.SSF?.parse_date_code?.(val);
    if (parsed?.y && parsed?.m && parsed?.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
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

function parseRowsFromWorkbook(wb) {
  const sheetName = wb.SheetNames.includes("Employees") ? "Employees" : wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) return [];
  const rawObjects = XLSX.utils.sheet_to_json(ws, { defval: "" });
  const parsed = [];

  for (let i = 0; i < rawObjects.length; i += 1) {
    const rowMap = {};
    for (const [k, v] of Object.entries(rawObjects[i])) {
      rowMap[normKey(k)] = v;
    }
    const loginId = String(pickValue(rowMap, ["employeeid", "empid", "loginid", "userid"])).trim();
    const fullName = String(pickValue(rowMap, ["fullname", "name", "employeename", "staffname"])).trim();
    const email = String(pickValue(rowMap, ["email", "emailid", "officialemail"])).trim().toLowerCase();
    if (!loginId && !fullName && !email) continue;

    parsed.push({
      rowNo: i + 2,
      loginId,
      fullName,
      role: String(pickValue(rowMap, ["role", "userrole"])).trim(),
      email,
      phone: String(pickValue(rowMap, ["phone", "mobile", "mobileno", "contact"])).replace(/\D/g, ""),
      designation: String(pickValue(rowMap, ["designation", "post"])).trim(),
      department: String(pickValue(rowMap, ["departmentbranch", "department", "branch", "dept"])).trim(),
      qualification: String(pickValue(rowMap, ["qualification", "degree"])).trim(),
      employmentType: String(pickValue(rowMap, ["employmenttype", "jobtype"])).trim() || "Permanent",
      category: String(pickValue(rowMap, ["category"])).trim() || "GEN",
      joiningDate: excelDateToIso(pickValue(rowMap, ["joiningdate", "doj", "dateofjoining"])),
      address: String(pickValue(rowMap, ["address", "city"])).trim(),
    });
  }
  return parsed;
}

export default function ImportStaffModal({ isOpen = true, onClose, onImported }) {
  const fileRef = useRef(null);
  const [rawRows, setRawRows] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  function handleDownloadTemplate() {
    const sample = [
      {
        "Employee ID": "EMP26-1695CS-001",
        "Full Name": "Sandeep Tiwari",
        Role: "faculty",
        Designation: "Head of Department",
        "Department / Branch": "Computer Science & Engineering (BTE Code-1695)",
        Email: "sandeep.tiwari@bsacet.org",
        Phone: "9000000301",
        Qualification: "M.Tech (CSE)",
        "Employment Type": "Permanent",
        Category: "GEN",
        "Joining Date": "2024-07-15",
        Address: "Mathura, UP",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    XLSX.writeFile(wb, "ASM_Employee_Import_Template.xlsx");
  }

  async function handleFileChange(e) {
    setError("");
    setReport(null);
    setPreviewRows([]);
    setRawRows([]);
    const file = e.target.files?.[0];
    if (!file) {
      setFileName("");
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const parsed = parseRowsFromWorkbook(wb);
      if (parsed.length === 0) {
        setError("No employee rows found in the selected sheet.");
        return;
      }
      setFileName(file.name);
      setRawRows(parsed);
      setValidating(true);
      const { data } = await api.post("/admin/import/staff", { rows: parsed, dryRun: true });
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
      const { data } = await api.post("/admin/import/staff", { rows: rawRows, dryRun: false });
      setReport({
        createdCount: data?.createdCount || 0,
        failedCount: data?.failedCount || 0,
        outcomes: Array.isArray(data?.outcomes) ? data.outcomes : [],
      });
      try { notifyLocalTabs("User"); } catch {}
      onImported?.(data?.message || "Staff batch import complete.");
    } catch (err) {
      setError(getErrorMessage(err, "Batch import failed."));
    } finally {
      setImporting(false);
    }
  }

  function handleDownloadReport() {
    if (!report?.outcomes?.length) return;
    const ws = XLSX.utils.json_to_sheet(report.outcomes);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Import Report");
    XLSX.writeFile(wb, "ASM_Staff_Import_Credentials.xlsx");
  }

  const validCount = previewRows.filter((r) => r.valid).length;
  const invalidCount = previewRows.length - validCount;

  return (
    <div className="erp-modal-backdrop" onClick={() => !importing && onClose?.()} role="dialog" aria-modal="true">
      <div className="erp-modal" style={{ maxWidth: "820px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div className="erp-modal-header">
          <div>
            <h3 className="erp-modal-title">Import Staff / Faculty (Batch Atomic Upload)</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Validates duplicates on the server before saving directly to the database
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

          {validating && <div className="text-xs" style={{ color: "var(--text-muted)" }}>Validating rows against database...</div>}

          {previewRows.length > 0 && !report && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium">{fileName}</span>
                <span className="erp-badge erp-badge-success">{validCount} Valid</span>
                {invalidCount > 0 && <span className="erp-badge erp-badge-danger">{invalidCount} Will Skip</span>}
              </div>
              <div className="erp-table-container max-h-64 overflow-y-auto">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Email</th>
                      <th>Server Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => (
                      <tr key={`${r.rowNo}-${r.loginId}`}>
                        <td className="font-mono text-xs">{r.rowNo}</td>
                        <td className="font-mono text-xs">{r.loginId || "-"}</td>
                        <td className="text-xs font-medium">{r.fullName || "-"}</td>
                        <td className="text-xs capitalize">{r.role || "-"}</td>
                        <td className="text-xs">{r.email || "-"}</td>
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
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Temp Password / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.outcomes.map((o, idx) => (
                      <tr key={idx}>
                        <td className="font-mono text-xs">{o["Employee ID"]}</td>
                        <td className="text-xs">{o["Full Name"]}</td>
                        <td className="text-xs capitalize">{o.Role}</td>
                        <td>
                          <span className={`erp-badge ${o.Status === "Created" ? "erp-badge-success" : "erp-badge-danger"}`}>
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
                {importing ? "Importing..." : `Import ${validCount} Valid Row(s)`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
