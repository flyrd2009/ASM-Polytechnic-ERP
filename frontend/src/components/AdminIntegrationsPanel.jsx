import { useState, useEffect, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import api from "../api/client";
import { getErrorMessage } from "../utils/apiError";

export default function AdminIntegrationsPanel() {
  const [wa, setWa] = useState({ connected: false, lastQr: null, lastQrAt: null });
  const [waLoading, setWaLoading] = useState(true);
  const [waDisconnecting, setWaDisconnecting] = useState(false);

  const [rzp, setRzp] = useState({ keyId: "", configured: false, mode: "unset" });
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fetchWa = useCallback(async () => {
    try {
      setWaLoading(true);
      const { data } = await api.get("/admin/integrations/whatsapp/status");
      setWa({
        connected: Boolean(data?.connected),
        lastQr: data?.lastQr || null,
        lastQrAt: data?.lastQrAt || null,
      });
    } catch {
      // ignore quietly if backend isn't ready
    } finally {
      setWaLoading(false);
    }
  }, []);

  
  async function handleDisconnectWa() {
    if (!window.confirm("Disconnect the linked WhatsApp sender phone? You will need to scan a new QR code to send OTPs.")) return;
    try {
      setWaDisconnecting(true);
      await api.post("/admin/integrations/whatsapp/disconnect");
      setWa({ connected: false, lastQr: null, lastQrAt: null });
      setTimeout(fetchWa, 2500);
    } catch (error) {
      alert(getErrorMessage(error, "Failed to disconnect WhatsApp."));
    } finally {
      setWaDisconnecting(false);
    }
  }

  const fetchRzp = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/integrations/razorpay");
      setRzp({
        keyId: data?.keyId || "",
        configured: Boolean(data?.configured),
        mode: data?.mode || "unset",
      });
      if (data?.keyId) setKeyId(data.keyId);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchWa();
    fetchRzp();
    const timer = setInterval(fetchWa, 10000);
    return () => clearInterval(timer);
  }, [fetchWa, fetchRzp]);

  async function handleSaveRazorpay(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (!keyId.trim() || !keySecret.trim()) {
      setErr("Both Key ID and Key Secret are required.");
      return;
    }
    try {
      setSaving(true);
      const { data } = await api.post("/admin/integrations/razorpay", {
        keyId: keyId.trim(),
        keySecret: keySecret.trim(),
      });
      setRzp({ keyId: data.keyId, configured: true, mode: data.mode });
      setKeySecret("");
      setMsg(`Razorpay keys saved (${data.mode.toUpperCase()} mode active).`);
    } catch (error) {
      setErr(getErrorMessage(error, "Failed to save Razorpay keys."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
      {/* 1. WhatsApp Admin QR Card */}
      <div className="erp-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              WhatsApp OTP Gateway
            </h3>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Link sender phone via WhatsApp → Linked Devices
            </p>
          </div>
          <span className={`erp-badge ${wa.connected ? "erp-badge-success" : "erp-badge-warning"}`}>
            {waLoading ? "Checking..." : wa.connected ? "Connected" : "Disconnected"}
          </span>
        </div>

        {wa.connected ? (
          <div className="text-sm p-3 rounded-lg" style={{ background: "rgba(16,185,129,0.1)", color: "var(--text-primary)" }}>
            Sender phone is connected and ready to deliver OTPs.
          </div>
        ) : wa.lastQr ? (
          <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white w-fit mx-auto">
            <QRCodeSVG value={wa.lastQr} size={180} />
            <span className="text-[11px] text-gray-600">
              Scan with WhatsApp {wa.lastQrAt ? `• ${new Date(wa.lastQrAt).toLocaleTimeString()}` : ""}
            </span>
          </div>
        ) : (
          <div className="text-xs p-3 rounded-lg" style={{ color: "var(--text-muted)", border: "1px dashed var(--border-color)" }}>
            No active QR code yet. If backend just started, wait a few seconds and click Refresh.
          </div>
        )}

        <div className="flex justify-end gap-2">
          {wa.connected && (
            <button
              type="button"
              onClick={handleDisconnectWa}
              disabled={waDisconnecting}
              className="erp-btn erp-btn-secondary erp-btn-sm"
              style={{ color: "var(--danger-text)" }}
            >
              {waDisconnecting ? "Disconnecting..." : "Disconnect"}
            </button>
          )}
          <button type="button" onClick={fetchWa} className="erp-btn erp-btn-secondary erp-btn-sm">
            Refresh Status
          </button>
        </div>
      </div>

      {/* 2. Razorpay Payment Gateway Card */}
      <div className="erp-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Razorpay Payment Gateway
            </h3>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Configure Test or Live API keys (saved to backend .env)
            </p>
          </div>
          <span className={`erp-badge uppercase ${rzp.configured ? "erp-badge-success" : "erp-badge-neutral"}`}>
            {rzp.configured ? `${rzp.mode} mode` : "Not Set"}
          </span>
        </div>

        <form onSubmit={handleSaveRazorpay} className="space-y-3">
          <div>
            <label className="erp-label">Razorpay Key ID</label>
            <input
              type="text"
              value={keyId}
              onChange={(e) => setKeyId(e.target.value)}
              placeholder="rzp_test_xxxxxxxxxxxxx"
              className="glass-input w-full"
            />
          </div>
          <div>
            <label className="erp-label">Razorpay Key Secret</label>
            <input
              type="password"
              value={keySecret}
              onChange={(e) => setKeySecret(e.target.value)}
              placeholder={rzp.configured ? "•••••••• (enter new secret to update)" : "Enter Key Secret"}
              className="glass-input w-full"
            />
          </div>

          {msg && <div className="text-xs text-emerald-500">{msg}</div>}
          {err && <div className="text-xs text-red-500">{err}</div>}

          <button type="submit" disabled={saving} className="erp-btn erp-btn-primary w-full">
            {saving ? "Saving..." : "Save Razorpay Keys"}
          </button>
        </form>
      </div>
    </div>
  );
}