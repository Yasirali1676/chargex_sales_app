import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSessionUser } from '../../lib/apiClient';
import { useAuthViewModel } from '../../viewmodels/useAuthViewModel';
import ThemeToggle from '../components/ThemeToggle';

export default function LoginPage() {
  const navigate = useNavigate();
  const { handle_login } = useAuthViewModel();
  const url_params = new URLSearchParams(window.location.search);
  const login_error = url_params.get('error');
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (getSessionUser()) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleSignIn = async () => {
    setIsLoading(true);
    try {
      await handle_login();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-900 text-primary relative overflow-hidden flex items-center justify-center p-4 transition-colors duration-250 ease-premium">
      <div className="pointer-events-none absolute inset-0 dashboard-atmosphere" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 landing-hero-grid opacity-30" aria-hidden="true" />

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle compact />
      </div>

      <div
        className={`w-full max-w-md relative z-10 transition-all duration-700 ${
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center gap-3 mb-6">
            <img
              src="/chargex-x-icon.png"
              alt=""
              className="h-14 w-14 object-contain flex-shrink-0"
              draggable={false}
            />
            <div className="text-left leading-none">
              <p className="text-2xl font-bold tracking-tight text-content">
                Charge<span className="text-chargex-red">X</span>
              </p>
              <p className="mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase text-content-muted">
                Sales Portal
              </p>
              <span className="mt-1.5 block h-0.5 w-full rounded-full bg-chargex-red" />
            </div>
          </div>
          <p className="text-secondary text-sm">
            Battery sales &amp; partner management
          </p>
        </div>

        <div className="login-panel rounded-2xl p-8 relative overflow-hidden">
          <div className="login-panel-accent absolute top-0 left-8 right-8 h-0.5 rounded-full" />

          {login_error && (
            <div
              className="mb-6 px-4 py-3.5 rounded-xl text-sm flex items-start gap-3 animate-in border border-red-500/25 bg-red-500/10"
            >
              <svg className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-red-400">
                {login_error === 'callback_failed'
                  ? 'Authentication failed. Please try again.'
                  : 'Sign-in error. Please try again.'}
              </span>
            </div>
          )}

          <div className="text-center space-y-3 mb-8">
            <h2 className="text-lg font-semibold text-primary">
              Welcome back
            </h2>
            <p className="text-secondary text-sm leading-relaxed">
              Sign in with your VeevoTech OneID account to access the sales portal
            </p>
          </div>

          <button
            onClick={handleSignIn}
            disabled={isLoading}
            className="btn-primary w-full py-4 px-6 text-sm flex items-center justify-center gap-3 group"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <svg
                  className="w-5 h-5 opacity-90 group-hover:opacity-100 transition-opacity"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                </svg>
                <span>Sign in with OneID</span>
              </>
            )}
          </button>

          <div className="mt-6 text-center">
            <p className="text-muted text-xs">
              Admin access required. Your identity is verified through OneID.
            </p>
          </div>
        </div>

        <p className="text-center text-muted text-xs mt-8">
          ChargeX Sales Portal — Internal Use Only
        </p>
      </div>
    </div>
  );
}
