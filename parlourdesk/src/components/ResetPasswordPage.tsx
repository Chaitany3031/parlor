import { FormEvent, useState } from 'react';
import { Sparkles, Eye, EyeOff, Loader2, CheckCircle2, ArrowLeft, KeyRound } from 'lucide-react';
import { getErrorMessage, supabase } from '../lib/supabase';

interface ResetPasswordPageProps {
  isInvite?: boolean;
  hasSession: boolean;
  onComplete: () => Promise<void>;
  onRequestNewLink: () => void;
  onBackHome: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ResetPasswordPage({
  isInvite = false,
  hasSession,
  onComplete,
  onRequestNewLink,
  onBackHome,
  onToast,
}: ResetPasswordPageProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      onToast('error', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      onToast('error', 'Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      onToast('success', isInvite ? 'Password set! Opening your panel...' : 'Password updated successfully!');
      setTimeout(() => {
        void onComplete();
      }, 900);
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not update password. Your link may have expired.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="hero-mesh flex min-h-screen flex-col px-4 py-6 text-white">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <button
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/65 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> Home
        </button>
        <div className="flex items-center gap-2 text-xs font-bold text-[#E8C67D]">
          <Sparkles className="h-4 w-4" /> ParlourDesk
        </div>
      </div>

      <div className="mx-auto my-auto w-full max-w-md animate-fade-up py-8">
        <div className="glass-card-strong rounded-3xl p-6 sm:p-7 shadow-2xl">
          {done ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <h1 className="mt-4 font-display text-2xl font-bold text-white">All Set!</h1>
              <p className="mt-2 text-xs text-white/65">
                Redirecting you to your ParlourDesk dashboard now...
              </p>
            </div>
          ) : !hasSession ? (
            <div className="py-4 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
                <KeyRound className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-white">Link Expired or Invalid</h1>
                <p className="mt-1.5 text-xs leading-relaxed text-white/60">
                  Please open the latest link from your email inbox, or request a fresh password reset link below.
                </p>
              </div>
              <button
                onClick={onRequestNewLink}
                className="btn-primary w-full rounded-xl py-3 text-sm"
              >
                Request New Reset Link
              </button>
            </div>
          ) : (
            <>
              <div className="mb-5 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                  <KeyRound className="h-6 w-6" />
                </div>
                <h1 className="mt-3 font-display text-2xl font-bold text-white">
                  {isInvite ? 'Set Your Account Password' : 'Create New Password'}
                </h1>
                <p className="mt-1 text-xs text-white/60">
                  {isInvite
                    ? 'Welcome! Choose a strong password to activate your ParlourDesk access.'
                    : 'Choose a strong password (minimum 6 characters) for your account.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-white/70">New Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="input-dark pr-10"
                      placeholder="At least 6 characters"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-white/70">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input-dark"
                    placeholder="Re-enter password"
                    minLength={6}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? 'Updating...' : isInvite ? 'Set Password & Continue' : 'Update Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
