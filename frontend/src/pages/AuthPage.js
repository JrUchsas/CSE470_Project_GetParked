import React, { useState } from 'react';
import { LuUser, LuMail, LuPhone, LuLock } from 'react-icons/lu';
import GetParkedLogo from '../assets/getparked-logo.png';
import { signupUser, loginUser } from '../services/api';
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
  const [isLoginView, setIsLoginView] = useState(true);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  const { name, email, contact, password } = formData;

  const unlockField = (e) => {
    e.currentTarget.readOnly = false;
    if (!fieldsUnlocked) {
      setFieldsUnlocked(true);
    }
  };

  const handleToggleMode = () => {
    setIsLoginView((prev) => !prev);
    setFormData(EMPTY_FORM);
    setShowPassword(false);
    setError('');
    setFieldsUnlocked(false);
  };

  const onChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isLoginView) {
        const data = await loginUser({ email, password });
        onLogin(data);
      } else {
        await signupUser({ name, email, contact, password });
        alert('Account created. Sign in to continue.');
        setIsLoginView(true);
        setFormData(EMPTY_FORM);
        setShowPassword(false);
        setFieldsUnlocked(false);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please try again.');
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
          <h2 className="auth-title">{isLoginView ? 'Sign in' : 'Create account'}</h2>
          <p className="auth-subtitle">
            {isLoginView
              ? 'Enter your credentials to access your parking dashboard'
              : 'Register a driver account to reserve parking bays'}
          </p>

          <form
            key={isLoginView ? 'login' : 'signup'}
            className="auth-form"
            onSubmit={onSubmit}
            autoComplete="off"
          >
            {!isLoginView && (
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

            {!isLoginView && (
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

            <div className="auth-field">
              <label className="auth-label" htmlFor={isLoginView ? 'login-password' : 'signup-password'}>
                <LuLock size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Password</span>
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
              <div className="auth-checkbox-row">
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
            </div>

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" disabled={loading} className="auth-btn">
              {loading ? 'Processing...' : isLoginView ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <div className="auth-switch">
            {isLoginView ? 'Need an account?' : 'Already have an account?'}
            <span onClick={handleToggleMode}>
              {isLoginView ? 'Create account' : 'Sign in'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
