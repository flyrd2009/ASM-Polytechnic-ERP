import { useState, memo, useCallback } from "react";

const EyeIcon = memo(() => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
));

const EyeOffIcon = memo(() => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 11 7 11 7a13.16 13.16 0 0 1-4.19 4.71M6.61 6.61A13.19 13.19 0 0 0 1 12s4 7 11 7a10.44 10.44 0 0 0 5.39-1.61" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
));

// Drop-in replacement for <input type="password">. Handles the show/hide
// eye toggle itself so every password field in the app looks and behaves
// identically. Any other <input> prop (value, onChange, required,
// autoComplete, placeholder, etc.) passes straight through.
export default memo(function PasswordInput({
  className = "",
  error,
  showCapsLockWarning,
  label,
  required,
  autoComplete,
  maxLength,
  onKeyUp,
  onKeyDown,
  ...props
}) {
  const [visible, setVisible] = useState(false);

  const handleToggle = useCallback(() => setVisible((v) => !v), []);

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    border: `1.5px solid ${error ? 'var(--danger-text)' : 'var(--input-border)'}`,
    borderRadius: '10px',
    fontSize: '14px',
    lineHeight: '1.5',
    outline: 'none',
    background: error ? 'var(--danger-bg)' : 'var(--input-bg)',
    color: 'var(--text-primary)',
    transition: 'border-color 0.12s ease, box-shadow 0.12s ease, background 0.12s ease',
    boxShadow: error ? '0 0 0 3px rgba(var(--brand-primary-rgb), 0.12)' : 'none',
  };

  const labelStyle = {
    display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px', letterSpacing: '0.01em'
  };

  const errorStyle = {
    display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '12px', color: 'var(--danger-text)'
  };

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="erp-label" style={labelStyle}>
          {label}
          {required && <span style={{ color: 'var(--danger-text)', marginLeft: '2px' }}>*</span>}
        </label>
      )}
      <div style={{ position: 'relative' }}>
        <input
          {...props}
          type={visible ? "text" : "password"}
          style={inputStyle}
          className="glass-input"
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={!!error}
          onKeyUp={onKeyUp}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          onClick={handleToggle}
          tabIndex={-1}
          aria-label={visible ? "Hide password" : "Show password"}
          style={{
            position: 'absolute',
            right: '10px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)',
            background: 'none',
            border: 'none',
            padding: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'color 0.12s ease',
          }}
          onMouseEnter={(e) => { e.target.style.color = 'var(--text-secondary)'; }}
          onMouseLeave={(e) => { e.target.style.color = 'var(--text-muted)'; }}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {showCapsLockWarning && (
        <p style={{ fontSize: '11px', color: 'var(--warning-text)', marginTop: '4px', marginLeft: '4px' }}>Caps Lock is on.</p>
      )}
      {error && (
        <div role="alert" style={errorStyle}>
          <span style={{ fontSize: '11px' }}>⚠</span>
          {error}
        </div>
      )}
    </div>
  );
});