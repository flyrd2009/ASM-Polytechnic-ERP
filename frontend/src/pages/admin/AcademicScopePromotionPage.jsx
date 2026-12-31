import React from "react";
import AcademicScopePromotionPanel from "../../components/AcademicScopePromotionPanel";

function readStoredToken() {
  try {
    return (
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      sessionStorage.getItem("accessToken") ||
      ""
    );
  } catch (_) {
    return "";
  }
}

export default function AcademicScopePromotionPage() {
  const apiBase = import.meta.env.VITE_API_BASE || "";
  const token = readStoredToken();

  return (
    <div className="space-y-4 p-4 md:p-6">
      <AcademicScopePromotionPanel
        apiBase={apiBase}
        token={token}
        session="2026-27"
      />
    </div>
  );
}
