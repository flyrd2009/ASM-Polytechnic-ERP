import { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useGlassTheme } from "../context/GlassThemeContext";
import { BrandPrismLogo, AsmLogoFull, Icon } from "./GlassIcons";

const STORAGE_KEY = "asm_erp_sidebar_collapsed_groups";

export const NAV_GROUPS_BY_ROLE = {
  admin: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/performance", label: "Analytics", icon: "pie" },        { to: "/fees", label: "Fees & Accounts", icon: "wallet" },
        { to: "/finance", label: "Finance Suite", icon: "wallet" },
        { to: "/admin/security", label: "Settings", icon: "settings" },
        { to: "/admin/audit-logs", label: "Audit Logs", icon: "shield" },
      ],
    },
    {
      id: "administration",
      title: "Administration",
      items: [
        { to: "/admin/users", label: "Users & Staff", icon: "users" },
        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "Leaves", icon: "leave" },
      ],
    },
    {
      id: "academics",
      title: "Academics",
      items: [
        { to: "/attendance", label: "Attendance", icon: "checkSquare" },
        { to: "/homework", label: "Homework", icon: "book" },
        { to: "/syllabus", label: "Syllabus", icon: "syllabus" },
        { to: "/subjects", label: "Subjects", icon: "graduation" },
        { to: "/timetable", label: "Timetable", icon: "calendar" },        { to: "https://bteup.ac.in/webapp/Institutelogin.aspx", label: "BTEUP Institute Login", icon: "external", external: true , hideForFaculty: true },
        { to: "/results", label: "Results", icon: "award" },
        { to: "/library", label: "Library", icon: "library" },
      ],
    },
    {
      id: "campus",
      title: "Campus",
      items: [
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
      ],
    },
  ],
  faculty: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/performance", label: "Performance", icon: "pie" },        { to: "/attendance", label: "Attendance", icon: "checkSquare" },
      ],
    },
    {
      id: "academics",
      title: "Academics",
      items: [
        { to: "/homework", label: "Homework", icon: "book" },
        { to: "/syllabus", label: "Syllabus", icon: "syllabus" },
        { to: "/subjects", label: "Subjects", icon: "graduation" },
        { to: "/timetable", label: "Timetable", icon: "calendar" },        { to: "https://bteup.ac.in/webapp/Institutelogin.aspx", label: "BTEUP Institute Login", icon: "external", external: true , hideForFaculty: true },
        { to: "/results", label: "Results", icon: "award" },
        { to: "/library", label: "Library", icon: "library" },
      ],
    },
    {
      id: "campus",
      title: "Campus & Profile",
      items: [
        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  accounts: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/fees", label: "Fees & Ledger", icon: "wallet" },
        { to: "/finance", label: "Finance Suite", icon: "wallet" },
        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
      ],
    },
    {
      id: "campus",
      title: "Campus",
      items: [
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  library: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/library", label: "Digital Library", icon: "library" },
        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
      ],
    },
    {
      id: "campus",
      title: "Campus",
      items: [
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  parent: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Parent Portal", icon: "dashboard" },
        { to: "/parent-portal", label: "Child Overview", icon: "users" },
        { to: "/fees", label: "Fee Status", icon: "wallet" },
      ],
    },
    {
      id: "academics",
      title: "Academics",
      items: [
        { to: "/my-attendance", label: "Attendance", icon: "checkSquare" },
        { to: "/homework", label: "Homework", icon: "book" },
        { to: "/syllabus", label: "Syllabus", icon: "syllabus" },
        { to: "/subjects", label: "Subjects", icon: "graduation" },
        { to: "/timetable", label: "Timetable", icon: "calendar" },
        { to: "/results", label: "Results", icon: "award" },
        { to: "/performance", label: "Performance", icon: "pie" },        { to: "/library", label: "Library", icon: "library" },
      ],
    },
    {
      id: "campus",
      title: "Campus",
      items: [
        { to: "/leaves", label: "Child Leaves", icon: "leave" },
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  director: [
    {
      id: "core",
      title: "Executive",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/performance", label: "Analytics", icon: "pie" },        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "Leaves", icon: "leave" },
        { to: "/messages", label: "Messages", icon: "notice" },
      ],
    },
    {
      id: "academics",
      title: "Academics & Campus",
      items: [
        { to: "/subjects", label: "Subjects", icon: "graduation" },
        { to: "/syllabus", label: "Syllabus", icon: "syllabus" },
        { to: "/timetable", label: "Timetable", icon: "calendar" },
        { to: "/results", label: "Results", icon: "award" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  admissions: [
    {
      id: "core",
      title: "Admission Cell",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/students", label: "Admissions & Students", icon: "graduation" },
        { to: "/messages", label: "Messages", icon: "notice" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  img: [
    {
      id: "core",
      title: "IMG Cell",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/messages", label: "Messages", icon: "notice" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/students", label: "Students", icon: "graduation" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  tp_cell: [
    {
      id: "core",
      title: "T&P Cell",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/students", label: "Placement Directory", icon: "graduation" },
        { to: "/performance", label: "Performance", icon: "pie" },        { to: "/messages", label: "Messages", icon: "notice" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/leaves", label: "My Leaves", icon: "leave" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
  student: [
    {
      id: "core",
      title: "Core",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { to: "/performance", label: "Performance", icon: "pie" },        { to: "/fees", label: "My Fees", icon: "wallet" },
      ],
    },
    {
      id: "academics",
      title: "Academics",
      items: [
        { to: "/my-attendance", label: "Attendance", icon: "checkSquare" },
        { to: "/homework", label: "Homework", icon: "book" },
        { to: "/syllabus", label: "Syllabus", icon: "syllabus" },
        { to: "/subjects", label: "Subjects", icon: "graduation" },
        { to: "/timetable", label: "Timetable", icon: "calendar" },        { to: "https://bteup.ac.in/Eseva/Outerpages/StudentAdminLogin.aspx", label: "BTEUP Student Login", icon: "external", external: true },
        { to: "/results", label: "Results", icon: "award" },
        { to: "/library", label: "Library", icon: "library" },
      ],
    },
    {
      id: "campus",
      title: "Campus",
      items: [
        { to: "/leaves", label: "Apply Leave", icon: "leave" },
        { to: "/calendar", label: "Calendar", icon: "calendar" },
        { to: "/gallery", label: "Gallery", icon: "gallery" },
        { to: "/notices", label: "Notices & Requests", icon: "notice" },
        { to: "/profile", label: "Profile", icon: "user" },
      ],
    },
  ],
};

function readCollapsedState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function ASMSidebar({ isOpen = false, onClose }) {
  const auth = useAuth() || {};
  const user = auth.user;
  const { theme, toggleRail } = useGlassTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const role = String(user?.role || "student").toLowerCase();
  const isHod = role === "faculty" && String(user?.subRole || "").toLowerCase() === "hod";
  const baseGroups = NAV_GROUPS_BY_ROLE[role] || NAV_GROUPS_BY_ROLE.student;
  const groups = isHod
    ? [{ id: "hod_roster", title: "Branch Control", items: [{ to: "/hod/roster", label: "Branch Roster (HOD)", icon: "users" }] }, ...baseGroups.map((g) => ({
        ...g,
        items: g.items.map((item) => {
          if (item.to === "/subjects") return { ...item, label: "Subjects & Dept (HOD)" };
          if (item.to === "/timetable") return { ...item, label: "Timetable (HOD)" };
          if (item.to === "/syllabus") return { ...item, label: "Syllabus (HOD)" };
          if (item.to === "/leaves") return { ...item, label: "Branch Leaves (HOD)" };
          return item;
        }),
      }))]
    : baseGroups;
  const [collapsedGroups, setCollapsedGroups] = useState(readCollapsedState);

  // On mobile drawer show full labels for readability; on desktop honour user's rail toggle
  const showExpanded = theme.railExpanded || isOpen;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsedGroups));
    } catch {
      // ignore storage errors
    }
  }, [collapsedGroups]);

  async function handleLogout() {
    try {
      await auth.logout?.();
    } catch {
      // ignore
    }
    navigate("/login", { replace: true });
  }

  return (
    <aside
      className={`erp-sidebar glass-rail ${showExpanded ? "expanded" : ""} ${isOpen ? "open" : ""}`}
      aria-label="Primary Sidebar Navigation"
    >
      {/* Top Prism Emblem + Expand/Collapse toggle */}
      <div className="px-3 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleRail}
          className="flex items-center min-w-0 cursor-pointer bg-transparent border-0 p-0"
          title={showExpanded ? "Collapse to Icon Rail" : "Expand Sidebar"}
          style={{ marginLeft: showExpanded ? 2 : "auto", marginRight: showExpanded ? 0 : "auto" }}
        >
          {showExpanded ? (
            <AsmLogoFull height={44} className="max-w-[174px]" />
          ) : (
            <BrandPrismLogo size={44} />
          )}
        </button>

        {showExpanded && (
          <button
            type="button"
            onClick={() => {
              if (isOpen) onClose?.();
              else toggleRail();
            }}
            className="glass-icon-btn w-7 h-7 shrink-0"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <Icon name={isOpen ? "x" : "chevronLeft"} size={14} />
          </button>
        )}
      </div>

      {/* Nav Icons / Labels */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2 space-y-2.5 erp-sidebar-nav">
        {groups.map((group, gIdx) => {
          const isGroupCollapsed = Boolean(collapsedGroups[group.id]) && showExpanded;
          const isCore = group.id === "core";

          return (
            <div key={group.id} className="space-y-1">
              {gIdx > 0 && !showExpanded && (
                <div className="mx-3 my-2 h-px" style={{ background: "rgba(var(--glass-primary-rgb), 0.16)" }} />
              )}
              {showExpanded && !isCore && (
                <button
                  type="button"
                  onClick={() => setCollapsedGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                  className="w-full px-2.5 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider bg-transparent border-0 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  <span>{group.title}</span>
                  <span>{isGroupCollapsed ? "+" : "\u2212"}</span>
                </button>
              )}

              {(!isGroupCollapsed || isCore || !showExpanded) &&
                group.items.map((item) => {
                  if (item.external || /^https?:\/\//i.test(item.to)) {
                    return (
                      <a
                        key={item.to}
                        href={item.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onClose?.()}
                        title={item.label}
                        aria-label={item.label}
                        className="glass-rail-item"
                      >
                        <Icon name={item.icon} size={20} className="shrink-0" />
                        {showExpanded && <span className="truncate">{item.label}</span>}
                      </a>
                    );
                  }
                  const isActive =
                    location.pathname === item.to ||
                    (item.to !== "/dashboard" && location.pathname.startsWith(`${item.to}/`));
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => onClose?.()}
                      title={item.label}
                      aria-label={item.label}
                      className={`glass-rail-item ${isActive ? "active" : ""}`}
                    >
                      <Icon name={item.icon} size={20} active={isActive} className="shrink-0" />
                      {showExpanded && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
            </div>
          );
        })}
      </nav>

      {/* Bottom pinned logout icon matching screenshot */}
      <div className="px-2.5 pt-2 pb-4 shrink-0 border-t" style={{ borderColor: "rgba(var(--glass-primary-rgb), 0.12)" }}>
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          aria-label="Sign Out"
          className="glass-rail-item w-full bg-transparent border-0 cursor-pointer"
        >
          <Icon name="logout" size={20} className="shrink-0" />
          {showExpanded && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}