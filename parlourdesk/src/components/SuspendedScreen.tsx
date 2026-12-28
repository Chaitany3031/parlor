import { useState } from 'react';
import { ShieldBan, MessageCircle, LogOut, Send, CheckCircle2 } from 'lucide-react';
import { PlatformSettings, Salon, SaasPlan } from '../types';
import { buildWhatsAppUrl, formatINR } from '../lib/format';
import { FLAGSHIP_SALON, SAAS_PLANS } from '../lib/config';
import { getErrorMessage, supabase } from '../lib/supabase';

interface SuspendedScreenProps {
  salon: Salon;
  settings: PlatformSettings | null;
  onSignOut: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function SuspendedScreen({ salon, settings, onSignOut, onToast }: SuspendedScreenProps) {
  const [selectedPlan, setSelectedPlan] = useState<SaasPlan>(salon.plan);
  const [refNote, setRefNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const supportPhone = settings?.support_phone || FLAGSHIP_SALON.phone;
  const waMsg = `Hi ParlourDesk Admin, my salon "${salon.salon_name}" (Code: ${salon.salon_code}) is currently suspended. Please help me reactivate my account. Owner: ${salon.owner_name}, Phone: +91 ${salon.phone}.`;

  async function submitAppeal() {
    setSubmitting(true);
    try {
      const amount = SAAS_PLANS[selectedPlan].price;
      const { error } = await supabase.from('salon_payment_requests').insert({
        salon_id: salon.id,
        plan: selectedPlan,
        amount,
        reference_note: refNote.trim() || 'Suspension reactivation request',
        status: 'pending',
      });
      if (error) throw error;
      setSent(true);
      onToast('success', 'Reactivation request submitted to Admin for review.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not submit request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="hero-mesh flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-card-strong animate-fade-up w-full max-w-lg rounded-3xl border border-rose-500/35 p-7 sm:p-8 shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/25">
          <ShieldBan className="h-8 w-8" />
        </div>

        <div className="mt-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-300">
            Account Suspended
          </span>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-white">
            {salon.salon_name}
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Salon Code: <span className="font-mono font-bold text-[#E8C67D]">{salon.salon_code}</span> · Owner:{' '}
            {salon.owner_name}
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-100">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-300">Reason from Admin</p>
          <p className="mt-1 leading-relaxed">
            {salon.suspended_reason ||
              'Access to this parlour workspace has been temporarily paused by the platform administrator. Your data is safe.'}
          </p>
        </div>

        {sent ? (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-sm text-emerald-100">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>Your reactivation request has been sent to the Super Admin. We will notify you shortly.</span>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-white/10 bg-black/35 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-white/65">Request Reactivation / Submit Payment</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(['basic', 'pro'] as const).map((planKey) => (
                <button
                  key={planKey}
                  type="button"
                  onClick={() => setSelectedPlan(planKey)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    selectedPlan === planKey
                      ? 'border-[#F2A7C3] bg-[#F2A7C3]/15 text-[#F2A7C3]'
                      : 'border-white/10 text-white/65 hover:border-white/25'
                  }`}
                >
                  {SAAS_PLANS[planKey].name} · {formatINR(SAAS_PLANS[planKey].price)}/mo
                </button>
              ))}
            </div>
            <input
              type="text"
              className="input-dark mt-3"
              placeholder="UTR / Payment reference or message to admin (optional)"
              value={refNote}
              onChange={(e) => setRefNote(e.target.value)}
            />
            <button
              onClick={submitAppeal}
              disabled={submitting}
              className="btn-primary mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
            >
              <Send className="h-4 w-4" /> {submitting ? 'Sending...' : 'Request Reactivation'}
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <a
            href={buildWhatsAppUrl(supportPhone, waMsg)}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition"
          >
            <MessageCircle className="h-4 w-4" /> Contact Support on WhatsApp
          </a>
          <button
            onClick={onSignOut}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white/80 hover:bg-white/5 transition"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
