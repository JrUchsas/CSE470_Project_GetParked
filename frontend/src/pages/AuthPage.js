import React, { useState } from 'react';
import { LuUser, LuMail, LuPhone, LuLock } from 'react-icons/lu';
import GetParkedLogo from '../assets/getparked-logo.png';
import { signupUser, loginUser, forgotPassword, resetPassword } from '../services/api';
import '../styles/custom-auth.css';

const SAMPLE_BAYS = [
  { code: 'A-01', status: 'available', label: 'Car' },
  { code: 'A-02', status: 'reserved', label: 'SUV' },
  { code: 'B-04', status: 'available', label: 'Bike' },
  { code: 'C-02', status: 'occupied', label: 'Van' },
];

const EMPTY_FORM = {
  name: '',
  email: '',
  contact: '',
  password: '',
};

const AuthPage = ({ onLogin }) => {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup' | 'forgot' | 'reset'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [resetToken, setResetToken] = useState('');
  const [issuedDemoToken, setIssuedDemoToken] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  const isLoginView = authMode === 'login';
  const isSignupView = authMode === 'signup';
  const { name, email, contact, password } = formData;

  const unlockField = (e) => {
    e.currentTarget.readOnly = false;
    if (!fieldsUnlocked) {
      setFieldsUnlocked(true);
    }
  };

  const switchMode = (nextMode) => {
    setAuthMode(nextMode);
    if (nextMode === 'login' || nextMode === 'signup') {
      setFormData(EMPTY_FORM);
      setResetToken('');
      setIssuedDemoToken('');
    }
    setShowPassword(false);
    setError('');
    setStatusMessage('');
    setFieldsUnlocked(false);
  };

  const handleToggleMode = () => {
    switchMode(isLoginView ? 'signup' : 'login');
  };

  const onChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setStatusMessage('');
    try {
      if (authMode === 'login') {
        const data = await loginUser({ email, password });
        onLogin(data);
      } else if (authMode === 'signup') {
        await signupUser({ name, email, contact, password });
        alert('Account created. Sign in to continue.');
        switchMode('login');
      } else if (authMode === 'forgot') {
        const res = await forgotPassword(email);
        setStatusMessage(res.message || 'Reset code generated.');
        if (res.resetToken) {
          setIssuedDemoToken(res.resetToken);
          setResetToken(res.resetToken);
        }
        setAuthMode('reset');
      } else if (authMode === 'reset') {
        const res = await resetPassword({
          email,
          token: resetToken,
          newPassword: password,
        });
        switchMode('login');
        setStatusMessage(res.message || 'Password reset successfully. Sign in below.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-shell">
        <div className="auth-preview-pane">
          <div className="auth-brand-row">
            <div className="auth-brand-mark">
              <img src={GetParkedLogo} alt="GetParked" />
            </div>
            <span className="auth-brand-name">GetParked</span>
          </div>

          <div className="auth-hero-copy">
            <h1>Reserve bays, check in at the gate, and settle fees in one ledger</h1>
            <p>
              See real-time bay availability by vehicle type, check in within your reservation window,
              share unused slots with other drivers, and download itemized invoices.
            </p>
          </div>

          <div className="auth-bay-preview">
            <div className="auth-bay-preview-header">
              <span>Deck overview</span>
              <span className="font-mono tabular-nums">4 bays</span>
            </div>
            <div className="auth-bay-preview-rows">
              {SAMPLE_BAYS.map((bay) => (
                <div key={bay.code} className="auth-bay-preview-item">
                  <span className="bay-plate">
                    <span className={`bay-dot ${bay.status}`} />
                    <span>{bay.code}</span>
                  </span>
                  <span className="auth-bay-preview-meta">{bay.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="auth-card">
          <h2 className="auth-title">
            {authMode === 'login'
              ? 'Sign in'
              : authMode === 'signup'
              ? 'Create account'
              : authMode === 'forgot'
              ? 'Recover password'
              : 'Reset password'}
          </h2>
          <p className="auth-subtitle">
            {authMode === 'login'
              ? 'Enter your credentials to access your parking dashboard'
              : authMode === 'signup'
              ? 'Register a driver account to reserve parking bays'
              : authMode === 'forgot'
              ? 'Enter your email to generate a 15-minute reset code'
              : 'Enter the reset code and choose a new password'}
          </p>

          <form
            key={authMode}
            className="auth-form"
            onSubmit={onSubmit}
            autoComplete="off"
          >
            {isSignupView && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="signup-name">
                  <LuUser size={15} strokeWidth={1.5} className="ui-icon" />
                  <span>Full name</span>
                </label>
                <input
                  id="signup-name"
                  type="text"
                  name="name"
                  value={name}
                  onChange={onChange}
                  autoComplete="off"
                  readOnly={!fieldsUnlocked}
                  onFocus={unlockField}
                  onMouseDown={unlockField}
                  required
                  className="auth-input"
                />
              </div>
            )}

            <div className="auth-field">
              <label className="auth-label" htmlFor={isLoginView ? 'login-email' : 'signup-email'}>
                <LuMail size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Email</span>
              </label>
              <input
                id={isLoginView ? 'login-email' : 'signup-email'}
                type="email"
                name="email"
                value={email}
                onChange={onChange}
                autoComplete="off"
                readOnly={!fieldsUnlocked}
                onFocus={unlockField}
                onMouseDown={unlockField}
                required
                className="auth-input"
              />
            </div>

            {isSignupView && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="signup-contact">
                  <LuPhone size={15} strokeWidth={1.5} className="ui-icon" />
                  <span>Contact number</span>
                </label>
                <input
                  id="signup-contact"
                  type="text"
                  name="contact"
                  value={contact}
                  onChange={onChange}
                  autoComplete="off"
                  readOnly={!fieldsUnlocked}
                  onFocus={unlockField}
                  onMouseDown={unlockField}
                  className="auth-input"
                />
              </div>
            )}

            {authMode === 'reset' && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="reset-code">
                  <LuLock size={15} strokeWidth={1.5} className="ui-icon" />
                  <span>Reset code</span>
                </label>
                <input
                  id="reset-code"
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  required
                  className="auth-input font-mono"
                  placeholder="Enter 8-character reset code"
                />
                {issuedDemoToken && (
                  <span style={{ fontSize: '12px', color: 'var(--accent)', marginTop: 4 }}>
                    Local/demo reset code: <strong className="font-mono">{issuedDemoToken}</strong>
                  </span>
                )}
              </div>
            )}

            {authMode !== 'forgot' && (
              <div className="auth-field">
                <label className="auth-label" htmlFor={isLoginView ? 'login-password' : 'signup-password'}>
                  <LuLock size={15} strokeWidth={1.5} className="ui-icon" />
                  <span>{authMode === 'reset' ? 'New password' : 'Password'}</span>
                </label>
                <input
                  id={isLoginView ? 'login-password' : 'signup-password'}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={onChange}
                  autoComplete="new-password"
                  readOnly={!fieldsUnlocked}
                  onFocus={unlockField}
                  onMouseDown={unlockField}
                  required
                  className="auth-input"
                />
                <div className="auth-checkbox-row" style={{ justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      id="showPassword"
                      checked={showPassword}
                      onChange={() => setShowPassword((prev) => !prev)}
                    />
                    <label htmlFor="showPassword" className="auth-checkbox-label">
                      Show password
                    </label>
                  </div>
                  {isLoginView && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent)',
                        fontSize: '12.5px',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
              </div>
            )}

            {statusMessage && (
              <p style={{ color: 'var(--status-available)', fontSize: '13px', margin: 0 }}>
                {statusMessage}
              </p>
            )}

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={loading} className="auth-btn">
              {loading
                ? 'Processing...'
                : authMode === 'login'
                ? 'Sign in'
                : authMode === 'signup'
                ? 'Create account'
                : authMode === 'forgot'
                ? 'Generate reset code'
                : 'Reset password'}
            </button>
          </form>

          <div className="auth-switch">
            {authMode === 'forgot' || authMode === 'reset' ? (
              <>
                Remembered your password?
                <span onClick={() => switchMode('login')}>Back to sign in</span>
              </>
            ) : (
              <>
                {isLoginView ? 'Need an account?' : 'Already have an account?'}
                <span onClick={handleToggleMode}>
                  {isLoginView ? 'Create account' : 'Sign in'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
