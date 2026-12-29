import { useEffect, useState, useCallback } from "react";
import api from "../../api/client";

export default function EnrollmentQueueTab({ onApproved }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("student");
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    try {
      const { data } = await api.get("/enrollment/requests");
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to load enrollment requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
    const apiBase = import.meta.env.VITE_API_URL || "/api";
    const es = new EventSource(`${apiBase}/events`);
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.model === "EnrollmentRequest" || msg?.type === "EnrollmentRequest") {
          loadRequests();
        }
      } catch {}
    };
    es.addEventListener("EnrollmentRequest", () => loadRequests());
    return () => es.close();
  }, [loadRequests]);

  async function handleGenerateLink() {
    setError("");
    setCopied(false);
    try {
      const { data } = await api.post("/enrollment/generate-link", { role });
      setGeneratedLink(data.link);
    } catch (err) {
      setError(err?.response?.data?.error || "Could not generate link.");
    }
  }

  async function handleCopy() {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleApprove(id) {
    setBusyId(id);
    setError("");
    try {
      const { data } = await api.post(`/enrollment/requests/${id}/approve`);
      await loadRequests();
      if (onApproved) onApproved(data);
    } catch (err) {
      setError(err?.response?.data?.error || "Approval failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(id) {
    setBusyId(id);
    setError("");
    try {
      await api.post(`/enrollment/requests/${id}/reject`);
      await loadRequests();
    } catch (err) {
      setError(err?.response?.data?.error || "Reject failed.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = requests.filter((r) => r.status === "pending");

  return (
    <div className="space-y-6">
      {/* Generate Shareable Form Link */}
      <div className="erp-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Generate Enrollment Form Link</h3>
            <p className="text-xs opacity-75">
              Share a role-specific onboarding link. Submissions appear live below for review.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              className="erp-input text-sm"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="staff">Staff</option>
            </select>
            <button
              type="button"
              onClick={handleGenerateLink}
              className="erp-btn erp-btn-primary text-sm whitespace-nowrap"
            >
              + Generate Form Link
            </button>
          </div>
        </div>

        {generatedLink && (
          <div className="flex items-center gap-2 pt-2">
            <input
              type="text"
              readOnly
              value={generatedLink}
              className="erp-input flex-1 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="erp-btn text-xs whitespace-nowrap"
            >
              {copied ? "Copied!" : "Copy Link"}
            </button>
          </div>
        )}
        {error && <div className="text-xs text-red-600">{error}</div>}
      </div>

      {/* Pending Approvals Queue */}
      <div className="erp-card p-5 space-y-3">
        <h3 className="text-base font-semibold">
          Enrollment Submissions ({pending.length} pending)
        </h3>

        {loading ? (
          <p className="text-sm opacity-70">Loading requests...</p>
        ) : requests.length === 0 ? (
          <p className="text-sm opacity-70">No enrollment form submissions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b opacity-75">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Contact</th>
                  <th className="py-2 pr-3">Details</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{r.fullName}</td>
                    <td className="py-2.5 pr-3 capitalize">{r.role}</td>
                    <td className="py-2.5 pr-3 text-xs">
                      <div>{r.email || "—"}</div>
                      <div className="opacity-75">{r.phone || "—"}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs opacity-80">
                      {r.role === "student"
                        ? [r.payload?.branch, r.payload?.year, r.payload?.fatherName].filter(Boolean).join(" • ") || "—"
                        : [r.payload?.department, r.payload?.designation, r.payload?.qualification].filter(Boolean).join(" • ") || "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="text-xs font-semibold uppercase">{r.status}</span>
                      {r.createdLoginId && (
                        <div className="text-[11px] font-mono opacity-75">{r.createdLoginId}</div>
                      )}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      {r.status === "pending" ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleApprove(r.id)}
                            className="erp-btn erp-btn-primary text-xs px-2.5 py-1"
                          >
                            {busyId === r.id ? "..." : "Approve"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleReject(r.id)}
                            className="erp-btn text-xs px-2.5 py-1"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs opacity-60">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}