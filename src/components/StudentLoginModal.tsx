import { useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ActiveSession,
  signInStudentWithId,
  signInTutorWithGoogle,
} from '../game/cloudService';
import { normalizeStudentCode } from '../game/accountValidation';
import { soundFx } from '../game/sound';

interface StudentLoginModalProps {
  open: boolean;
  initialTab?: 'student' | 'tutor';
  onClose: () => void;
  onAuthenticated: (session: ActiveSession) => void;
}

export function StudentLoginModal({
  open,
  initialTab = 'student',
  onClose,
  onAuthenticated,
}: StudentLoginModalProps) {
  const [tab, setTab] = useState<'student' | 'tutor'>(initialTab);
  const [studentId, setStudentId] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  if (!open) return null;

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const session = await signInStudentWithId(studentId, password);
      soundFx.playSuccess();
      setPassword('');
      onAuthenticated(session);
      onClose();
    } catch (err) {
      soundFx.playError();
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (msg === 'EMAIL_PASSWORD_DISABLED') {
        setError(
          'Student ID sign-in is not yet activated in Firebase Auth. Please ask your tutor to enable Email/Password sign-in via the Tutor Admin Panel.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTutorGoogleSignIn = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const session = await signInTutorWithGoogle();
      soundFx.playSuccess();
      onAuthenticated(session);
      onClose();
    } catch (err) {
      soundFx.playError();
      const msg = err instanceof Error ? err.message : 'Tutor Google Sign-In failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-login-title"
      data-testid="account-login-modal"
    >
      <div className="w-full max-w-md bg-[#121B28] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-[#152030] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2
                id="account-login-title"
                className="font-display text-base font-bold text-slate-100 leading-tight"
              >
                Classroom Account Sign-In
              </h2>
              <p className="text-[11px] text-slate-400">
                Zero-PII pre-issued Student IDs · Cloud progress sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            aria-label="Close sign-in modal"
            className="w-8 h-8 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role Switcher */}
        <div className="px-5 pt-4">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B111A] border border-slate-800"
            role="tablist"
            aria-label="Sign-In Role"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'student'}
              onClick={() => {
                soundFx.playClick();
                setTab('student');
                setError('');
              }}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'student'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Student ID Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'tutor'}
              onClick={() => {
                soundFx.playClick();
                setTab('tutor');
                setError('');
              }}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'tutor'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Tutor Admin (Google)
            </button>
          </div>
        </div>

        <div className="p-5">
          {tab === 'student' ? (
            <form onSubmit={handleStudentSubmit} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#0D1624] border border-slate-800 text-xs text-slate-300 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Enter the <strong className="text-slate-100">pre-issued Student ID</strong> and
                  password from your tutor. Your account opens straight into your assigned Year 1 or
                  Year 2 portal, and on first sign-in you will set your own private password.
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-id-input"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Student ID
                </label>
                <input
                  id="student-id-input"
                  type="text"
                  autoComplete="username"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setError('');
                  }}
                  onBlur={() => setStudentId((prev) => normalizeStudentCode(prev))}
                  placeholder="e.g. Y1CYBER-01 or Y2CYBER-01"
                  className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-password-input"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="student-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Temporary or personal password"
                    className="w-full rounded-lg bg-[#0B111A] border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                data-testid="student-signin-submit"
                className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{loading ? 'Signing in...' : 'Sign In with Student ID'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#0D1624] border border-slate-800 space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <div className="font-semibold text-amber-300">Tutor Admin Portal</div>
                <p>
                  Sign in with your authorised Google tutor account to batch-generate pre-issued
                  Student IDs, download CSV credential slips, reset forgotten passwords, inspect
                  written exam dossiers, and purge cohort data for UK GDPR compliance.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-lg p-3"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleTutorGoogleSignIn}
                data-testid="tutor-google-signin-btn"
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Opening Google Sign-In...' : 'Sign In as Tutor with Google'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
