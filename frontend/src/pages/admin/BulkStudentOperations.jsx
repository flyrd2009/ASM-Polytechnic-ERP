import { useState, useCallback } from "react";
import api from "../../api/client";
import { getErrorMessage } from "../../utils/apiError";
import { ASM_BRANCH_NAMES as BRANCHES } from "../../constants/branches";


const STATUSES = ["active", "on_leave", "graduated", "dropped_out"];

export default function BulkStudentOperations() {
  const [activeTab, setActiveTab] = useState("create"); // "create" | "update" | "import"
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);

  // Bulk Create state
  const [bulkCreateRows, setBulkCreateRows] = useState([getEmptyStudentRow()]);
  const [createOptions, setCreateOptions] = useState({
    defaultBranch: "",
    defaultBatchYear: new Date().getFullYear(),
    defaultSemester: 1,
    linkToParentId: "",
  });

  // Bulk Update state
  const [bulkUpdateIds, setBulkUpdateIds] = useState("");
  const [updateFields, setUpdateFields] = useState({});
  const [selectedStudents, setSelectedStudents] = useState([]);

  // Import state
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState([]);
  const [importMode, setImportMode] = useState("create"); // "create" | "update"

  function getEmptyStudentRow() {
    return {
      enrollmentNo: "",
      fullName: "",
      loginId: "",
      email: "",
      phone: "",
      branch: createOptions.defaultBranch,
      batchYear: createOptions.defaultBatchYear,
      currentSemester: createOptions.defaultSemester,
      dateOfBirth: "",
      address: "",
      guardianName: "",
      guardianPhone: "",
      parentId: "",
    };
  }

  // ---- Bulk Create ----
  function addCreateRow() {
    setBulkCreateRows([...bulkCreateRows, getEmptyStudentRow()]);
  }

  function removeCreateRow(index) {
    setBulkCreateRows(bulkCreateRows.filter((_, i) => i !== index));
  }

  function updateCreateRow(index, field, value) {
    setBulkCreateRows(bulkCreateRows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function fillCreateDefaults() {
    setBulkCreateRows(bulkCreateRows.map((row) => ({
      ...row,
      branch: row.branch || createOptions.defaultBranch,
      batchYear: row.batchYear || createOptions.defaultBatchYear,
      currentSemester: row.currentSemester || createOptions.defaultSemester,
      parentId: row.parentId || createOptions.linkToParentId,
    })));
  }

  async function handleBulkCreate(e) {
    e.preventDefault();
    setError("");
    setMsg("");
    setLoading(true);
    setResults(null);

    // Fill defaults before sending
    fillCreateDefaults();

    const validRows = bulkCreateRows.filter(
      (r) => r.enrollmentNo && r.fullName && r.loginId && r.branch && r.batchYear
    );

    if (validRows.length === 0) {
      setError("At least one complete student record is required.");
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.post("/parents/bulk-create-students", { students: validRows });
      setResults(data.results);
      setMsg(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Bulk create failed.") || "Bulk create failed.");
    } finally {
      setLoading(false);
    }
  }

  // ---- Bulk Update ----
  async function handleBulkUpdate(e) {
    e.preventDefault();
    setError("");
    setMsg("");
    setLoading(true);
    setResults(null);

    const ids = bulkUpdateIds.split(",").map((s) => s.trim()).filter(Boolean);
    if (!ids.length) {
      setError("Enter at least one student UUID.");
      setLoading(false);
      return;
    }

    const updates = {};
    for (const [key, value] of Object.entries(updateFields)) {
      if (value !== "" && value !== null && value !== undefined) {
        updates[key] = key === "batchYear" || key === "currentSemester" ? Number(value) : value;
      }
    }
    if (!Object.keys(updates).length) {
      setError("Select at least one field to update.");
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.post("/parents/bulk-update-students", { studentIds: ids, updates });
      setResults({ created: [], failed: [], updatedCount: data.updatedCount });
      setMsg(data.message);
    } catch (err) {
      setError(getErrorMessage(err, "Bulk update failed.") || "Bulk update failed.");
    } finally {
      setLoading(false);
    }
  }

  // ---- CSV Import ----
  function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setImportFile(file);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        setError("CSV must have header and at least one data row.");
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
      const rows = lines.slice(1).map((line) => {
        const values = line.split(",").map((v) => v.trim().replace(/"/g, ""));
        const obj = {};
        headers.forEach((h, i) => (obj[h] = values[i] || ""));
        return obj;
      });
      setImportPreview(rows.slice(0, 10)); // preview first 10
      setError("");
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    if (!importFile) {
      setError("Select a CSV file first.");
      return;
    }
    setError("");
    setMsg("");
    setLoading(true);
    setResults(null);

    // Re-read full file
    const text = await importFile.text();
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
    const rows = lines.slice(1).map((line) => {
      const values = line.split(",").map((v) => v.trim().replace(/"/g, ""));
      const obj = {};
      headers.forEach((h, i) => (obj[h] = values[i] || ""));
      return obj;
    });

    try {
      if (importMode === "create") {
        const { data } = await api.post("/parents/bulk-create-students", { students: rows });
        setResults(data.results);
        setMsg(data.message);
      } else {
        // For update mode, we'd need a different endpoint - skipping for now
        setError("Update import not yet implemented. Use Bulk Update tab.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Import failed.") || "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Bulk Student Operations</h1>
      <p style={{ color: 'var(--text-secondary)' }}>Perform multiple student operations simultaneously.</p>

      {/* Tabs */}
      <div className="erp-tabs" role="tablist">
        {["create", "update", "import"].map((tab) => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setResults(null); setMsg(""); setError(""); }}
            className={`erp-tab ${activeTab === tab ? "active" : ""}`}
            role="tab"
            aria-selected={activeTab === tab}
          >
            {tab === "create" && "Bulk Enroll"}
            {tab === "update" && "Bulk Update"}
            {tab === "import" && "CSV Import"}
          </button>
        ))}
      </div>

      {msg && (
        <div className="erp-alert erp-alert-info" role="status">
          <span className="erp-alert-icon">ℹ</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{msg}</div>
          </div>
        </div>
      )}
      {error && (
        <div className="erp-alert erp-alert-danger" role="alert">
          <span className="erp-alert-icon">⚠</span>
          <div className="erp-alert-content">
            <div className="erp-alert-message">{error}</div>
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="erp-card p-4">
          <h3 className="font-medium mb-3" style={{ color: 'var(--text-primary)' }}>Results</h3>
          <div className="grid grid-cols-3 gap-4 text-center mb-4">
            <div className="erp-card-outlined p-3">
              <p className="text-2xl font-bold" style={{ color: 'var(--success-text)' }}>{results.created?.length || 0}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Created</p>
            </div>
            <div className="erp-card-outlined p-3">
              <p className="text-2xl font-bold" style={{ color: 'var(--danger-text)' }}>{results.failed?.length || 0}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Failed</p>
            </div>
            <div className="erp-card-outlined p-3">
              <p className="text-2xl font-bold" style={{ color: 'var(--brand-primary)' }}>{results.updatedCount || 0}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Updated</p>
            </div>
          </div>
          {results.failed?.length && (
            <details className="text-sm">
              <summary className="cursor-pointer mb-2" style={{ color: 'var(--danger-text)' }}>Show failures ({results.failed.length})</summary>
              <ul className="space-y-1 max-h-60 overflow-auto">
                {results.failed.map((f, i) => (
                  <li key={i} className="text-xs p-2 rounded erp-card-outlined" style={{ color: 'var(--danger-text)' }}>
                    {f.student?.enrollmentNo || f.student?.fullName || "Row " + (i+1)}: {f.error}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {results.created?.length && (
            <details className="text-sm mt-2">
              <summary className="cursor-pointer mb-2" style={{ color: 'var(--success-text)' }}>Show created ({results.created.length})</summary>
              <ul className="space-y-1 max-h-60 overflow-auto">
                {results.created.map((c, i) => (
                  <li key={i} className="text-xs p-2 rounded erp-card-outlined" style={{ color: 'var(--success-text)' }}>
                    {c.enrollmentNo} (User: {c.userId}) — Temp: {c.tempPassword}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {/* Bulk Create Tab */}
      {activeTab === "create" && (
        <div className="erp-card p-6">
          <form onSubmit={handleBulkCreate} className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Bulk Enroll Students</h2>
              <button type="button" onClick={addCreateRow} className="text-sm hover:underline" style={{ color: 'var(--brand-primary)' }}>+ Add Row</button>
            </div>

            <div className="grid grid-cols-4 gap-3 p-4 erp-card-outlined">
              <select value={createOptions.defaultBranch} onChange={(e) => setCreateOptions({...createOptions, defaultBranch: e.target.value})} className="glass-input">
                <option value="">Select Branch</option>
                {BRANCHES.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
              </select>
              <input type="number" value={createOptions.defaultBatchYear} onChange={(e) => setCreateOptions({...createOptions, defaultBatchYear: Number(e.target.value)})} placeholder="Default Batch Year" className="glass-input" />
              <input type="number" min="1" max="8" value={createOptions.defaultSemester} onChange={(e) => setCreateOptions({...createOptions, defaultSemester: Number(e.target.value)})} placeholder="Default Semester" className="glass-input" />
              <input value={createOptions.linkToParentId} onChange={(e) => setCreateOptions({...createOptions, linkToParentId: e.target.value})} placeholder="Parent UUID (optional)" className="glass-input" />
            </div>
            <p className="text-xs px-4" style={{ color: 'var(--text-muted)' }}>Defaults apply to empty fields when submitting.</p>

            {/* Table Header */}
            <div className="erp-table-container" role="grid">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th scope="col">Enrollment No.*</th>
                    <th scope="col">Full Name*</th>
                    <th scope="col">Login ID*</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Branch</th>
                    <th scope="col">Batch Year</th>
                    <th scope="col">Semester</th>
                    <th scope="col">DOB</th>
                    <th scope="col">Address</th>
                    <th scope="col">Guardian Name</th>
                    <th scope="col">Guardian Phone</th>
                    <th scope="col">Parent UUID</th>
                    <th scope="col" className="w-10 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkCreateRows.map((row, i) => (
                    <tr key={i}>
                      <td><input value={row.enrollmentNo} onChange={(e) => updateCreateRow(i, "enrollmentNo", e.target.value)} placeholder="2024CE001" className="glass-input text-xs" /></td>
                      <td><input value={row.fullName} onChange={(e) => updateCreateRow(i, "fullName", e.target.value)} placeholder="Student Name" className="glass-input text-xs" /></td>
                      <td><input value={row.loginId} onChange={(e) => updateCreateRow(i, "loginId", e.target.value)} placeholder="Auto: enrollmentNo" className="glass-input text-xs" /></td>
                      <td><input type="email" value={row.email} onChange={(e) => updateCreateRow(i, "email", e.target.value)} placeholder="email@example.com" className="glass-input text-xs" /></td>
                      <td><input value={row.phone} onChange={(e) => updateCreateRow(i, "phone", e.target.value)} placeholder="9876543210" className="glass-input text-xs" /></td>
                      <td>
                        <select value={row.branch} onChange={(e) => updateCreateRow(i, "branch", e.target.value)} className="glass-input text-xs">
                          <option value="">Select Branch</option>
                          {BRANCHES.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
                        </select>
                      </td>
                      <td><input type="number" value={row.batchYear} onChange={(e) => updateCreateRow(i, "batchYear", e.target.value)} placeholder="2024" className="glass-input text-xs" /></td>
                      <td><input type="number" min="1" max="8" value={row.currentSemester} onChange={(e) => updateCreateRow(i, "currentSemester", e.target.value)} placeholder="1" className="glass-input text-xs" /></td>
                      <td><input type="date" value={row.dateOfBirth} onChange={(e) => updateCreateRow(i, "dateOfBirth", e.target.value)} className="glass-input text-xs" /></td>
                      <td><input value={row.address} onChange={(e) => updateCreateRow(i, "address", e.target.value)} placeholder="Address" className="glass-input text-xs" /></td>
                      <td><input value={row.guardianName} onChange={(e) => updateCreateRow(i, "guardianName", e.target.value)} placeholder="Parent Name" className="glass-input text-xs" /></td>
                      <td><input value={row.guardianPhone} onChange={(e) => updateCreateRow(i, "guardianPhone", e.target.value)} placeholder="9876543210" className="glass-input text-xs" /></td>
                      <td><input value={row.parentId} onChange={(e) => updateCreateRow(i, "parentId", e.target.value)} placeholder="Optional" className="glass-input text-xs" /></td>
                      <td className="text-center">
                        {bulkCreateRows.length > 1 && (
                          <button type="button" onClick={() => removeCreateRow(i)} className="text-xs hover:underline" style={{ color: 'var(--danger-text)' }}>×</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-4" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="submit" disabled={loading} className="erp-btn erp-btn-primary" style={{ color: 'white' }}>
                {loading ? "Processing..." : "Enroll All Students"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Update Tab */}
      {activeTab === "update" && (
        <div className="erp-card p-6 space-y-6">
          <form onSubmit={handleBulkUpdate} className="space-y-6">
            <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Bulk Update Students</h2>

            <div>
              <label className="erp-label">Student UUIDs (comma-separated)</label>
              <textarea
                value={bulkUpdateIds}
                onChange={(e) => setBulkUpdateIds(e.target.value)}
                placeholder="uuid-1, uuid-2, uuid-3"
                rows={3}
                className="glass-input font-mono text-xs"
              />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Get UUIDs from Student Management list.</p>
            </div>

            <div style={{ borderTop: '1px solid var(--glass-surface-border)', paddingTop: '1.5rem' }}>
              <h3 className="font-medium mb-4" style={{ color: 'var(--text-primary)' }}>Fields to Update (leave empty to skip)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <select
                  value={updateFields.branch || ""}
                  onChange={(e) => setUpdateFields({...updateFields, branch: e.target.value || undefined})}
                  className="glass-input"
                >
                  <option value="">Branch</option>
                  {BRANCHES.map((b) => <option key={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")} value={typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}>{typeof b === "string" ? b : (b?.shortTab || b?.code || b?.name || "")}</option>)}
                </select>
                <input
                  type="number"
                  value={updateFields.batchYear || ""}
                  onChange={(e) => setUpdateFields({...updateFields, batchYear: e.target.value || undefined})}
                  placeholder="Batch Year"
                  className="glass-input"
                />
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={updateFields.currentSemester || ""}
                  onChange={(e) => setUpdateFields({...updateFields, currentSemester: e.target.value || undefined})}
                  placeholder="Semester"
                  className="glass-input"
                />
                <select
                  value={updateFields.admissionStatus || ""}
                  onChange={(e) => setUpdateFields({...updateFields, admissionStatus: e.target.value || undefined})}
                  className="glass-input"
                >
                  <option value="">Admission Status</option>
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                </select>
                <input
                  type="date"
                  value={updateFields.dateOfBirth || ""}
                  onChange={(e) => setUpdateFields({...updateFields, dateOfBirth: e.target.value || undefined})}
                  placeholder="Date of Birth"
                  className="glass-input"
                />
                <input
                  value={updateFields.address || ""}
                  onChange={(e) => setUpdateFields({...updateFields, address: e.target.value || undefined})}
                  placeholder="Address"
                  className="glass-input"
                />
                <input
                  value={updateFields.guardianName || ""}
                  onChange={(e) => setUpdateFields({...updateFields, guardianName: e.target.value || undefined})}
                  placeholder="Guardian Name"
                  className="glass-input"
                />
                <input
                  value={updateFields.guardianPhone || ""}
                  onChange={(e) => setUpdateFields({...updateFields, guardianPhone: e.target.value || undefined})}
                  placeholder="Guardian Phone"
                  className="glass-input"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="submit" disabled={loading} className="erp-btn erp-btn-primary" style={{ color: 'white' }}>
                {loading ? "Updating..." : "Update All Selected"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import Tab */}
      {activeTab === "import" && (
        <div className="erp-card p-6 space-y-6">
          <form onSubmit={(e) => { e.preventDefault(); handleImport(); }} className="space-y-6">
            <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>CSV Import</h2>

            <div>
              <label className="erp-label">Select CSV File</label>
              <input type="file" accept=".csv" onChange={handleFileChange} className="glass-input" />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Required columns: enrollmentNo, fullName, loginId, branch, batchYear. Optional: email, phone, currentSemester, dateOfBirth, address, guardianName, guardianPhone, parentId</p>
            </div>

            <div className="flex gap-3">
              <label className="flex items-center gap-2">
                <input type="radio" name="importMode" value="create" checked={importMode === "create"} onChange={(e) => setImportMode(e.target.value)} className="w-4 h-4 text-[var(--brand-primary)] border-[var(--glass-surface-border)] rounded focus:ring-[var(--brand-primary)]" />
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Create new students</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="importMode" value="update" checked={importMode === "update"} onChange={(e) => setImportMode(e.target.value)} className="w-4 h-4 text-[var(--brand-primary)] border-[var(--glass-surface-border)] rounded focus:ring-[var(--brand-primary)]" />
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Update existing (not yet implemented)</span>
              </label>
            </div>

            {importPreview.length > 0 && (
              <div className="erp-card-outlined">
                <h4 className="font-medium p-3" style={{ color: 'var(--text-primary)', borderBottom: '1px solid var(--glass-surface-border)' }}>Preview (first 10 rows)</h4>
                <div className="erp-table-container max-h-80" role="grid">
                  <table className="erp-table text-xs">
                    <thead>
                      <tr>
                        {Object.keys(importPreview[0]).map((h) => <th key={h}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreview.map((row, i) => (
                        <tr key={i}>
                          {Object.values(row).map((v, j) => <td key={j}>{v}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-4" style={{ borderTop: '1px solid var(--glass-surface-border)' }}>
              <button type="submit" disabled={loading || !importFile} className="erp-btn erp-btn-primary" style={{ color: 'white' }}>
                {loading ? "Importing..." : "Import Students"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
