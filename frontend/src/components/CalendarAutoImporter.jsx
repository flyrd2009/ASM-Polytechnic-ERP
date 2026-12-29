import { useState, useRef } from "react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";
import { notifyLocalTabs } from "../hooks/useRealtimeSync";

const CATEGORIES = [
  "Academic",
  "Holiday",
  "Exam",
  "Practical / Viva",
  "Event / Seminar",
  "Official Calendar PDF",
];

export default function CalendarAutoImporter({ isAdmin, academicYear = "2026-27", onImported }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [rows, setRows] = useState([]);
  const [rawText, setRawText] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [warning, setWarning] = useState("");
  const [hasParsed, setHasParsed] = useState(false);

  if (!isAdmin) return null;

  async function handleExtract() {
    if (!selectedFile) {
      setError("Select a calendar PDF or image (JPG, PNG, WebP) first.");
      return;
    }
    setParsing(true);
    setError("");
    setInfo("");
    setWarning("");
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("academicYear", academicYear || "2026-27");
      const { data } = await api.post("/calendar/parse", fd);
      const parsed = (data?.events || []).map((ev, idx) => ({
        _key: `${Date.now()}-${idx}`,
        include: !ev.isDuplicate,
        title: ev.title || "",
        category: ev.category || "Academic",
        eventDate: ev.eventDate || "",
        endDate: ev.endDate || "",
        description: ev.description || "",
        isDuplicate: Boolean(ev.isDuplicate),
      }));
      setRows(parsed);
      setRawText(data?.rawText || "");
      setWarning(data?.warning || "");
      setHasParsed(true);
      setInfo(`Detected ${parsed.length} event(s) from ${data?.fileName || selectedFile.name} (${data?.method || "auto"}). Review below and click Apply.`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not read events from the uploaded file."));
    } finally {
      setParsing(false);
    }
  }

  function updateRow(key, field, value) {
    setRows((prev) => prev.map((r) => (r._key === key ? { ...r, [field]: value } : r)));
  }

  function removeRow(key) {
    setRows((prev) => prev.filter((r) => r._key !== key));
  }

  function addBlankRow() {
    const today = new Date().toISOString().slice(0, 10);
    setRows((prev) => [
      ...prev,
      {
        _key: `manual-${Date.now()}-${Math.random()}`,
        include: true,
        title: "",
        category: "Academic",
        eventDate: today,
        endDate: "",
        description: "",
        isDuplicate: false,
      },
    ]);
  }

  async function handleApply() {
    const selected = rows.filter((r) => r.include && r.title.trim() && r.eventDate);
    if (!selected.length) {
      setError("Check at least one valid event row (Title + Start Date) to apply.");
      return;
    }
    setApplying(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.post("/calendar/bulk", {
        academicYear: academicYear || "2026-27",
        events: selected.map((r) => ({
          title: r.title.trim(),
          category: r.category || "Academic",
          eventDate: r.eventDate,
          endDate: r.endDate || null,
          description: r.description?.trim() || null,
          academicYear: academicYear || "2026-27",
        })),
      });
      setInfo(data?.message || `Applied ${selected.length} event(s) to the main calendar.`);
      setRows([]);
      setRawText("");
      setHasParsed(false);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
      notifyLocalTabs("CalendarEvent");
      onImported?.();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to apply extracted events."));
    } finally {
      setApplying(false);
    }
  }

  const selectedCount = rows.filter((r) => r.include && r.title.trim() && r.eventDate).length;

  return (
    <div className="erp-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            Auto-Read Calendar (PDF / Photo to Events)
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Upload an official academic calendar PDF or photo. Detected dates and events appear below for review before applying to the main calendar.
          </p>
        </div>
        {hasParsed && (
          <button
            type="button"
            onClick={() => setShowRaw((s) => !s)}
            className="erp-btn erp-btn-secondary erp-btn-sm"
          >
            {showRaw ? "Hide Extracted Text" : "View Extracted Text"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={(e) => {
            setSelectedFile(e.target.files?.[0] || null);
            setError("");
            setInfo("");
            setWarning("");
          }}
          className="glass-input flex-1 min-w-[220px]"
        />
        <button
          type="button"
          onClick={handleExtract}
          disabled={parsing || applying || !selectedFile}
          className="erp-btn erp-btn-primary"
        >
          {parsing ? "Reading Calendar..." : "Read & Extract Events"}
        </button>
      </div>

      {error && <div className="erp-alert erp-alert-danger text-xs">{error}</div>}
      {warning && <div className="erp-alert erp-alert-warning text-xs">{warning}</div>}
      {info && <div className="erp-alert erp-alert-success text-xs">{info}</div>}

      {showRaw && rawText && (
        <pre
          className="p-3 rounded-xl text-[11px] max-h-48 overflow-auto whitespace-pre-wrap font-mono"
          style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--text-secondary)" }}
        >
          {rawText}
        </pre>
      )}

      {hasParsed && (
        <div className="space-y-3">
          <div className="erp-table-container overflow-x-auto">
            <table className="erp-table text-xs">
              <thead>
                <tr>
                  <th className="w-8">Use</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="erp-table-empty text-center py-4">
                      No rows yet. Click &ldquo;+ Add Row&rdquo; to enter an event manually.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r._key}>
                      <td>
                        <input
                          type="checkbox"
                          checked={r.include}
                          onChange={(e) => updateRow(r._key, "include", e.target.checked)}
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={r.eventDate}
                          onChange={(e) => updateRow(r._key, "eventDate", e.target.value)}
                          className="glass-input text-xs py-1 px-2"
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={r.endDate}
                          onChange={(e) => updateRow(r._key, "endDate", e.target.value)}
                          className="glass-input text-xs py-1 px-2"
                        />
                      </td>
                      <td className="min-w-[200px]">
                        <input
                          type="text"
                          value={r.title}
                          onChange={(e) => updateRow(r._key, "title", e.target.value)}
                          className="glass-input text-xs py-1 px-2 w-full"
                        />
                        {r.isDuplicate && (
                          <div className="text-[10px] mt-0.5" style={{ color: "#d97706" }}>
                            Already exists in calendar (unchecked)
                          </div>
                        )}
                      </td>
                      <td>
                        <select
                          value={r.category}
                          onChange={(e) => updateRow(r._key, "category", e.target.value)}
                          className="glass-input text-xs py-1 px-2"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removeRow(r._key)}
                          className="erp-btn erp-btn-secondary erp-btn-sm"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={addBlankRow} className="erp-btn erp-btn-secondary erp-btn-sm">
              + Add Row
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRows([]);
                  setRawText("");
                  setHasParsed(false);
                  setWarning("");
                }}
                className="erp-btn erp-btn-secondary erp-btn-sm"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleApply}
                disabled={applying || selectedCount === 0}
                className="erp-btn erp-btn-primary erp-btn-sm"
              >
                {applying ? "Applying..." : `Apply ${selectedCount} Event(s) to Main Calendar`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}