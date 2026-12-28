import { useState } from 'react';
import { CreditCard, ExternalLink, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { PaymentRequest, PlatformSettings, SaasPlan, Salon } from '../../types';
import { SAAS_PLANS } from '../../lib/config';
import { daysUntil, formatDateDDMMYYYY, formatINR } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';

interface SubscriptionViewProps {
  salon: Salon;
  settings: PlatformSettings | null;
  requests: PaymentRequest[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function SubscriptionView({ salon, settings, requests, onRefresh, onToast }: SubscriptionViewProps) {
  const [refNote, setRefNote] = useState('');
  const [submitting, setSubmitting] = useState<SaasPlan | null>(null);

  const subRequired = salon.subscription_required !== false;
  const endDate = salon.status === 'active' ? salon.plan_ends_at : salon.trial_ends_at;
  const daysLeft = daysUntil(endDate);

  async function submitPaidRequest(plan: SaasPlan) {
    setSubmitting(plan);
    try {
      const { error } = await supabase.from('salon_payment_requests').insert({
        salon_id: salon.id,
        plan,
        amount: SAAS_PLANS[plan].price,
        reference_note: refNote.trim() || `Paid via Razorpay link (${plan})`,
        status: 'pending',
      });
      if (error) throw error;
      setRefNote('');
      onToast('success', 'Payment request submitted! Admin will activate your plan shortly.');
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to submit request.'));
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">ParlourDesk Subscription</h1>
        <p className="text-xs text-white/55">Manage your SaaS plan and renewals</p>
      </div>

      {!subRequired ? (
        <div className="glass-card-strong rounded-3xl border border-emerald-400/35 bg-emerald-950/25 p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Free Access Enabled
              </span>
              <h2 className="mt-3 font-display text-2xl font-bold text-white">
                Complimentary Access by Admin
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-emerald-100/75">
                Your salon ({salon.salon_name}) has been granted <strong>free access</strong> to ParlourDesk with no
                monthly subscription fee required. Enjoy all features!
              </p>
            </div>
            <Sparkles className="h-12 w-12 text-emerald-300 shrink-0" />
          </div>
        </div>
      ) : (
        <>
          <div className="glass-card-strong rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2A7C3]/15 px-3 py-1 text-xs font-bold uppercase text-[#F2A7C3]">
                  <Sparkles className="h-3.5 w-3.5" /> {salon.plan} Plan · {salon.status}
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-white">
                  {daysLeft >= 0 ? `${daysLeft} days remaining` : `Expired ${Math.abs(daysLeft)} days ago`}
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  Valid till: {formatDateDDMMYYYY(endDate)}
                </p>
              </div>
              <CreditCard className="h-10 w-10 text-[#E8C67D]" />
            </div>
          </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(['basic', 'pro'] as const).map((planKey) => {
          const p = SAAS_PLANS[planKey];
          const link = planKey === 'basic' ? settings?.razorpay_link_499 : settings?.razorpay_link_999;
          return (
            <div key={planKey} className={`glass-card rounded-3xl p-6 ${planKey === 'pro' ? 'border-[#F2A7C3]/40' : ''}`}>
              <h3 className="text-lg font-bold text-white">{p.name} Plan</h3>
              <p className="mt-1 text-3xl font-extrabold text-white">
                {formatINR(p.price)}<span className="text-xs font-medium text-white/50">/month</span>
              </p>
              <ul className="mt-4 space-y-2 text-xs text-white/75">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> {f}
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2.5">
                {link ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs"
                  >
                    Pay {formatINR(p.price)} via Razorpay <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                    Admin hasn’t configured the Razorpay link yet. Pay directly to Admin and click below.
                  </div>
                )}

                <input
                  type="text"
                  className="input-dark text-xs"
                  placeholder="Optional UTR / Payment Reference ID"
                  value={refNote}
                  onChange={(e) => setRefNote(e.target.value)}
                />
                <button
                  onClick={() => submitPaidRequest(planKey)}
                  disabled={submitting === planKey}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs font-bold text-white hover:bg-white/10 transition"
                >
                  {submitting === planKey ? 'Submitting...' : `I have paid ${formatINR(p.price)}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      {/* Payment Requests History */}
      <div className="glass-card rounded-3xl p-5">
        <h2 className="text-sm font-bold text-white">Your Payment Requests</h2>
        {requests.length === 0 ? (
          <p className="mt-3 text-xs text-white/45">No payment requests submitted yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/30 px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-white uppercase">{r.plan} · {formatINR(r.amount)}</p>
                  <p className="text-[11px] text-white/50">{r.reference_note || 'No note'} · {formatDateDDMMYYYY(r.created_at)}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    r.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : r.status === 'rejected'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  <Clock className="h-3 w-3" /> {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
