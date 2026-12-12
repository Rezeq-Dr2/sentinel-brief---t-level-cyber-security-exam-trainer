import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import {
  completeFirstLoginPasswordChange,
  StudentAccountRecord,
} from '../game/cloudService';
import { validateNewStudentPassword } from '../game/accountValidation';
import { soundFx } from '../game/sound';

interface ForcePasswordChangeModalProps {
  account: StudentAccountRecord;
  tempPasswordUsed?: string;
  onComplete: (updatedAccount: StudentAccountRecord) => void;
  onSignOut: () => void;
}

export function ForcePasswordChangeModal({
  account,
  tempPasswordUsed,
  onComplete,
  onSignOut,
}: ForcePasswordChangeModalProps) {
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPwd, setShowPwd] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const validation = validateNewStudentPassword({
    newPassword,
    confirmPassword,
    currentTempPassword: tempPasswordUsed,
    studentId: account.studentId,
  });

  const checks = [
    {
      label: 'At least 10 characters (NCSC recommends 3 random words)',
      met: newPassword.length >= 10,
    },
    {
      label: 'Does not contain your Student ID',
      met:
        newPassword.length > 0 &&
        !newPassword.toLowerCase().includes(account.studentId.toLowerCase()),
    },
    {
      label: 'Different from your temporary password',
      met: newPassword.length > 0 && (!tempPasswordUsed || newPassword !== tempPasswordUsed),
    },
    {
      label: 'Both password fields match',
      met: newPassword.length > 0 && newPassword === confirmPassword,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!validation.valid) {
      setError(validation.errors[0]);
      soundFx.playError();
      return;
    }

    setError('');
    setSaving(true);
    try {
      const updated = await completeFirstLoginPasswordChange(account, newPassword);
      soundFx.playDeployControl();
      onComplete(updated);
    } catch (err) {
      soundFx.playError();
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update password. Try signing in again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/92 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pwd-title"
      data-testid="force-password-change-modal"
    >
      <div className="w-full max-w-lg bg-[#121B28] border border-amber-500/50 rounded-xl shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-800 bg-[#172131] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <LockKeyhole className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                Mandatory First-Login IAM Security Step
              </div>
              <h2
                id="force-pwd-title"
                className="font-display text-lg font-bold text-slate-100 leading-tight"
              >
                Change Your Temporary Password
              </h2>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold text-sky-300 bg-[#0B111A] border border-slate-700 px-2.5 py-1 rounded-md">
            {account.studentId}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 rounded-lg bg-amber-950/25 border border-amber-600/40 text-xs text-amber-100 leading-relaxed flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Security Reminder:</strong> Replace your
              tutor-issued temporary password before starting.{' '}
              <strong className="underline">Never reuse your real college network password.</strong>{' '}
              Try 3 random words (e.g., <span className="font-mono">copper-kettle-glacier</span>).
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-student-pwd" className="block text-xs font-semibold text-slate-200">
              New Personal Password
            </label>
            <div className="relative">
              <input
                id="new-student-pwd"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError('');
                }}
                placeholder="Enter at least 10 characters (3 random words)"
                className="w-full rounded-lg bg-[#0B111A] border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="button"
                onClick={() => setShowPwd((prev) => !prev)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-student-pwd"
              className="block text-xs font-semibold text-slate-200"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-student-pwd"
              type={showPwd ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder="Re-enter your new password"
              className="w-full rounded-lg bg-[#0B111A] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {/* Live NCSC Password Policy Checklist */}
          <div className="p-3.5 rounded-lg bg-[#0D1522] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="uppercase tracking-wider text-slate-400">
                NCSC Password Policy Check
              </span>
              <span
                className={`font-semibold ${
                  validation.strengthLabel === 'Strong (NCSC Aligned)'
                    ? 'text-emerald-300'
                    : validation.strengthLabel === 'Fair'
                    ? 'text-sky-300'
                    : 'text-slate-400'
                }`}
              >
                {newPassword ? validation.strengthLabel : 'Waiting...'}
              </span>
            </div>
            <ul className="space-y-1.5">
              {checks.map((item) => (
                <li
                  key={item.label}
                  className={`flex items-center gap-2 text-xs ${
                    item.met ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {item.met ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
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

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2.5 rounded-lg border border-slate-700 bg-[#0E1623] hover:border-slate-500 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={saving || !validation.valid}
              data-testid="confirm-password-change-btn"
              className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {saving ? 'Securing Account...' : 'Save New Password & Unlock Trainer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
