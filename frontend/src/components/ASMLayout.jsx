import { matchesSearchQuery } from "../utils/search";
import { useState, useEffect, useMemo, useRef } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useGlassTheme } from "../context/GlassThemeContext";
import { useTheme } from '../context/ThemeContext';
import ASMSidebar, { NAV_GROUPS_BY_ROLE } from "./ASMSidebar";
import ThemeCustomizer from "./ThemeCustomizer";
import Avatar from "./Avatar";
import { Icon, BrandPrismLogo } from "./GlassIcons";
import NotificationBell from "./NotificationBell";

const ROUTE_TITLES = {
  "/dashboard": "Management Dashboard",
  "/admin/users": "Users & Enrollment",
  "/admin/security": "Security & Settings",
  "/students": "Students Directory",
  "/parent-portal": "Parent Portal",
  "/attendance": "Attendance Management",
  "/my-attendance": "My Attendance",
  "/homework": "Homework & Assignments",
  "/syllabus": "Syllabus",
  "/performance": "Performance Analytics",  "/library": "Digital Library",
  "/leaves": "Leave Management",
  "/fees": "Fees & Finance Dashboard",
  "/calendar": "Academic Calendar",
  "/gallery": "Campus Gallery",
  "/notices": "Notices & Announcements",
  "/profile": "My Profile",
  "/sessions": "Active Sessions",
  "/change-password": "Change Password",
};

export default function ASMLayout() {
  const auth = useAuth() || {};
  const user = auth.user;
  const { theme, setCustomizerOpen, toggleMode } = useGlassTheme();
  const { setMode: setThemeMode } = useTheme();
    const handleSyncedToggle = () => {
    const root = document.documentElement;
    const isCurrentlyDark =
      root.getAttribute('data-theme') === 'dark' ||
      root.getAttribute('data-glass-mode') === 'dark' ||
      root.classList.contains('dark');
    const next = isCurrentlyDark ? 'light' : 'dark';

    // Update DOM immediately so it never gets stuck
    root.setAttribute('data-theme', next);
    root.setAttribute('data-theme-mode', next);
    root.setAttribute('data-glass-mode', next);
    root.classList.toggle('dark', next === 'dark');

    // Sync both React contexts
    try { toggleMode(); } catch {}
    try { if (setThemeMode) setThemeMode(next); } catch {}
  };
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notices, setNotices] = useState([]);

  const bellRef = useRef(null);
  const profileRef = useRef(null);

  const role = String(user?.role || "student").toLowerCase();
  const allNavItems = useMemo(() => {
    const groups = NAV_GROUPS_BY_ROLE[role] || NAV_GROUPS_BY_ROLE.student;
    return groups.flatMap((g) => g.items);
  }, [role]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allNavItems.slice(0, 6);
    return allNavItems.filter((item) => matchesSearchQuery([item.label, item.to, item.icon], searchQuery));
  }, [searchQuery, allNavItems]);

  const pageTitle = useMemo(() => {
    if (ROUTE_TITLES[location.pathname]) return ROUTE_TITLES[location.pathname];
    if (location.pathname.startsWith("/students/")) return "Student Profile";
    return "ASM Polytechnic ERP";
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    api.get("/notices")
      .then((res) => setNotices(Array.isArray(res.data?.notices) ? res.data.notices.slice(0, 5) : []))
      .catch(() => {});
  }, [user, location.pathname]);

  useEffect(() => {
    function handleOutside(e) {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function handleLogout() {
    setProfileOpen(false);
    try {
      await auth.logout?.();
    } catch {
      // ignore
    }
    navigate("/login", { replace: true });
  }

  return (
    <div className="glass-shell">
      {/* Dreamy blurred ambient pastel orbs */}
      {theme.showOrbs && (
        <div className="glass-orbs" aria-hidden="true">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
          <div className="glass-orb glass-orb-4" />
          <div className="glass-orb glass-orb-5" />
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          style={{ background: "rgba(15, 23, 42, 0.28)", backdropFilter: "blur(3px)" }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      <ASMSidebar isOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className={`glass-main-wrap ${theme.railExpanded ? "sidebar-expanded" : ""}`}>
        {/* Top Header matching Screenshot */}
        <header className="glass-topbar">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="glass-icon-btn lg:hidden shrink-0"
              aria-label="Open menu"
            >
              <Icon name="menu" size={18} />
            </button>
            <BrandPrismLogo size={32} className="lg:hidden" />
            <h1
              className="text-xl sm:text-2xl font-bold tracking-tight truncate"
              style={{ color: "var(--text-primary)" }}
            >
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-1 justify-end min-w-[200px]">
            {/* Frosted Pill Search */}
            <div className="relative hidden sm:block flex-1 max-w-[330px]">
              <div className="glass-search-pill">
                <Icon name="search" size={16} className="shrink-0 opacity-60" />
                <input id="erp-global-search" name="erpGlobalSearch"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchMatches[0]) {
                      navigate(searchMatches[0].to);
                      setSearchQuery("");
                      setSearchFocused(false);
                    }
                  }}
                  style={{ border: "none", outline: "none", boxShadow: "none", background: "transparent" }}
                  placeholder="Search..."
                  aria-label="Search modules"
                />
              </div>

              {searchFocused && (
                <div className="glass-popover absolute left-0 right-0 mt-2 p-2 z-40 max-h-64 overflow-y-auto">
                  {searchMatches.length === 0 ? (
                    <div className="text-xs px-3 py-2" style={{ color: "var(--text-muted)" }}>
                      No matching module found.
                    </div>
                  ) : (
                    searchMatches.map((item) => (
                      <button
                        key={item.to}
                        type="button"
                        onMouseDown={() => {
                          navigate(item.to);
                          setSearchQuery("");
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left border-0 bg-transparent cursor-pointer hover:bg-slate-500/10"
                        style={{ color: "var(--text-primary)" }}
                      >
                        <Icon name={item.icon} size={16} />
                        <span>{item.label}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Theme Studio Button */}
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="glass-icon-btn"
              title="Customize Theme & Colors"
              aria-label="Customize Theme"
            >
              <Icon name="palette" size={18} />
            </button>

            {/* Quick Light/Dark Toggle */}
            <button
              type="button"
              onClick={handleSyncedToggle}
              className="glass-icon-btn inline-flex"
              title={theme.mode === "dark" ? "Switch to Daylight Glass" : "Switch to Midnight Dark Glass"}
              aria-label="Toggle dark mode"
            >
              <Icon name={theme.mode === "dark" ? "sun" : "moon"} size={18} />
            </button>

            {/* Notification Bell */}
            <NotificationBell />

            {/* User Avatar Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-1.5 p-0.5 pr-1.5 rounded-full bg-transparent border-0 cursor-pointer"
                aria-label="Account menu"
              >
                <div className="ring-2 ring-white/80 rounded-full overflow-hidden">
                  <Avatar photoUrl={user?.photoUrl} name={user?.fullName || user?.loginId || "User"} size="w-9 h-9" text="text-xs" />
                </div>
                <Icon name="chevronDown" size={14} className="opacity-70" />
              </button>

              {profileOpen && (
                <div className="glass-popover absolute right-0 mt-2 w-52 p-2 z-40 space-y-0.5">
                  <div className="px-3 py-2 border-b mb-1" style={{ borderColor: "var(--glass-surface-border)" }}>
                    <div className="text-xs font-bold truncate" style={{ color: "var(--text-primary)" }}>{user?.fullName || user?.loginId}</div>
                    <div className="text-[10px] capitalize" style={{ color: "var(--text-muted)" }}>{role} · {user?.loginId}</div>
                  </div>
                  <Link to="/sessions" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>
                          Active Sessions
                        </Link>
                        <Link to="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>
                    <Icon name="user" size={15} /> My Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => { setProfileOpen(false); setCustomizerOpen(true); }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs bg-transparent border-0 cursor-pointer hover:bg-slate-500/10 text-left"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <Icon name="palette" size={15} /> Theme Customizer
                  </button>
                  <Link to="/change-password" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>
                    <Icon name="shield" size={15} /> Change Password
                  </Link>
                  <Link to="/qr-approve" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs hover:bg-slate-500/10 no-underline" style={{ color: "var(--text-primary)" }}>
                    <Icon name="checkSquare" size={15} /> Link Device (QR)
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs bg-transparent border-0 cursor-pointer hover:bg-red-500/10 text-left"
                    style={{ color: "var(--danger-text)" }}
                  >
                    <Icon name="logout" size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      <ThemeCustomizer />
    </div>
  );
}