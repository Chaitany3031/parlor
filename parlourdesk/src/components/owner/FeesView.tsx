import { useMemo, useState } from 'react';
import { MessageCircle, CheckCircle2, X, IndianRupee } from 'lucide-react';
import { Client, PaymentMode, ReceiptData, Salon } from '../../types';
import {
  buildWhatsAppUrl,
  calcExpiryDate,
  daysUntil,
  formatDateDDMMYYYY,
  formatINR,
  generateReceiptNo,
  isWalkinPlan,
  todayISO,
} from '../../lib/format';
import { DEFAULT_PLAN_PRICES } from '../../lib/config';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface FeesViewProps {
  salon: Salon;
  clients: Client[];
  onRefresh: () => Promise<void>;
  onShowReceipt: (receipt: ReceiptData) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function FeesView({ salon, clients, onRefresh, onShowReceipt, onToast }: FeesViewProps) {
  const [payTarget, setPayTarget] = useState<Client | null>(null);
  const planPrices = { ...DEFAULT_PLAN_PRICES, ...(salon.plan_prices || {}) };
  const planNames = Object.keys(planPrices);

  const [selectedPlan, setSelectedPlan] = useState(planNames[0] || '1 Month');
  const [customAmount, setCustomAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [saving, setSaving] = useState(false);

  const dues = useMemo(() => {
    return clients
      .filter((c) => !isWalkinPlan(c.plan) && daysUntil(c.expiry_date) <= 3)
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  }, [clients]);

  const totalPending = dues.reduce((sum, c) => sum + Number(c.fee || 0), 0);

  function openMarkPaid(c: Client) {
    const defaultPlan = planPrices[c.plan] !== undefined ? c.plan : planNames[0] || '1 Month';
    setPayTarget(c);
    setSelectedPlan(defaultPlan);
    setCustomAmount(String(planPrices[defaultPlan] ?? c.fee ?? 1499));
    setMode('UPI');
  }

  function handleSelectPlan(pn: string) {
    setSelectedPlan(pn);
    setCustomAmount(String(planPrices[pn] ?? 1499));
  }

  async function confirmMarkPaid() {
    if (!payTarget) return;
    const listPrice = Number(planPrices[selectedPlan] ?? payTarget.fee ?? 1499);
    const parsedAmount = customAmount.trim() === '' ? listPrice : Number(customAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      onToast('error', 'Enter a valid amount (₹0 or more).');
      return;
    }
    const collectedAmount = Math.round(parsedAmount);
    setSaving(true);
    try {
      const baseDate = daysUntil(payTarget.expiry_date) > 0 ? payTarget.expiry_date : todayISO();
      const newExpiry = calcExpiryDate(baseDate, selectedPlan);
      const receiptNo = generateReceiptNo();
      const paidAt = new Date().toISOString();

      const { error: uErr } = await supabase
        .from('clients')
        .update({
          plan: selectedPlan,
          fee: listPrice,
          expiry_date: newExpiry,
        })
        .eq('id', payTarget.id);
      if (uErr) throw uErr;

      const { error: pErr } = await supabase.from('salon_payments').insert({
        salon_id: salon.id,
        client_id: payTarget.id,
        receipt_no: receiptNo,
        plan: selectedPlan,
        amount: collectedAmount,
        mode,
        paid_at: paidAt,
        valid_till: newExpiry,
        is_demo: false,
      });
      if (pErr) throw pErr;

      const receipt: ReceiptData = {
        salonName: salon.salon_name,
        salonAddress: salon.address || salon.city,
        salonPhone: salon.phone,
        salonLogo: salon.logo_url,
        receiptNo,
        clientName: payTarget.name,
        clientPhone: payTarget.phone,
        plan: selectedPlan,
        amount: collectedAmount,
        mode,
        paidAt,
        validTill: newExpiry,
      };
      setPayTarget(null);
      onToast('success', `Payment recorded for ${receipt.clientName}!`);
      onShowReceipt(receipt);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not mark paid.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Fees &amp; Renewals</h1>
          <p className="text-xs text-white/55">Clients expiring within 3 days or already overdue</p>
        </div>
        <div className="glass-card flex items-center gap-3 rounded-2xl px-4 py-2.5">
          <IndianRupee className="h-4 w-4 text-amber-300" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/45">Total Pending</p>
            <p className="text-base font-extrabold text-amber-300">{formatINR(totalPending)}</p>
          </div>
        </div>
      </div>

      {dues.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
          <p className="mt-3 text-base font-bold text-white">All fees are up to date!</p>
          <p className="mt-1 text-xs text-white/55">No clients expiring in the next 3 days.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {dues.map((c) => {
            const left = daysUntil(c.expiry_date);
            const isExpired = left < 0;
            const waMsg = `Hi ${c.name}, your ${c.plan} package at ${salon.salon_name} ${
              isExpired ? `expired on ${formatDateDDMMYYYY(c.expiry_date)}` : `expires on ${formatDateDDMMYYYY(c.expiry_date)}`
            }. Please renew to continue your glow & beauty sessions. Fee: ${formatINR(c.fee)}. Thank you! ✨💖`;
            return (
              <div
                key={c.id}
                className={`glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                  isExpired ? 'border-rose-500/25' : 'border-amber-400/25'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{c.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isExpired ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {isExpired ? `${Math.abs(left)} days overdue` : left === 0 ? 'Expires today' : `${left} days left`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/60">
                    +91 {c.phone} · {c.plan} · Due <span className="font-bold text-white">{formatINR(c.fee)}</span> · Exp{' '}
                    {formatDateDDMMYYYY(c.expiry_date)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <a
                    href={buildWhatsAppUrl(c.phone, waMsg)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp Reminder
                  </a>
                  <button
                    onClick={() => openMarkPaid(c)}
                    className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mark Paid Modal */}
      {payTarget && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setPayTarget(null)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Collect Fee &amp; Renew</h2>
              <button onClick={() => setPayTarget(null)} className="rounded-lg p-1 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-white/60">
              Renewing package for <strong className="text-white">{payTarget.name}</strong> (+91 {payTarget.phone})
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/70">Renewal Plan</label>
                <div className="grid grid-cols-2 gap-2">
                  {planNames.map((pn) => (
                    <button
                      key={pn}
                      type="button"
                      onClick={() => handleSelectPlan(pn)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        selectedPlan === pn
                          ? 'border-[#F2A7C3] bg-[#F2A7C3]/15'
                          : 'border-white/10 bg-black/30 hover:border-white/25'
                      }`}
                    >
                      <p className="text-xs font-bold text-white">{pn}</p>
                      <p className="text-[11px] text-[#E8C67D]">{formatINR(planPrices[pn])}</p>
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const listPrice = Number(planPrices[selectedPlan] ?? payTarget.fee ?? 1499);
                const entered = customAmount.trim() === '' ? listPrice : Number(customAmount);
                const diff = Number.isFinite(entered) ? listPrice - entered : 0;
                const displayTotal = Number.isFinite(entered) && entered >= 0 ? Math.round(entered) : listPrice;
                return (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <label className="font-semibold text-white/70">
                          Final Amount (₹){' '}
                          <span className="font-normal text-white/45">(apply discount if needed)</span>
                        </label>
                        {diff > 0 && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            Discount: {formatINR(diff)}
                          </span>
                        )}
                        {diff < 0 && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            +{formatINR(Math.abs(diff))} extra
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        className="input-dark"
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                      />
                      <p className="mt-1 text-[10px] text-white/45">
                        Standard price: {formatINR(listPrice)}. Next renewal stays at the standard rate.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-white/70">Payment Mode</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['UPI', 'Cash', 'Card'] as PaymentMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMode(m)}
                            className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                              mode === m
                                ? 'border-[#F2A7C3] bg-[#F2A7C3]/20 text-[#F2A7C3]'
                                : 'border-white/10 text-white/65'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={confirmMarkPaid}
                      disabled={saving}
                      className="btn-primary w-full rounded-xl py-3 text-sm"
                    >
                      {saving ? 'Recording Payment...' : `Confirm ${formatINR(displayTotal)} & Generate Receipt`}
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
