import { Outlet, Navigate, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useMemo } from 'react';
import { ThemeToggle } from './AuthLayout';

export default function AppLayout() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const layoutStyle = useMemo(() => ({
    background: 'var(--brand-page-bg)',
    minHeight: '100vh',
  }), []);

  const sidebarStyle = useMemo(() => ({
    background: 'var(--brand-sidebar-bg)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    borderRight: '1px solid var(--glass-border)',
    boxShadow: 'var(--glass-shadow)',
    width: sidebarCollapsed ? '76px' : '260px',
    transition: 'width var(--anim-normal), transform var(--anim-normal)',
  }), [sidebarCollapsed]);

  const headerStyle = useMemo(() => ({
    background: 'var(--brand-header-bg-glass)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    borderBottom: '1px solid var(--glass-border)',
    boxShadow: 'var(--glass-shadow)',
    height: '72px',
  }), []);

  if (!loading && !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex" style={{ background: 'var(--brand-page-bg)' }}>
        <div className="flex-1 flex items-center justify-center">
          <div style={{ color: 'var(--text-muted)' }}>Loading...</div>
        </div>
      </div>
    );
  }

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: HomeIcon, roles: ['admin', 'faculty', 'teacher', 'student', 'parent', 'accounts', 'library'] },
    { name: 'Users', href: '/admin/users', icon: UsersIcon, roles: ['admin'] },
    { name: 'Students', href: '/students', icon: UsersIcon, roles: ['faculty', 'teacher'] },
    { name: 'Attendance', href: user?.role === 'student' ? '/my-attendance' : '/attendance/mark', icon: CalendarIcon, roles: ['admin', 'faculty', 'teacher', 'student'] },
    { name: 'Homework', href: '/homework', icon: BookIcon, roles: ['admin', 'faculty', 'teacher', 'student', 'parent'] },
    { name: 'Leaves', href: '/leaves', icon: ClipboardIcon, roles: ['admin', 'faculty', 'teacher', 'student'] },
    { name: 'Notices', href: '/notices', icon: BellIcon, roles: ['admin', 'faculty', 'teacher', 'student', 'parent', 'accounts', 'library'] },
    { name: 'Fees', href: '/fees', icon: CreditCardIcon, roles: ['admin', 'parent', 'student', 'accounts'] },
    { name: 'Security', href: '/admin/security-settings', icon: ClipboardIcon, roles: ['admin'] },
    { name: 'Profile', href: '/profile', icon: UserIcon, roles: ['admin', 'faculty', 'teacher', 'student', 'parent', 'accounts', 'library'] },
    { name: 'ASM Portal', href: '/asm/dashboard', icon: HomeIcon, roles: ['admin', 'teacher', 'student', 'parent'] },
  ];

  const filteredNav = navigation.filter((item) => item.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex" style={layoutStyle}>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
          style={{ background: 'var(--overlay-bg)', backdropFilter: 'blur(8px)' }}
        />
      )}

      <aside
        className={'fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 ease-out lg:translate-x-0 ' + (sidebarOpen ? 'translate-x-0' : '-translate-x-full')}
        aria-label="Sidebar navigation"
        style={sidebarStyle}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-[72px] px-4" style={{ borderBottom: '1px solid var(--glass-border)' }}>
            {!sidebarCollapsed && (
              <img src="/logo.png" alt="ASM Polytechnic" className="h-8 w-auto" loading="lazy" decoding="async" />
            )}
            <button
              type="button"
              className="hidden lg:flex p-2 rounded-lg transition-colors"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={{ color: 'var(--text-secondary)' }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sidebarCollapsed ? 'M11 19l-7-7 7-7m8 14l-7-7 7-7' : 'M13 5l7 7-7 7M5 5l7 7-7 7'} />
              </svg>
            </button>
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg transition-colors ml-auto"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              style={{ color: 'var(--text-secondary)' }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
            {filteredNav.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
                style={({ isActive }) => ({
                  background: isActive ? 'var(--info-bg)' : 'transparent',
                  color: isActive ? 'var(--info-text)' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--info-border)' : '1px solid transparent',
                })}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{item.name}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="p-3" style={{ borderTop: '1px solid var(--glass-border)' }}>
            {!sidebarCollapsed && (
              <div className="flex items-center gap-3 px-2 py-2 mb-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{user?.fullName || user?.email}</p>
                  <p className="text-xs capitalize truncate" style={{ color: 'var(--text-muted)' }}>{user?.role}</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors"
              style={{
                color: 'var(--danger-text)',
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              }}
            >
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              {!sidebarCollapsed && <span>Logout</span>}
            </button>
          </div>
        </div>
      </aside>

      <div className={`flex-1 flex flex-col min-w-0 app-content-offset ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <header className="sticky top-0 z-30" style={headerStyle}>
          <div className="flex items-center justify-between h-[72px] px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              aria-expanded={sidebarOpen}
              style={{ color: 'var(--text-secondary)' }}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div className="flex-1 lg:flex-none">
              <h1 className="text-lg font-semibold hidden sm:block" style={{ color: 'var(--text-primary)' }}>
                {filteredNav.find((item) => item.href === location.pathname)?.name || 'ASM Polytechnic ERP'}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <ThemeToggle size="md" />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function HomeIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>;
}
function UsersIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
}
function CalendarIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>;
}
function BookIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477 4.5 1.253" /></svg>;
}
function ClipboardIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>;
}
function BellIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>;
}
function CreditCardIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>;
}
function UserIcon({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
}