'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { api, login, saveSession } from '@/services/api';

declare global {
  interface Window {
    google?: any;
  }
}

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  nextPath?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AuthModal({
  open,
  initialMode = 'login',
  nextPath = null,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [method, setMethod] = useState<'email' | 'otp'>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Mobile OTP
  const [mobile, setMobile] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  // Providers
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSuccess(null);
    setOtpSent(false);
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    api<{ googleConfigured: boolean; googleClientId: string | null }>('/auth/providers')
      .then((res) => {
        const cid =
          res?.googleClientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || null;
        setGoogleClientId(cid);
        if (cid && !document.getElementById('gsi-client-script')) {
          const s = document.createElement('script');
          s.id = 'gsi-client-script';
          s.src = 'https://accounts.google.com/gsi/client';
          s.async = true;
          s.onload = () => setGoogleReady(true);
          document.body.appendChild(s);
        } else if (window.google?.accounts?.id) {
          setGoogleReady(true);
        }
      })
      .catch(() => setGoogleClientId(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || null));
  }, [open]);

  if (!open) return null;

  async function finishAuth(
    accessToken: string,
    user: any,
    refreshToken?: string,
    sessionExpiresAt?: string,
  ) {
    saveSession({ accessToken, refreshToken, user, sessionExpiresAt });
    setSuccess(`Welcome, ${user?.fullName || 'Student'}!`);
    onSuccess?.();

    if (user?.role === 'admin' || user?.role === 'super_admin') {
      window.location.href = nextPath || '/dashboard/admin/overview';
      return;
    }
    if (user?.role === 'teacher') {
      window.location.href = nextPath || '/dashboard/admin/upload-center';
      return;
    }
    if (nextPath) {
      window.location.href = nextPath;
      return;
    }
    try {
      const sel = await api<{ hasSelection: boolean }>('/exam-selection/me', {
        token: accessToken,
      });
      window.location.href = sel?.hasSelection ? '/dashboard' : '/select-exam';
    } catch {
      window.location.href = '/select-exam';
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const r = await login(email.trim(), password);
        await finishAuth(r.accessToken, r.user, r.refreshToken, r.sessionExpiresAt);
      } else {
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          setBusy(false);
          return;
        }
        const r: any = await api('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            password,
            mobile: mobile.trim() || undefined,
            platform: 'web',
          }),
        });
        await finishAuth(r.accessToken, r.user, r.refreshToken, r.sessionExpiresAt);
      }
    } catch (e: any) {
      setError(e?.message || 'Authentication failed. Please check your details.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await api('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobile: mobile.trim() }),
      });
      setOtpSent(true);
      setSuccess(`OTP requested for ${mobile.trim()}. Enter the 6-digit code.`);
    } catch (e: any) {
      setError(e?.message || 'Could not send OTP (check SMS provider configuration).');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r: any = await api('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          mobile: mobile.trim(),
          code: otpCode.trim(),
          fullName: fullName.trim() || undefined,
          platform: 'web',
        }),
      });
      await finishAuth(r.accessToken, r.user, r.refreshToken, r.sessionExpiresAt);
    } catch (e: any) {
      setError(e?.message || 'Invalid or expired OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleClick() {
    setError(null);
    if (!googleClientId) {
      setError(
        'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in Render backend env (and redeploy) to enable live Google login.',
      );
      return;
    }
    if (!window.google?.accounts?.id) {
      setError('Google Sign-In script is still loading. Please try again in a second.');
      return;
    }
    setBusy(true);
    try {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          try {
            const r: any = await api('/auth/oauth/google', {
              method: 'POST',
              body: JSON.stringify({
                idToken: response.credential,
                platform: 'web',
              }),
            });
            await finishAuth(r.accessToken, r.user, r.refreshToken, r.sessionExpiresAt);
          } catch (e: any) {
            setError(e?.message || 'Google login verification failed.');
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.prompt((notification: any) => {
        if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
          setBusy(false);
          // Render fallback button silently if One Tap is suppressed by browser
          const slot = document.getElementById('google-btn-slot');
          if (slot) {
            slot.innerHTML = '';
            window.google.accounts.id.renderButton(slot, {
              theme: 'outline',
              size: 'large',
              width: 340,
              text: 'continue_with',
            });
          }
        }
      });
    } catch (e: any) {
      setError(e?.message || 'Could not launch Google Sign-In.');
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Login to EngineersGuru' : 'Sign Up on EngineersGuru'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900 md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close popup"
          className="absolute right-4 top-4 z-10 rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Auth Form */}
        <div className="space-y-5 p-6 sm:p-8 md:col-span-7">
          <div className="flex items-center gap-2.5">
            <img src="/app-icon.png" alt="EngineersGuru" className="h-9 w-9 rounded-xl shadow-sm" />
            <span className="text-lg font-black text-secondary dark:text-white">EngineersGuru</span>
          </div>

          <div>
            <h2 className="text-2xl font-black text-secondary dark:text-white">
              {mode === 'login' ? 'Login to EngineersGuru' : 'Create Your Free Account'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Continue with Email, Mobile OTP or Google Account.
            </p>
          </div>

          {/* Method Switch */}
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => { setMethod('email'); setError(null); }}
              className={`flex-1 rounded-lg py-2 transition ${method === 'email' ? 'bg-white text-primary shadow-sm dark:bg-slate-900' : 'text-ink-muted'}`}
            >
              Email &amp; Password
            </button>
            <button
              type="button"
              onClick={() => { setMethod('otp'); setError(null); }}
              className={`flex-1 rounded-lg py-2 transition ${method === 'otp' ? 'bg-white text-primary shadow-sm dark:bg-slate-900' : 'text-ink-muted'}`}
            >
              Mobile OTP
            </button>
          </div>

          {method === 'email' ? (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' && (
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    required
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              {mode === 'signup' && (
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    placeholder="Mobile Number (optional)"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  type={showPw ? 'text' : 'password'}
                  placeholder={mode === 'signup' ? 'Password (min 8 chars)' : 'Password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-10 text-sm focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Toggle password"
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-ink"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login' ? 'Continue' : 'Create Account'}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          ) : !otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  placeholder="10-digit Mobile Number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Send OTP
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <p className="text-xs text-ink-muted">
                OTP requested on <strong>{mobile}</strong>{' '}
                <button type="button" onClick={() => setOtpSent(false)} className="font-bold text-primary underline">
                  Change
                </button>
              </p>
              <input
                placeholder="Your Full Name (for new account)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                required
                placeholder="Enter 6-digit OTP"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm tracking-widest dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify &amp; Continue
              </button>
            </form>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* OR Divider + Google Button */}
          <div className="relative flex items-center justify-center">
            <span className="w-full border-t border-slate-200 dark:border-slate-700" />
            <span className="absolute bg-white px-3 text-[11px] font-bold text-slate-400 dark:bg-slate-900">OR</span>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleClick}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path fill="#4285F4" d="M23.7 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.6c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z" />
              <path fill="#FBBC05" d="M5.2 14.3a7.1 7.1 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.6l4 3.1c1-2.9 3.6-4.9 6.8-4.9z" />
            </svg>
            <span>Continue with Google</span>
          </button>
          <div id="google-btn-slot" className="flex justify-center" />

          <p className="text-center text-xs text-ink-muted">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button type="button" onClick={() => { setMode('signup'); setError(null); }} className="font-bold text-primary hover:underline">
                  Sign Up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => { setMode('login'); setError(null); }} className="font-bold text-primary hover:underline">
                  Login
                </button>
              </>
            )}
          </p>
        </div>

        {/* Right Original EngineersGuru Promo Panel */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0B1120] via-secondary to-primary-dark p-7 text-white md:col-span-5 md:flex">
          <div className="space-y-4">
            <img src="/app-icon.png" alt="EngineersGuru App" className="h-14 w-14 rounded-2xl shadow-xl ring-2 ring-white/20" />
            <div>
              <h3 className="text-xl font-black leading-snug">
                Prepare Anytime, Anywhere with EngineersGuru
              </h3>
              <p className="mt-1 text-xs text-indigo-200">
                One account synced across Website, Android &amp; iOS.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2 text-[11px] font-semibold">
              {[
                '41+ Govt. & Engg Exams',
                'MCQ, MSQ & NAT Tests',
                'Live & Recorded Classes',
                'PYQs, Notes & Pass',
              ].map((txt) => (
                <div key={txt} className="rounded-xl border border-white/15 bg-white/10 p-2.5 backdrop-blur-sm">
                  {txt}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-white/15 pt-4">
            <p className="flex items-center gap-1.5 text-[11px] text-indigo-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Secure JWT auth · Zero card details stored
            </p>
            <Link
              href="/pass"
              onClick={onClose}
              className="inline-flex w-full items-center justify-center rounded-xl bg-white py-2.5 text-xs font-extrabold text-secondary hover:bg-indigo-50"
            >
              Explore EngineersGuru Pass →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
