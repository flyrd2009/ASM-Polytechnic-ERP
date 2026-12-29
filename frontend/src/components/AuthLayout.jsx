import { Fragment, memo, useMemo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme, hexToRgb } from '../context/ThemeContext';

export const ThemeToggle = memo(function ThemeToggle({ className = '', size = 'md' }) {
  const { mode, setMode, effectiveMode, themeModes } = useTheme();

  const sizes = useMemo(() => ({
    sm: { btn: 'p-1.5', icon: 'w-4 h-4', text: 'hidden' },
    md: { btn: 'p-2', icon: 'w-5 h-5', text: 'hidden sm:inline' },
    lg: { btn: 'p-3', icon: 'w-6 h-6', text: 'inline' },
  }), []);

  const s = sizes[size] || sizes.md;
  const currentMode = themeModes.find((m) => m.id === effectiveMode) || themeModes[0];

  const buttonStyle = useMemo(() => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: size === 'sm' ? '6px 10px' : size === 'lg' ? '12px 16px' : '8px 12px',
    fontSize: size === 'sm' ? '12px' : size === 'lg' ? '15px' : '14px',
    fontWeight: 500,
    borderRadius: '10px',
    border: '1px solid var(--glass-border)',
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(16px) saturate(180%)',
    WebkitBackdropFilter: 'blur(16px) saturate(180%)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    boxShadow: 'var(--glass-shadow)',
  }), [size]);

  const handleClick = () => {
    const modes = ['light', 'dark', 'system'];
    const currentIndex = modes.indexOf(mode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setMode(nextMode);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={className}
      style={buttonStyle}
      aria-label={'Current: ' + currentMode.name + '. Click to change.'}
      title={'Current: ' + currentMode.name + '. Click to change.'}
    >
      <span className={s.icon} aria-hidden="true">{currentMode.icon}</span>
      <span className={s.text}>{currentMode.name}</span>
    </button>
  );
});

export default function AuthLayout({
  children,
  title,
  subtitle,
  logo = '/asm-logo-full.png',
  className = '',
  showBackLink,
  backHref = '/login',
  backLabel = 'Back to login',
}) {
  const { theme, effectiveMode } = useTheme();
  const isDark = String(effectiveMode || '').toLowerCase() === 'dark';
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div
      className={'asm-login-shell min-h-screen w-full flex flex-col items-center justify-center font-sans ' + className}
      style={{
        minHeight: '100vh',
        background: 'var(--brand-page-bg)',
        position: 'relative',
      }}
    >
      <div
        className={`asm-login-backdrop-fix fixed inset-0 pointer-events-none ${isDark ? "asm-auth-dark-fix" : ""}`}
        style={{ background: 'var(--brand-page-bg)' }}
      >
        <div
          className="absolute top-0 left-0 right-0 h-1"
          style={{
            background: 'linear-gradient(90deg, transparent, var(--brand-primary), transparent)',
            opacity: 0.35,
          }}
        />
      </div>

      <div className="asm-login-stage relative z-10 w-full px-4 py-3 flex items-center justify-center md:min-h-screen">
        <div
          className="asm-login-card-wrap w-full max-w-md mx-auto"
          style={{
            opacity: mounted ? 1 : 0,
            transform: mounted ? 'translateY(0)' : 'translateY(16px)',
            transition: 'opacity 0.4s ease-out, transform 0.4s ease-out',
          }}
        >
          <div
            className="asm-login-card relative"
            style={{
              background: isDark ? 'rgba(15, 23, 42, 0.78)' : 'var(--glass-bg-strong)',
            color: isDark ? '#f1f5f9' : 'var(--text-primary)',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.14)' : '1px solid rgba(255, 255, 255, 0.5)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                borderRadius: '16px',
              boxShadow: 'var(--glass-shadow)',
              padding: '16px 22px', maxHeight: '94vh', overflowY: 'auto',
            }}
          >
            <div style={{ position: 'absolute', top: '16px', right: '16px', zIndex: 10 }}>
              <ThemeToggle size="sm" />
            </div>

            <div className="flex flex-col items-center text-center mb-3">
              <div className="mb-2">
                <img
                  src={logo}
                  alt="ASM Polytechnic"
                  className="h-16 sm:h-[70px] w-auto max-w-[290px] sm:max-w-[330px] px-3 py-1.5 rounded-xl bg-white/95 shadow-sm mx-auto object-contain"
                  decoding="async"
                  style={{ filter: 'drop-shadow(0 4px 16px rgba(' + hexToRgb(theme.brandPrimary) + ', 0.2))' }}
                />
              </div>
              {title && (
                <h1 className="text-2xl font-semibold tracking-tight mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-sm max-w-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {subtitle}
                </p>
              )}
            </div>

            <div className="relative">{children}</div>

            {showBackLink && (
              <div className="text-center mt-8 pt-6" style={{ borderTop: '1px solid var(--glass-border)' }}>
                <Link
                  to={backHref}
                  className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 12H5M12 19l-7-7 7-7" />
                  </svg>
                  {backLabel}
                </Link>
              </div>
            )}
          </div>

          <style>{`
            .asm-social-btn {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              width: 28px;
              height: 28px;
              border-radius: 9999px;
              transition: transform 0.18s ease, background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
            }
            .asm-social-btn:hover {
              transform: scale(1.12);
              color: #ffffff !important;
              border-color: transparent !important;
            }
            .asm-social-btn--fb:hover { background: #1877F2 !important; }
            .asm-social-btn--ig:hover { background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%) !important; }
            .asm-social-btn--yt:hover { background: #FF0000 !important; }
            .asm-social-btn--li:hover { background: #0A66C2 !important; }
          `}</style>

          <div className="flex justify-center mt-2.5">
            <div
              className="asm-bottom-center-bar inline-flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-1.5 rounded-full text-xs"
              style={{
                background: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.80)',
                backdropFilter: 'blur(18px) saturate(180%)',
                WebkitBackdropFilter: 'blur(18px) saturate(180%)',
                border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid rgba(15, 23, 42, 0.12)',
                boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.35)' : '0 8px 24px rgba(15, 23, 42, 0.10)',
                color: isDark ? '#e2e8f0' : 'var(--text-secondary)',
              }}
            >
              <span className="font-medium whitespace-nowrap">
                ASM Polytechnic ERP &copy; {new Date().getFullYear()}
              </span>
              <span
                aria-hidden="true"
                className="h-4 w-px"
                style={{ background: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.18)' }}
              />
              <div className="flex items-center gap-1.5">
                <a
                  href="https://facebook.com/asmpolytechnic.mathura"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ASM Polytechnic on Facebook"
                  title="Facebook"
                  className="asm-social-btn asm-social-btn--fb"
                  style={{
                    background: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.06)',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.20)' : '1px solid rgba(15, 23, 42, 0.14)',
                    color: isDark ? '#f8fafc' : '#1e293b',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.2-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.1H7.7v3h2.5V21h3.3z" />
                  </svg>
                </a>

                <a
                  href="https://instagram.com/asm.polytechnic"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ASM Polytechnic on Instagram"
                  title="Instagram"
                  className="asm-social-btn asm-social-btn--ig"
                  style={{
                    background: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.06)',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.20)' : '1px solid rgba(15, 23, 42, 0.14)',
                    color: isDark ? '#f8fafc' : '#1e293b',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
                  </svg>
                </a>

                <a
                  href="https://www.youtube.com/@ASMPolytechnic"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ASM Polytechnic on YouTube"
                  title="YouTube"
                  className="asm-social-btn asm-social-btn--yt"
                  style={{
                    background: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.06)',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.20)' : '1px solid rgba(15, 23, 42, 0.14)',
                    color: isDark ? '#f8fafc' : '#1e293b',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z" />
                  </svg>
                </a>

                <a
                  href="https://www.linkedin.com/in/asm-polytechnic-7460102b0?utm_source=share_via&utm_content=profile&utm_medium=member_android"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ASM Polytechnic on LinkedIn"
                  title="LinkedIn"
                  className="asm-social-btn asm-social-btn--li"
                  style={{
                    background: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.06)',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.20)' : '1px solid rgba(15, 23, 42, 0.14)',
                    color: isDark ? '#f8fafc' : '#1e293b',
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M6.9 8.5v9.6H3.8V8.5h3.1zm.2-2.9c0 .9-.7 1.6-1.7 1.6S3.7 6.5 3.7 5.6 4.4 4 5.4 4s1.7.7 1.7 1.6zM20.2 12.6v5.5h-3.1v-5.1c0-1.3-.5-2.2-1.6-2.2-.9 0-1.4.6-1.7 1.2-.1.2-.1.5-.1.8v5.3h-3.1s0-8.6 0-9.6h3.1v1.4c.4-.6 1.2-1.6 2.9-1.6 2.1 0 3.6 1.4 3.6 4.3z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div
        className="asm-college-info-card mt-2 mb-4 md:mt-0 md:mb-0 md:fixed md:left-4 md:bottom-4 z-30 w-[calc(100%-2rem)] max-w-xs md:w-auto md:max-w-[270px] lg:max-w-[300px] p-3 rounded-2xl text-xs"
        style={{
          background: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.80)',
          backdropFilter: 'blur(18px) saturate(180%)',
          WebkitBackdropFilter: 'blur(18px) saturate(180%)',
          border: isDark ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid rgba(15, 23, 42, 0.12)',
          boxShadow: isDark ? '0 8px 24px rgba(0, 0, 0, 0.35)' : '0 8px 24px rgba(15, 23, 42, 0.10)',
          color: isDark ? '#cbd5e1' : 'var(--text-secondary)',
        }}
      >
        <div className="space-y-1 text-left">
          <div className="font-semibold text-[13px]" style={{ color: isDark ? '#f8fafc' : 'var(--text-primary)' }}>
            ASM Polytechnic (Estd.: 2017)
          </div>
          <div>Near BSACET Mathura</div>
          <div>
            Developer:{' '}
            <a
              href="https://github.com/dharam200620025-dot/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline decoration-dotted underline-offset-2 hover:opacity-80 transition-opacity"
              style={{ color: isDark ? '#93c5fd' : 'var(--brand-primary)' }}
            >
              DHARMENDRA
            </a>
            ,{' '}
            <a
              href="https://github.com/flyrd2009"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline decoration-dotted underline-offset-2 hover:opacity-80 transition-opacity"
              style={{ color: isDark ? '#93c5fd' : 'var(--brand-primary)' }}
            >
              @flyrd2009
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export const AuthCard = memo(function AuthCard({ children, className = '' }) {
  return (
    <div
      className={className}
      style={{
        background: 'var(--glass-bg)',
        backdropFilter: 'blur(16px) saturate(180%)',
        WebkitBackdropFilter: 'blur(16px) saturate(180%)',
        border: '1px solid var(--glass-border)',
        borderRadius: '12px',
        boxShadow: 'var(--glass-shadow)',
        padding: '20px',
      }}
    >
      {children}
    </div>
  );
});

export const AuthAlert = memo(function AuthAlert({ type = 'info', children, className = '' }) {
  const styles = useMemo(() => ({
    info: { bg: 'var(--info-bg)', border: 'var(--info-border)', color: 'var(--info-text)' },
    success: { bg: 'var(--success-bg)', border: 'var(--success-border)', color: 'var(--success-text)' },
    warning: { bg: 'var(--warning-bg)', border: 'var(--warning-border)', color: 'var(--warning-text)' },
    danger: { bg: 'var(--danger-bg)', border: 'var(--danger-border)', color: 'var(--danger-text)' },
  }), []);

  const style = styles[type] || styles.info;

  const iconMap = {
    info: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>,
    success: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>,
    warning: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>,
    danger: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>,
  };

  return (
    <div
      className={className}
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '10px',
        padding: '12px 14px',
        borderRadius: '10px',
        background: style.bg,
        border: '1px solid ' + style.border,
        color: style.color,
        fontSize: '13px',
        lineHeight: '1.5',
      }}
    >
      {iconMap[type]}
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
});

export const AuthInput = memo(function AuthInput({
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  required,
  autoComplete,
  disabled,
  className = '',
  error,
  label,
  leftIcon,
  rightIcon,
  ...props
}) {
  const inputStyle = useMemo(() => ({
    width: '100%',
    height: '44px',
    padding: leftIcon ? '0 14px 0 42px' : rightIcon ? '0 42px 0 14px' : '0 14px',
    fontSize: '14px',
    fontWeight: 500,
    color: 'var(--text-primary)',
    background: 'var(--input-bg)',
    border: '1.5px solid ' + (error ? 'var(--danger-text)' : 'var(--input-border)'),
    borderRadius: '10px',
    outline: 'none',
    transition: 'all 0.15s ease',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  }), [leftIcon, rightIcon, error]);

  const wrapperStyle = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  };

  const iconStyle = {
    position: 'absolute',
    color: 'var(--text-muted)',
    pointerEvents: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </label>
      )}
      <div style={wrapperStyle}>
        {leftIcon && <span style={{ ...iconStyle, left: '12px' }}>{leftIcon}</span>}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          disabled={disabled}
          className={'glass-input ' + className}
          style={inputStyle}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? id + '-error' : undefined}
          {...props}
        />
        {rightIcon && <span style={{ ...iconStyle, right: '12px' }}>{rightIcon}</span>}
      </div>
      {error && (
        <p id={id + '-error'} className="mt-1 text-xs" style={{ color: 'var(--danger-text)' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export const AuthButton = memo(function AuthButton({
  children,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  onClick,
  type = 'button',
  className = '',
  fullWidth = true,
  ...props
}) {
  const variants = useMemo(() => ({
    primary: {
      bg: 'var(--brand-primary)',
      color: 'var(--text-on-primary)',
      border: 'none',
      shadow: '0 2px 8px rgba(var(--brand-primary-rgb), 0.3)',
    },
    secondary: {
      bg: 'var(--glass-bg-strong)',
      color: 'var(--text-primary)',
      border: '1px solid var(--glass-border)',
      shadow: 'var(--glass-shadow)',
    },
    ghost: {
      bg: 'transparent',
      color: 'var(--text-secondary)',
      border: '1px solid transparent',
      shadow: 'none',
    },
    danger: {
      bg: 'var(--danger-text)',
      color: 'var(--text-on-primary)',
      border: 'none',
      shadow: '0 2px 8px rgba(var(--danger-rgb), 0.3)',
    },
    outline: {
      bg: 'transparent',
      color: 'var(--brand-primary)',
      border: '1px solid var(--brand-primary)',
      shadow: 'none',
    },
  }), []);

  const sizes = useMemo(() => ({
    sm: { padding: '8px 14px', fontSize: '12px', borderRadius: '8px', gap: '6px' },
    md: { padding: '11px 18px', fontSize: '14px', borderRadius: '10px', gap: '8px' },
    lg: { padding: '12px 22px', fontSize: '15px', borderRadius: '10px', gap: '8px' },
  }), []);

  const v = variants[variant] || variants.primary;
  const s = sizes[size] || sizes.md;

  const buttonStyle = useMemo(() => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s.gap,
    padding: s.padding,
    fontSize: s.fontSize,
    fontWeight: 600,
    lineHeight: '1.4',
    borderRadius: s.borderRadius,
    border: v.border,
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    transition: 'all 0.15s ease',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    background: v.bg,
    color: v.color,
    boxShadow: v.shadow,
    opacity: disabled || loading ? 0.6 : 1,
    width: fullWidth ? '100%' : 'auto',
  }), [v, s, disabled, loading, fullWidth]);

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={className}
      aria-busy={loading}
      style={buttonStyle}
      {...props}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <span className="btn-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} aria-hidden="true" />
          <span>Please wait...</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
});

export const AuthTabs = memo(function AuthTabs({
  tabs = [],
  activeTab,
  onChange,
  className = '',
}) {
  const tabsStyle = useMemo(() => ({
    display: 'flex',
    gap: '4px',
    padding: '4px',
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(16px) saturate(180%)',
    WebkitBackdropFilter: 'blur(16px) saturate(180%)',
    borderRadius: '10px',
    border: '1px solid var(--glass-border)',
  }), []);

  const validTabs = Array.isArray(tabs)
    ? tabs.filter(
        (tab) =>
          tab !== null &&
          typeof tab === 'object' &&
          tab.value !== undefined &&
          tab.value !== null
      )
    : [];

  const getTabStyle = (tab) => {
    const isActive = activeTab === tab.value;
    return {
      flex: 1,
      fontSize: '13px',
      fontWeight: isActive ? 600 : 500,
      color: isActive ? 'var(--brand-primary)' : 'var(--text-secondary)',
      borderRadius: '7px',
      cursor: 'pointer',
      transition: 'all 0.12s ease',
      background: isActive ? 'var(--glass-bg-strong)' : 'transparent',
      boxShadow: isActive ? 'var(--glass-shadow)' : 'none',
      border: 'none',
      padding: '8px 12px',
    };
  };

  return (
    <div
      className={className}
      role="tablist"
      aria-label="Login method"
      style={tabsStyle}
    >
      {validTabs.map((tab) => (
        <button
          key={String(tab.value)}
          role="tab"
          type="button"
          aria-selected={activeTab === tab.value}
          onClick={() => onChange?.(tab.value)}
          style={getTabStyle(tab)}
        >
          {tab.label ?? String(tab.value)}
        </button>
      ))}
    </div>
  );
});

export const AuthStepper = memo(function AuthStepper({
  steps = [],
  currentStep = 1,
  className = '',
}) {
  const validSteps = Array.isArray(steps) ? steps : [];

  const containerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    width: '100%',
    marginBottom: '16px',
  };

  return (
    <div
      className={className}
      style={containerStyle}
      role="progressbar"
      aria-valuenow={currentStep}
      aria-valuemin={1}
      aria-valuemax={Math.max(validSteps.length, 1)}
      aria-label={'Step ' + currentStep + ' of ' + validSteps.length}
    >
      {validSteps.map((step, index) => {
        const stepNumber = index + 1;
        const completed = stepNumber < currentStep;
        const active = stepNumber === currentStep;

        return (
          <Fragment key={stepNumber}>
            <div
              className="auth-stepper-dot"
              style={{
                width: active ? '20px' : '8px',
                height: '8px',
                borderRadius: '999px',
                background: completed || active ? 'var(--brand-primary)' : 'var(--glass-border)',
                transition: 'all 0.3s ease',
                flexShrink: 0,
              }}
            />
            {index < validSteps.length - 1 && (
              <div
                className="auth-stepper-line"
                style={{
                  flex: 1,
                  maxWidth: '32px',
                  height: '2px',
                  borderRadius: '999px',
                  background: completed ? 'var(--brand-primary)' : 'var(--glass-border)',
                  transition: 'all 0.3s ease',
                }}
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
});