import React, { useState } from 'react';
import {
  LogIn,
  UserPlus,
  ArrowLeft,
  Eye,
  EyeOff,
  Sun,
  Moon,
  AlertCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { loginRequest, registerRequest } from '../../services/authService';
import { socketService } from '../../services/socketService';

export const AuthPages: React.FC = () => {
  const {
    authRoute,
    navigateTo,
    setAuthSession,
    isTimerLocked,
    theme,
    toggleTheme,
    showGrid,
  } = useCanvasStore();

  const isRegister = authRoute === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (authRoute !== 'login' && authRoute !== 'register') return null;

  const switchMode = (target: 'login' | 'register') => {
    setError(null);
    navigateTo(target);
  };

  const fillDemoAccount = () => {
    setEmail('demo@collabspace.app');
    setPassword('demo1234');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (isRegister) {
      if (name.trim().length < 2) {
        setError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const response = isRegister
        ? await registerRequest(name.trim(), trimmedEmail, password)
        : await loginRequest(trimmedEmail, password);

      setAuthSession(response.token, response.user);
      socketService.authenticate(response.token, response.user.name);
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const bgGrid = showGrid
    ? {
        backgroundImage: `radial-gradient(var(--grid-dot) 1.5px, transparent 1.5px)`,
        backgroundSize: '24px 24px',
      }
    : {};

  return (
    <div className="auth-page-shell" style={bgGrid}>
      <div className="auth-ambient-glow" aria-hidden="true" />

      {/* Top Navigation Chrome */}
      <div className="auth-top-nav">
        <button
          type="button"
          className="auth-back-btn glass-panel"
          onClick={() => navigateTo('board')}
        >
          <ArrowLeft size={15} />
          <span>Back to Board</span>
        </button>

        <button
          type="button"
          className="dock-tool-btn glass-panel"
          style={{ width: '36px', height: '36px' }}
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      {/* Main Centered Auth Card */}
      <div className="auth-card glass-panel">
        {/* Brand Header */}
        <div className="auth-brand-row">
          <div className="auth-brand-logo-wrap">
            <img
              src="/collabspace-logo-full.png"
              alt="CollabSpace — Brainstorm, Sketch, Collaborate"
              className="auth-brand-logo-img"
            />
          </div>
        </div>

        <h1 className="auth-heading">
          {isRegister ? 'Create Free Account' : 'Welcome Back'}
        </h1>
        <p className="auth-subheading">
          {isRegister
            ? 'Sign up to remove the 1-hour guest limit and edit endlessly.'
            : 'Sign in to continue editing your whiteboard without time limits.'}
        </p>

        {/* Notice Banner if Redirected due to 1-Hour Expiration */}
        {isTimerLocked && (
          <div className="auth-lock-notice">
            <Clock size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              Your <strong>1-hour free meeting limit</strong> ended. Sign in or register below to unlock editing right where you left off.
            </span>
          </div>
        )}

        {/* Mode Switcher Tabs (Login Page vs Register Page) */}
        <div className="auth-tab-switcher">
          <button
            type="button"
            className={`auth-tab-btn ${!isRegister ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            <LogIn size={14} />
            <span>Log In</span>
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${isRegister ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            <UserPlus size={14} />
            <span>Sign Up</span>
          </button>
        </div>

        {/* Form Error */}
        {error && (
          <div className="auth-error-alert" role="alert">
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <div className="auth-field">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Johnson"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <div className="auth-password-wrap">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 6 characters' : 'Enter your password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
              />
              <button
                type="button"
                className="auth-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {isRegister && (
            <div className="auth-field">
              <label htmlFor="auth-confirm">Confirm Password</label>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat your password"
                autoComplete="new-password"
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isSubmitting}
          >
            {isRegister ? <UserPlus size={16} /> : <LogIn size={16} />}
            <span>
              {isSubmitting
                ? isRegister
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isRegister
                ? 'Create Free Account & Unlock'
                : 'Sign In & Continue Editing'}
            </span>
          </button>
        </form>

        {/* Demo Quick Fill on Login Page */}
        {!isRegister && (
          <div className="auth-demo-box">
            <div className="auth-demo-info">
              <ShieldCheck size={14} style={{ color: '#10b981', flexShrink: 0 }} />
              <span>Quick Test Account: <code>demo@collabspace.app</code></span>
            </div>
            <button
              type="button"
              className="auth-demo-fill-btn"
              onClick={fillDemoAccount}
            >
              Auto-Fill Demo
            </button>
          </div>
        )}

        <div className="auth-footer-switch">
          {isRegister ? (
            <>
              <span>Already have an account?</span>
              <button type="button" onClick={() => switchMode('login')}>
                Sign In
              </button>
            </>
          ) : (
            <>
              <span>New to CollabSpace?</span>
              <button type="button" onClick={() => switchMode('register')}>
                Create Free Account
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
