import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import ASMPageTemplate, { ASMCard } from '../../components/ASMPageTemplate';

/**
 * ASM Change Password - Password management with strength indicator
 * Uses liquid glass design system
 */
export default function ASMChangePassword() {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Password strength calculation
  const getPasswordStrength = (password) => {
    if (!password) return { score: 0, label: '', color: 'var(--text-muted)', bg: 'var(--layer-vacuum-bg)', border: 'var(--layer-vacuum-border)' };

    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    const levels = [
      { label: 'Very Weak', color: 'var(--signal-fail)', bg: 'var(--signal-fail-bg)', border: 'var(--signal-fail-border)' },
      { label: 'Weak', color: 'var(--signal-fail)', bg: 'var(--signal-fail-bg)', border: 'var(--signal-fail-border)' },
      { label: 'Fair', color: 'var(--signal-warn)', bg: 'var(--signal-warn-bg)', border: 'var(--signal-warn-border)' },
      { label: 'Good', color: 'var(--signal-info)', bg: 'var(--signal-info-bg)', border: 'var(--signal-info-border)' },
      { label: 'Strong', color: 'var(--signal-pass)', bg: 'var(--signal-pass-bg)', border: 'var(--signal-pass-border)' },
      { label: 'Very Strong', color: 'var(--signal-pass)', bg: 'var(--signal-pass-bg)', border: 'var(--signal-pass-border)' },
    ];

    return levels[Math.min(score, levels.length - 1)];
  };

  const strength = getPasswordStrength(formData.newPassword);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }

    if (!formData.newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (formData.newPassword.length < 8) {
      newErrors.newPassword = 'Password must be at least 8 characters';
    } else if (!/[A-Z]/.test(formData.newPassword)) {
      newErrors.newPassword = 'Password must contain at least one uppercase letter';
    } else if (!/[a-z]/.test(formData.newPassword)) {
      newErrors.newPassword = 'Password must contain at least one lowercase letter';
    } else if (!/[0-9]/.test(formData.newPassword)) {
      newErrors.newPassword = 'Password must contain at least one number';
    } else if (!/[^A-Za-z0-9]/.test(formData.newPassword)) {
      newErrors.newPassword = 'Password must contain at least one special character';
    }

    if (formData.newPassword !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (formData.currentPassword && formData.currentPassword === formData.newPassword) {
      newErrors.newPassword = 'New password must be different from current password';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);
    setSuccess(false);

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));

      // In real app: await authAPI.changePassword(formData);
      setSuccess(true);
      setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      setErrors({ submit: 'Failed to change password. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const passwordRequirements = [
    { test: formData.newPassword.length >= 8, label: 'At least 8 characters' },
    { test: /[A-Z]/.test(formData.newPassword), label: 'One uppercase letter (A-Z)' },
    { test: /[a-z]/.test(formData.newPassword), label: 'One lowercase letter (a-z)' },
    { test: /[0-9]/.test(formData.newPassword), label: 'One number (0-9)' },
    { test: /[^A-Za-z0-9]/.test(formData.newPassword), label: 'One special character (!@#$%)' },
  ];

  return (
    <ASMPageTemplate
      title="Change Password"
      subtitle="Update your account password"
    >
      <div style={{ maxWidth: '560px', margin: '0 auto' }}>
        {/* Success State */}
        {success && (
          <ASMCard variant="glass" style={{ marginBottom: 'var(--space-6)', background: 'var(--signal-pass-bg)', border: '1px solid var(--signal-pass-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-4)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--signal-pass)', color: 'var(--signal-pass-bg)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <div>
                <h4 style={{ fontWeight: 600, color: 'var(--signal-pass-text)' }}>Password Changed Successfully</h4>
                <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--signal-pass-text)' }}>Your password has been updated. Please use your new password for future logins.</p>
              </div>
            </div>
          </ASMCard>
        )}

        {/* Change Password Form */}
        <ASMCard variant="coating" title="Change Password" subtitle="Enter your current password and set a new one">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }} noValidate>
            {/* Current Password */}
            <div>
              <label htmlFor="currentPassword" style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 500, marginBottom: 'var(--space-2)', color: 'var(--text-primary)' }}>
                Current Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrent ? 'text' : 'password'}
                  id="currentPassword"
                  name="currentPassword"
                  value={formData.currentPassword}
                  onChange={handleChange}
                  className="optical-input"
                  style={{ width: '100%' }}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  disabled={success}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  style={{
                    position: 'absolute',
                    right: 'var(--space-3)',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: 'var(--scale-sm)',
                    color: 'var(--text-muted)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                >
                  {showCurrent ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.currentPassword && (
                <p style={{ marginTop: 'var(--space-1)', fontSize: 'var(--scale-sm)', color: 'var(--signal-fail)' }}>{errors.currentPassword}</p>
              )}
            </div>

            {/* New Password */}
            <div>
              <label htmlFor="newPassword" style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 500, marginBottom: 'var(--space-2)', color: 'var(--text-primary)' }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNew ? 'text' : 'password'}
                  id="newPassword"
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleChange}
                  className="optical-input"
                  style={{ width: '100%' }}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  disabled={success}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  style={{
                    position: 'absolute',
                    right: 'var(--space-3)',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: 'var(--scale-sm)',
                    color: 'var(--text-muted)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                >
                  {showNew ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.newPassword && (
                <p style={{ marginTop: 'var(--space-1)', fontSize: 'var(--scale-sm)', color: 'var(--signal-fail)' }}>{errors.newPassword}</p>
              )}

              {/* Password Strength Indicator */}
              {formData.newPassword && (
                <div style={{ marginTop: 'var(--space-3)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>Password Strength</span>
                    <span style={{ fontSize: 'var(--scale-xs)', fontWeight: 600, padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', background: strength.bg, color: strength.color, border: `1px solid ${strength.border}` }}>
                      {strength.label}
                    </span>
                  </div>
                  <div style={{ height: '6px', borderRadius: '3px', overflow: 'hidden', background: 'var(--layer-coating-bg)' }}>
                    <div
                      style={{
                        height: '100%',
                        borderRadius: '3px',
                        transition: 'width 0.3s, background 0.3s',
                        width: `${strength.label === 'Very Weak' || strength.label === 'Weak' ? 20 :
                                strength.label === 'Fair' ? 40 :
                                strength.label === 'Good' ? 60 :
                                strength.label === 'Strong' ? 80 : 100}%`,
                        background: strength.color,
                      }}
                    />
                  </div>

                  {/* Requirements Checklist */}
                  <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    {passwordRequirements.map((req, index) => (
                      <li key={index} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--scale-xs)' }}>
                        <span
                          style={{
                            width: '16px', height: '16px', borderRadius: 'var(--radius-sm)', border: '1.5px solid',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                            borderColor: req.test ? 'var(--signal-pass)' : 'var(--layer-coating-border)',
                            background: req.test ? 'var(--signal-pass-bg)' : 'transparent',
                            color: req.test ? 'var(--signal-pass)' : 'var(--text-muted)',
                            transition: 'all 0.2s',
                          }}
                        >
                          {req.test && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                        </span>
                        <span style={{ color: req.test ? 'var(--signal-pass)' : 'var(--text-secondary)' }}>{req.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="confirmPassword" style={{ display: 'block', fontSize: 'var(--scale-sm)', fontWeight: 500, marginBottom: 'var(--space-2)', color: 'var(--text-primary)' }}>
                Confirm New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="optical-input"
                  style={{ width: '100%' }}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  disabled={success}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  style={{
                    position: 'absolute',
                    right: 'var(--space-3)',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: 'var(--scale-sm)',
                    color: 'var(--text-muted)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.confirmPassword && (
                <p style={{ marginTop: 'var(--space-1)', fontSize: 'var(--scale-sm)', color: 'var(--signal-fail)' }}>{errors.confirmPassword}</p>
              )}
            </div>

            {/* Submit Error */}
            {errors.submit && (
              <div style={{ padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', background: 'var(--signal-fail-bg)', border: '1px solid var(--signal-fail-border)' }}>
                <p style={{ fontSize: 'var(--scale-sm)', color: 'var(--signal-fail-text)' }}>{errors.submit}</p>
              </div>
            )}

            {/* Submit Button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--layer-coating-border)' }}>
              <button
                type="submit"
                disabled={loading || success}
                className="optical-btn optical-btn-primary"
                style={{ flex: 1 }}
              >
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-2)' }}>
                    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                    Updating...
                  </span>
                ) : (
                  'Change Password'
                )}
              </button>
              {!success && (
                <button
                  type="button"
                  onClick={() => {
                    setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    setErrors({});
                  }}
                  className="optical-btn optical-btn-coating"
                  disabled={loading}
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        </ASMCard>

        {/* Security Tips */}
        <ASMCard variant="coating" title="Password Security Tips" subtitle="Keep your account secure">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)' }}>
            <div style={{ padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--laser-primary-light)', color: 'var(--laser-primary)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                </div>
                <div>
                  <h5 style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Use Unique Passwords</h5>
                  <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>Don't reuse passwords from other sites or services.</p>
                </div>
              </div>
            </div>
            <div style={{ padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--laser-calibration-light)', color: 'var(--laser-calibration)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                </div>
                <div>
                  <h5 style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Enable 2FA</h5>
                  <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>Add an extra layer of security with two-factor authentication.</p>
                </div>
              </div>
            </div>
            <div style={{ padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--signal-pass-bg)', color: 'var(--signal-pass)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12V7H5"/><path d="M16 7l5 5-5 5"/></svg>
                </div>
                <div>
                  <h5 style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Update Regularly</h5>
                  <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>Change your password every 3-6 months for better security.</p>
                </div>
              </div>
            </div>
            <div style={{ padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', background: 'var(--layer-coating-bg)', border: '1px solid var(--layer-coating-border)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'var(--signal-warn-bg)', color: 'var(--signal-warn)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                </div>
                <div>
                  <h5 style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Don't Share</h5>
                  <p style={{ fontSize: 'var(--scale-sm)', marginTop: 'var(--space-1)', color: 'var(--text-secondary)' }}>Never share your password with anyone, including school staff.</p>
                </div>
              </div>
            </div>
          </div>
        </ASMCard>
      </div>
    </ASMPageTemplate>
  );
}