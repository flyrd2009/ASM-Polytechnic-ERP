import { consumeLastWorkRoute } from '../hooks/useAutoDraft';
import AccessCodeLoginPanel from '../components/AccessCodeLoginPanel';
import React, { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/apiError';
import AuthLayout, { AuthCard, AuthAlert, AuthInput, AuthButton, AuthTabs, AuthStepper } from '../components/AuthLayout';
import PasswordInput from '../components/PasswordInput';
import QrLoginPanel from '../components/QrLoginPanel';
import OtpLoginPanel from '../components/OtpLoginPanel';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [method, setMethod] = useState('password'); // password | code | qr
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(() => new URLSearchParams(window.location.search).get('loginId') || '');
  const [password, setPassword] = useState('');
  const submittingRef = useRef(false);

  const methodTabs = [
    { value: 'password', label: 'Password' },
    { value: 'code', label: 'Login via OTP' },
    { value: 'qr', label: 'Login with QR' },
    { value: 'access', label: 'Access Code' },
  ];

  const handleMethodChange = (val) => {
    setMethod(val);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError('');
    setLoading(true);
    try {
      const data = await login(userId.trim(), password);
      if (data?.forcePasswordReset && data?.userId) {
        navigate('/reset-password', {
          replace: true,
          state: { userId: data.userId, message: data.message },
        });
        return;
      }
      let pendingQr = '';
      try { pendingQr = sessionStorage.getItem('asm_pending_qr_token') || ''; } catch {}
      const returnTo = consumeLastWorkRoute(data?.user?.loginId);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = getErrorMessage(err, 'Invalid credentials. Please try again.');
      if (msg) setError(msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title='Welcome Back!'
      subtitle='Please enter your details to access the ERP portal'
      showBackLink={false}
    >
      <AuthCard>
        <AuthTabs
          tabs={methodTabs}
          activeTab={method}
          onChange={handleMethodChange}
          className='mb-6'
        />

        {method === 'qr' && (
          <>
            <AuthStepper steps={['QR', 'Scan']} currentStep={2} />
            <QrLoginPanel onBack={() => setMethod('password')} />
          </>
        )}

        {method === 'access' && (
          <AccessCodeLoginPanel onBack={() => setMethod('password')} />
        )}

        {method === 'code' && (
          <OtpLoginPanel onBack={() => setMethod('password')} />
        )}

        {method === 'password' && (
          <>
            <AuthStepper steps={['Sign In']} currentStep={1} />
            {error && <AuthAlert type='danger' className='mb-6'>{error}</AuthAlert>}
            <form onSubmit={handleSubmit} className='space-y-6' noValidate>
              <div>
                <label htmlFor='userId' className='block text-sm font-medium mb-1.5' style={{ color: 'var(--text-secondary)' }}>
                  Email ID / Enrollment No. / Employee ID
                </label>
                <AuthInput
                  id='userId'
                  type='text'
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder='Enter Email ID, Enrollment No., or Employee ID'
                  required
                  autoComplete='username'
                  disabled={loading}
                />
              </div>
              <div>
                <label htmlFor='password' className='block text-sm font-medium mb-1.5' style={{ color: 'var(--text-secondary)' }}>
                  Password
                </label>
                <PasswordInput
                  id='password'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder='Enter your password'
                  required
                  autoComplete='current-password'
                  disabled={loading}
                />
              </div>

              <AuthButton type='submit' loading={loading} className='mt-2'>
                Sign In
              </AuthButton>

              <div className='flex items-center justify-end gap-2 flex-wrap'>
                <Link to='/forgot-password' className='text-sm font-medium' style={{ color: 'var(--text-secondary)' }}>
                  Forgot password?
                </Link>
              </div>
            </form>
          </>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
