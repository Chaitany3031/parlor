import { FormEvent, useState } from 'react';
import {
  Sparkles,
  ArrowLeft,
  Store,
  Smartphone,
  Loader2,
  Eye,
  EyeOff,
  Download,
} from 'lucide-react';
import { getErrorMessage, supabase } from '../lib/supabase';
import { DEFAULT_PLAN_PRICES, SAAS_PLANS } from '../lib/config';
import { DEFAULT_CARE_PACKAGES, SIGNATURE_SERVICES } from '../lib/seedData';
import { cleanIndianPhone, formatINR, generateSalonCode } from '../lib/format';
import { ClientPortalData, SaasPlan } from '../types';

interface AuthPageProps {
  initialTab: 'login' | 'signup' | 'client';
  initialPlan?: SaasPlan;
  onBack: () => void;
  onOwnerAuthSuccess: () => Promise<void>;
  onClientPortalSuccess: (data: ClientPortalData) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

export function AuthPage({
  initialTab,
  initialPlan = 'pro',
  onBack,
  onOwnerAuthSuccess,
  onClientPortalSuccess,
  onToast,
  canInstall,
  onInstallApp,
}: AuthPageProps) {
  const [tab, setTab] = useState<'owner' | 'client'>(initialTab === 'client' ? 'client' : 'owner');
  const [ownerMode, setOwnerMode] = useState<'login' | 'signup' | 'forgot'>(initialTab === 'signup' ? 'signup' : 'login');
  const [resetSent, setResetSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Sign-up fields
  const [ownerName, setOwnerName] = useState('');
  const [salonName, setSalonName] = useState('');
  const [city, setCity] = useState('Uran, Navi Mumbai');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [plan, setPlan] = useState<SaasPlan>(initialPlan);

  // Client portal fields
  const [salonCode, setSalonCode] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  async function handleOwnerLogin(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      onToast('error', 'Please enter email and password.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      onToast('success', 'Welcome back!');
      await onOwnerAuthSuccess();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Login failed. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!em || !em.includes('@')) {
      onToast('error', 'Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(em, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setResetSent(true);
      onToast('success', 'Password reset link sent! Check your inbox & spam folder.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not send reset link. Please retry.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleOwnerSignup(e: FormEvent) {
    e.preventDefault();
    const cleanPhone = cleanIndianPhone(phone);
    if (!ownerName.trim() || !salonName.trim() || !email.trim() || password.length < 6) {
      onToast('error', 'Fill all required fields (password minimum 6 characters).');
      return;
    }
    if (cleanPhone.length !== 10) {
      onToast('error', 'Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setLoading(true);
    try {
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            owner_name: ownerName.trim(),
            salon_name: salonName.trim(),
          },
        },
      });
      if (authErr) throw authErr;

      if (!authData.user) {
        throw new Error('Account created, but no user returned.');
      }

      if (!authData.session) {
        onToast(
          'info',
          'Account created! Please disable "Confirm email" in Supabase Auth settings, or verify your email and log in.'
        );
        setOwnerMode('login');
        return;
      }

      // Check if this email is a Super Admin first (don't force creating a salon row if admin signs up)
      const { data: isAdmin } = await supabase.rpc('check_is_salon_admin');
      if (isAdmin) {
        onToast('success', 'Super Admin account ready!');
        await onOwnerAuthSuccess();
        return;
      }

      // Retry salon code up to 3 times on rare unique collision (23505)
      let createdSalon: { id: string; salon_code: string } | null = null;
      let code = '';
      let lastSalonErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        code = generateSalonCode(salonName.trim());
        const trialEnds = new Date();
        trialEnds.setDate(trialEnds.getDate() + 14);
        const { data: row, error: salonErr } = await supabase
          .from('salons')
          .insert({
            owner_id: authData.user.id,
            owner_name: ownerName.trim(),
            salon_name: salonName.trim(),
            city: city.trim() || 'Uran, Navi Mumbai',
            address: address.trim(),
            phone: cleanPhone,
            email: email.trim().toLowerCase(),
            plan,
            status: 'trial',
            trial_ends_at: trialEnds.toISOString(),
            salon_code: code,
            plan_prices: DEFAULT_PLAN_PRICES,
          })
          .select('id, salon_code')
          .single();
        if (!salonErr && row) {
          createdSalon = row;
          lastSalonErr = null;
          break;
        }
        lastSalonErr = salonErr;
        if ((salonErr as { code?: string } | null)?.code !== '23505') break;
      }

      if (lastSalonErr || !createdSalon) throw lastSalonErr || new Error('Could not create salon profile.');

      // Seed 3 starter care packages & starter salon service catalog
      const [pkgSeed, svcSeed] = await Promise.all([
        supabase.from('service_packages').insert(
          DEFAULT_CARE_PACKAGES.map((pkg) => ({
            salon_id: createdSalon.id,
            name: pkg.name,
            category: pkg.category,
            description: pkg.description,
            duration_label: pkg.duration_label,
            price: pkg.price,
            schedule: pkg.schedule,
            is_demo: false,
          }))
        ),
        supabase.from('salon_services').insert(
          SIGNATURE_SERVICES.map((svc) => ({
            salon_id: createdSalon.id,
            ...svc,
            is_demo: false,
          }))
        ),
      ]);
      if (pkgSeed.error || svcSeed.error) {
        onToast('info', 'Salon created! You can load starter services/plans inside Services & Care Plans tabs.');
      }

      onToast('success', `Welcome! Your 14-day free trial is live. Salon Code: ${code}`);
      await onOwnerAuthSuccess();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Sign-up failed.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleClientLogin(e: FormEvent) {
    e.preventDefault();
    const cleanPhone = cleanIndianPhone(clientPhone);
    if (!salonCode.trim() || cleanPhone.length !== 10) {
      onToast('error', 'Enter your 6-character Salon Code and 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('client_portal', {
        p_salon_code: salonCode.trim().toUpperCase(),
        p_phone: cleanPhone,
      });
      if (error) throw error;
      const result = data as ClientPortalData;
      if (!result || result.error) {
        onToast('error', result?.error || 'Client profile not found.');
        return;
      }
      onToast('success', `Welcome back, ${result.client.name}!`);
      onClientPortalSuccess(result);
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not open Client App.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero-mesh flex min-h-screen flex-col px-4 py-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </button>
        {canInstall && (
          <button
            onClick={onInstallApp}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-3 py-1.5 text-xs font-bold text-[#F2A7C3]"
          >
            <Download className="h-3.5 w-3.5" /> Install App
          </button>
        )}
      </div>

      <div className="mx-auto mt-6 w-full max-w-md animate-fade-up">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">ParlourDesk</h1>
            <p className="text-[11px] text-white/50">Beauty Parlour &amp; Spa Operating System</p>
          </div>
        </div>

        <div className="glass-card-strong rounded-3xl p-6 shadow-2xl">
          {/* Primary 2 Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/45 p-1.5 border border-white/8">
            <button
              type="button"
              onClick={() => setTab('owner')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                tab === 'owner'
                  ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Store className="h-4 w-4" /> Salon Owner
            </button>
            <button
              type="button"
              onClick={() => setTab('client')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                tab === 'client'
                  ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Smartphone className="h-4 w-4" /> Client App
            </button>
          </div>

          {tab === 'owner' ? (
            <div className="mt-5">
              <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-bold text-white">
                  {ownerMode === 'login'
                    ? 'Sign in to Dashboard'
                    : ownerMode === 'forgot'
                      ? 'Reset Password'
                      : 'Start 14-Day Free Trial'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setResetSent(false);
                    setOwnerMode(ownerMode === 'login' ? 'signup' : 'login');
                  }}
                  className="text-xs font-bold text-[#F2A7C3] hover:underline"
                >
                  {ownerMode === 'login' ? 'Create Account' : 'Back to Login'}
                </button>
              </div>

              {ownerMode === 'forgot' ? (
                resetSent ? (
                  <div className="space-y-4 py-4 text-center">
                    <p className="text-sm font-bold text-emerald-300">Reset link sent!</p>
                    <p className="text-xs leading-relaxed text-white/65">
                      We sent a password reset link to <strong className="text-white">{email.trim()}</strong>. Open
                      it from your inbox (or spam folder) to set a new password.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setResetSent(false);
                        setOwnerMode('login');
                      }}
                      className="btn-primary w-full rounded-xl py-2.5 text-sm"
                    >
                      Return to Login
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <p className="text-xs leading-relaxed text-white/60">
                      Enter the email address for your ParlourDesk account and we’ll email you a secure password reset
                      link.
                    </p>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-white/70">Registered Email</label>
                      <input
                        type="email"
                        className="input-dark"
                        placeholder="owner@yoursalon.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                    >
                      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                      {loading ? 'Sending Link...' : 'Send Reset Link'}
                    </button>
                  </form>
                )
              ) : ownerMode === 'login' ? (
                <form onSubmit={handleOwnerLogin} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-white/70">Email Address</label>
                    <input
                      type="email"
                      className="input-dark"
                      placeholder="owner@yoursalon.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-semibold text-white/70">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetSent(false);
                          setOwnerMode('forgot');
                        }}
                        className="text-[11px] font-semibold text-[#F2A7C3] hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="input-dark pr-10"
                        placeholder="Enter password"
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
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loading ? 'Signing in...' : 'Login'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOwnerSignup} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-white/70">Owner Name *</label>
                      <input
                        className="input-dark"
                        placeholder="e.g. Sunita Patil"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-white/70">Mobile (+91) *</label>
                      <input
                        className="input-dark"
                        placeholder="9029378234"
                        maxLength={13}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-white/70">Parlour / Salon Name *</label>
                    <input
                      className="input-dark"
                      placeholder="e.g. Angels Beauty Parlour & Spa"
                      value={salonName}
                      onChange={(e) => setSalonName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-white/70">City *</label>
                      <input
                        className="input-dark"
                        placeholder="Uran, Navi Mumbai"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-white/70">Address (Optional)</label>
                      <input
                        className="input-dark"
                        placeholder="Kamtha Road, Shop 2"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-white/70">Email *</label>
                    <input
                      type="email"
                      className="input-dark"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-white/70">Password (min 6 chars) *</label>
                    <input
                      type="password"
                      className="input-dark"
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-white/70">Select Plan (14-Day Free Trial)</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['basic', 'pro'] as const).map((pKey) => (
                        <button
                          key={pKey}
                          type="button"
                          onClick={() => setPlan(pKey)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                            plan === pKey
                              ? 'border-[#F2A7C3] bg-[#F2A7C3]/15 text-white'
                              : 'border-white/10 bg-black/30 text-white/60 hover:border-white/25'
                          }`}
                        >
                          <p className="text-xs font-bold">{SAAS_PLANS[pKey].name}</p>
                          <p className="text-[11px] text-[#E8C67D]">{formatINR(SAAS_PLANS[pKey].price)}/mo</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loading ? 'Creating your parlour...' : 'Create Salon & Start Free Trial'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleClientLogin} className="mt-5 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Client Membership App</h2>
                <p className="mt-1 text-xs text-white/60">
                  No password needed! Enter your parlour’s 6-character code and your registered mobile number.
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/70">Salon Code</label>
                <input
                  className="input-dark font-mono uppercase tracking-widest"
                  placeholder="e.g. ANG84K"
                  maxLength={10}
                  value={salonCode}
                  onChange={(e) => setSalonCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/70">Registered Mobile (+91)</label>
                <input
                  className="input-dark"
                  placeholder="9820411001"
                  maxLength={13}
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? 'Opening portal...' : 'Open My Salon Card'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
