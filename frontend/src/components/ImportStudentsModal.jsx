import { useState } from "react";
import * as XLSX from "xlsx";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { ASM_BRANCHES } from "../constants/branches";

function resolveBranchName(rawBranch) {
  const val = String(rawBranch || "").trim().toLowerCase();
  if (!val) return "";
  const exact = ASM_BRANCHES.find(
    (b) =>
      b.name.toLowerCase() === val ||
      b.code.toLowerCase() === val ||
      b.shortTab.toLowerCase() === val
  );
  if (exact) return exact.name;

  if (val.includes("auto")) return "Mechanical Engineering (Automobile) (BTE Code-1695)";
  if (val.includes("prod")) return "Mechanical Engineering (Production) (BTE Code-1695)";
  if (val.includes("mech")) return "Mechanical Engineering (BTE Code-1634)";
  if (val.includes("elec") && val.includes("comm"))
    return "Electronics & Communication Engineering (BTE Code-1634)";
  if (val.includes("ece")) return "Electronics & Communication Engineering (BTE Code-1634)";
  if (val.includes("civil")) return "Civil Engineering (BTE Code-1695)";
  if (val.includes("electrical") || val === "ee")
    return "Electrical Engineering (BTE Code-1695)";
  if (val.includes("computer") || val.includes("cse") || val === "cs")
    return "Computer Science & Engineering (BTE Code-1695)";

  return String(rawBranch).trim();
}

function pickField(row, keys) {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") {
      return String(row[k]).trim();
    }
  }
  return "";
}

export default function ImportStudentsModal({ open, onClose, onSuccess }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultMsg, setResultMsg] = useState("");

  if (!open) return null;

  const handleDownloadSample = () => {
    const sampleData = [
      {
        "Enrollment No": "E26169538900001",
        "Full Name": "Rahul Sharma",
        Branch: "Computer Science & Engineering (BTE Code-1695)",
        Semester: 3,
        Email: "rahul.sharma@asmp.ac.in",
        Phone: "9876543210",
        Category: "GEN",
        "Father Name": "Rakesh Sharma",
        "Parent Phone": "9876543211",
        Address: "Mathura, UP",
        Password: "Student@123",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "ASM_Student_Import_Template.xlsx");
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setResultMsg("");
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

      const parsed = rawJson
        .map((r, idx) => {
          const enrollmentNo = pickField(r, [
            "Enrollment No",
            "Enrollment",
            "enrollmentNo",
            "enrollment_no",
            "Roll No",
          ]);
          const fullName = pickField(r, [
            "Full Name",
            "Student Name",
            "Name",
            "fullName",
            "full_name",
          ]);
          const branch = resolveBranchName(
            pickField(r, ["Branch", "branch", "Department"])
          );
          const semNum = Number(pickField(r, ["Semester", "Sem", "semester"]) || 1);
          const semester = semNum >= 1 && semNum <= 6 ? semNum : null;
          const email = pickField(r, ["Email", "email", "Student Email"]);
          const phone = pickField(r, ["Phone", "Mobile", "phone", "Student Phone"]);
          const category = (pickField(r, ["Category", "category"]) || "GEN").toUpperCase();
          const fatherName = pickField(r, [
            "Father Name",
            "Father's Name",
            "fatherName",
            "father_name",
          ]);
          const parentPhone = pickField(r, [
            "Parent Phone",
            "Guardian Phone",
            "parentPhone",
            "parent_phone",
          ]);
          const address = pickField(r, ["Address", "Permanent Address", "address"]);
          const password = pickField(r, ["Password", "password"]) || "Student@123";

          const validBranch = ASM_BRANCHES.some((b) => b.name === branch);
          const rowError = !enrollmentNo
            ? "Enrollment No missing"
            : !fullName
            ? "Full Name missing"
            : !validBranch
            ? "Invalid Branch"
            : !semester
            ? "Semester must be 1 to 6"
            : "";

          return {
            rowNo: idx + 2,
            enrollmentNo,
            fullName,
            branch,
            semester,
            email,
            phone,
            category,
            fatherName,
            parentPhone,
            address,
            password,
            rowError,
          };
        })
        .filter((r) => r.enrollmentNo || r.fullName);

      if (parsed.length === 0) {
        setError("No student rows found in the Excel sheet.");
        setRows([]);
        return;
      }

      setRows(parsed);
    } catch (err) {
      setError("Error reading the Excel file: " + err.message);
      setRows([]);
    }
  };

  const validRows = rows.filter((r) => !r.rowError);

  const handleImport = async () => {
    if (validRows.length === 0) {
      setError("At least one valid row is required to import.");
      return;
    }
    setLoading(true);
    setError("");
    setResultMsg("");

    try {
      const res = await api.post("/admin/students/import", {
        students: validRows,
      });
      const createdCount = res.data?.imported ?? validRows.length;
      const skippedCount = res.data?.skipped ?? 0;
      setResultMsg(
        `${createdCount} students successfully import ho gaye${
          skippedCount ? ` (${skippedCount} duplicates skipped)` : ""
        }.`
      );
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to Import Data."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="optical-modal-backdrop" onClick={() => !loading && onClose?.()} role="dialog" aria-modal="true">
      <div className="optical-modal" style={{ maxWidth: "820px", width: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div className="optical-modal-header">
          <div>
            <h3 className="optical-modal-title">Import Data (Excel / CSV)</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Upload .xlsx, .xls, or .csv sheet (Semesters 1 to 6 &amp; 7 BTE branches supported)
            </p>
          </div>
          <button type="button" onClick={onClose} className="optical-modal-close hit" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="optical-modal-body space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100"
            />
            <button
              type="button"
              onClick={handleDownloadSample}
              className="optical-btn optical-btn--coating optical-btn-sm"
            >
              Download Sample Excel
            </button>
          </div>

          {fileName && (
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              File: <strong>{fileName}</strong> — Total Rows: {rows.length} | Valid:{" "}
              <span style={{ color: "var(--signal-pass)", fontWeight: 600 }}>{validRows.length}</span>
            </p>
          )}

          {error && (
            <div className="optical-alert optical-alert--fail">
              <div>{error}</div>
            </div>
          )}

          {resultMsg && (
            <div className="optical-alert optical-alert--pass">
              <div>{resultMsg}</div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="optical-table-container max-h-64 overflow-auto">
              <table className="optical-table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Enrollment No</th>
                    <th>Name</th>
                    <th>Branch</th>
                    <th>Sem</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rowNo}>
                      <td className="optical-table-td">{r.rowNo}</td>
                      <td className="optical-table-td font-mono text-xs">{r.enrollmentNo || "-"}</td>
                      <td className="optical-table-td">{r.fullName || "-"}</td>
                      <td className="optical-table-td text-xs">{r.branch || "-"}</td>
                      <td className="optical-table-td">{r.semester || "-"}</td>
                      <td className="optical-table-td">
                        {r.rowError ? (
                          <span style={{ color: "var(--signal-fail)", fontWeight: 600 }}>{r.rowError}</span>
                        ) : (
                          <span style={{ color: "var(--signal-pass)", fontWeight: 600 }}>Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="optical-modal-footer">
          <button type="button" onClick={onClose} className="optical-btn optical-btn--coating">
            Close
          </button>
          <button
            type="button"
            disabled={loading || validRows.length === 0}
            onClick={handleImport}
            className="optical-btn"
          >
            {loading ? "Importing..." : `Import ${validRows.length} Students`}
          </button>
        </div>
      </div>
    </div>
  );
}