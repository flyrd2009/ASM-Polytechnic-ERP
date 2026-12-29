import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { THEME_MODES } from '../theme';

export default function ASMHeader({ onMenuClick, collapsed = false, onCollapseToggle }) {
  const { user, logout } = useAuth();
  const { mode, setMode, effectiveMode, themeModes: ctxThemeModes } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const userMenuRef = useRef(null);
  const themeMenuRef = useRef(null);

  const modes = ctxThemeModes || THEME_MODES;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target)) {
        setShowThemeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  const handleThemeChange = (newMode) => {
    setMode(newMode);
    setShowThemeMenu(false);
  };

  const getPageTitle = () => {
    const path = location.pathname;
    const pageTitles = {
      '/asm/dashboard': 'Dashboard',
      '/asm/homework': 'Homework',
      '/asm/attendance': 'Attendance',
      '/asm/performance': 'Performance',
      '/asm/remarks': 'Remarks',      '/asm/syllabus': 'Syllabus',
      '/asm/timetable': 'Timetable',
      '/asm/circulars': 'Circulars',
      '/asm/image-gallery': 'Image Gallery',
      '/asm/mailbox': 'Mailbox',
      '/asm/school-news': 'School News',
      '/asm/sms-history': 'SMS History',
      '/asm/apply-leave': 'Apply Leave',
      '/asm/leave-history': 'Leave History',
      '/asm/fees': 'Fees',
      '/asm/fee-receipts': 'Fee Receipts',
      '/asm/fee-breakdown': 'Fee Breakdown',
      '/asm/cafeteria': 'Cafeteria',
      '/asm/infirmary': 'Infirmary',
      '/asm/transport': 'Transport',
      '/asm/library': 'Library',
      '/asm/downloads': 'Downloads',
      '/asm/requests': 'Requests',
      '/profile': 'Profile',
      '/asm/family-details': 'Family Details',
      '/asm/guardian-details': 'Guardian Details',
      '/asm/school-details': 'School Details',
      '/asm/documents': 'Documents',
      '/asm/change-password': 'Change Password',
    };
    return pageTitles[path] || 'Student Portal';
  };

  const currentMode = modes.find((m) => m.id === effectiveMode) || modes[0];

  const headerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '72px',
    padding: '0 16px',
    paddingRight: '24px',
    gap: '16px',
  };

  const buttonStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    border: '1px solid transparent',
    background: 'transparent',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    transition: 'all var(--anim-fast)',
  };

  const dropdownStyle = {
    position: 'absolute',
    right: '0',
    top: 'calc(100% + 8px)',
    minWidth: '190px',
    background: 'var(--brand-card-bg)',
    border: '1px solid var(--glass-border)',
    borderRadius: '12px',
    boxShadow: 'var(--glass-shadow-modal)',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    overflow: 'hidden',
    zIndex: 50,
  };

  const dropdownItemStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    padding: '10px 14px',
    border: 'none',
    background: 'transparent',
    color: 'var(--text-secondary)',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background var(--anim-fast), color var(--anim-fast)',
    textAlign: 'left',
  };

  return (
    <div role="banner" style={headerStyle}>
      <div className="flex items-center gap-3 flex-shrink-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden"
          aria-label="Open menu"
          style={buttonStyle}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {!collapsed && (
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="ASM Polytechnic" className="h-7 w-auto" loading="lazy" decoding="async" />
            <span className="text-base font-semibold hidden sm:inline" style={{ color: 'var(--text-primary)' }}>
              ASM Polytechnic ERP
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center flex-1 min-w-0">
        <span className="text-base font-medium truncate" style={{ color: 'var(--text-primary)' }}>
          {getPageTitle()}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {collapsed && onCollapseToggle && (
          <button
            type="button"
            onClick={onCollapseToggle}
            className="hidden lg:flex"
            aria-label="Expand sidebar"
            style={buttonStyle}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        )}

        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setShowThemeMenu(!showThemeMenu)}
            aria-label="Theme settings"
            aria-expanded={showThemeMenu}
            aria-haspopup="true"
            style={buttonStyle}
          >
            <span className="text-lg" aria-hidden="true">{currentMode?.icon || '☀️'}</span>
          </button>
          {showThemeMenu && (
            <div style={dropdownStyle}>
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleThemeChange(m.id)}
                  style={dropdownItemStyle}
                >
                  <span aria-hidden="true" style={{ fontSize: '16px' }}>{m.icon}</span>
                  <span style={{ fontSize: '13px', fontWeight: mode === m.id ? 600 : 500, color: mode === m.id ? 'var(--brand-primary)' : 'inherit' }}>
                    {m.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setShowUserMenu(!showUserMenu)}
            aria-label="User menu"
            aria-expanded={showUserMenu}
            aria-haspopup="true"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '6px 10px',
              height: '40px',
              borderRadius: '10px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <div className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold" style={{ background: 'var(--brand-primary)', color: 'var(--text-on-primary)' }}>
              {user?.fullName?.charAt(0) || 'U'}
            </div>
            <span className="text-sm font-medium hidden md:inline" style={{ color: 'var(--text-primary)' }}>
              {user?.fullName || user?.email}
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {showUserMenu && (
            <div style={dropdownStyle}>
              <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--glass-border)', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                {user?.role} Portal
              </div>
              <button
                type="button"
                onClick={() => { navigate('/profile'); setShowUserMenu(false); }}
                style={dropdownItemStyle}
              >
                <span style={{ fontSize: '13px' }}>My Profile</span>
              </button>
              <button
                type="button"
                onClick={() => { navigate('/asm/change-password'); setShowUserMenu(false); }}
                style={dropdownItemStyle}
              >
                <span style={{ fontSize: '13px' }}>Change Password</span>
              </button>
              <button
                type="button"
                onClick={() => { navigate('/dashboard'); setShowUserMenu(false); }}
                style={dropdownItemStyle}
              >
                <span style={{ fontSize: '13px' }}>Main Dashboard</span>
              </button>
              <div style={{ height: '1px', background: 'var(--glass-border)', margin: '4px 0' }} />
              <button
                type="button"
                onClick={() => { handleLogout(); setShowUserMenu(false); }}
                style={{ ...dropdownItemStyle, color: 'var(--danger-text)' }}
              >
                <span style={{ fontSize: '13px' }}>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}