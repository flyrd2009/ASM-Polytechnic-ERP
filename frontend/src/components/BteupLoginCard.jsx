import { useAuth } from "../context/AuthContext";

const INSTITUTE_LOGIN_URL = "https://bteup.ac.in/webapp/Institutelogin.aspx";
const STUDENT_LOGIN_URL = "https://bteup.ac.in/Eseva/Outerpages/StudentAdminLogin.aspx";

export default function BteupLoginCard() {
  const { user } = useAuth() || {};
  const role = String(user?.role || "").trim().toLowerCase();

  const isInstituteRole = role === "admin" || role === "faculty";
  const isStudentRole = role === "student";
  if (!isInstituteRole && !isStudentRole) return null;

  const label = isInstituteRole ? "BTEUP Institute Login" : "BTEUP Student Login";
  const href = isInstituteRole ? INSTITUTE_LOGIN_URL : STUDENT_LOGIN_URL;
  const subtitle = isInstituteRole
    ? "Official BTEUP portal for Admin and Faculty"
    : "Official BTEUP eSeva portal for Students";

  return (
    <div
      className="erp-card p-4 flex flex-wrap items-center justify-between gap-3"
      style={{ background: "var(--glass-bg-strong)", border: "1px solid var(--glass-border)" }}
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          {label}
        </div>
        <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          {subtitle}
        </div>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="erp-btn erp-btn-primary erp-btn-sm inline-flex items-center gap-1.5 shrink-0"
      >
        <span>{label}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      </a>
    </div>
  );
}
