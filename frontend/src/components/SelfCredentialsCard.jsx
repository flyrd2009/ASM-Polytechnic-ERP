import { useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../utils/apiError";

export default function SelfCredentialsCard() {
  const { user, setUser } = useAuth() || {};
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSave(e) {
    e.preventDefault();
    if (!currentPassword) {
      setErr("Enter your current password to confirm changes.");
      return;
    }
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const { data } = await api.patch("/auth/me/credentials", {
        currentPassword,
        email: email.trim(),
        phone: phone.trim(),
        ...(newPassword ? { newPassword } : {}),
      });
      if (data?.user && typeof setUser === "function") {
        setUser((prev) => ({ ...(prev || {}), ...data.user }));
      }
      setMsg(data?.message || "Login details updated.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (error) {
      setErr(getErrorMessage(error, "Could not update login details."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="erp-card p-5 space-y-4 mt-4">
      <div>
        <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
          Update Login Email, Phone &amp; Password
        </h2>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Changes take effect immediately for password login and dual-channel OTPs. All updates are audit-logged.
        </p>
      </div>
      {msg && <div className="erp-alert erp-alert-success" role="status">{msg}</div>}
      {err && <div className="erp-alert erp-alert-danger" role="alert">{err}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>Login Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="erp-input w-full" required />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>WhatsApp Mobile Number</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile or +91..." className="erp-input w-full" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>Current Password *</label>
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="erp-input w-full" required />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>New Password (optional, min 8 chars)</label>
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Leave blank to keep current" className="erp-input w-full" />
        </div>
      </div>
      <button type="submit" disabled={saving} className="erp-btn erp-btn-primary">
        {saving ? "Saving..." : "Save Login Details"}
      </button>
    </form>
  );
}
