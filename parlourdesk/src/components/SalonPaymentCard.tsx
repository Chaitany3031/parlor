import { useState } from 'react';
import { QrCode, Copy, Check, Smartphone, MessageCircle, X, ZoomIn } from 'lucide-react';
import { SalonPaymentInfo } from '../types';
import { buildUpiPayUrl, buildWhatsAppUrl, formatINR } from '../lib/format';
import { ModalPortal } from './ModalPortal';

interface SalonPaymentCardProps {
  salonName: string;
  salonPhone: string;
  paymentInfo: SalonPaymentInfo;
  amount?: number;
  label: string;
  customerName: string;
  customerPhone?: string;
}

export function SalonPaymentCard({
  salonName,
  salonPhone,
  paymentInfo,
  amount,
  label,
  customerName,
  customerPhone,
}: SalonPaymentCardProps) {
  const [copied, setCopied] = useState(false);
  const [utr, setUtr] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);

  const hasUpi = Boolean(paymentInfo.upi_id && paymentInfo.upi_id.trim());
  const hasQr = Boolean(paymentInfo.qr_url);
  if (!hasUpi && !hasQr) return null;

  function copyUpi() {
    navigator.clipboard.writeText(paymentInfo.upi_id).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const hasAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  const confirmMsg = `Hi ${salonName}! I just paid${hasAmount ? ` ${formatINR(amount)}` : ''} for ${label}.\nName: ${customerName}${
    customerPhone ? `\nPhone: +91 ${customerPhone}` : ''
  }${utr.trim() ? `\nUTR / Ref: ${utr.trim()}` : ''}\nPlease confirm my payment! ✨`;

  return (
    <>
      <div className="glass-card rounded-3xl border border-[#E8C67D]/30 bg-gradient-to-br from-[#1C161F]/90 to-[#110D14]/95 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E8C67D]">
              <QrCode className="h-3.5 w-3.5" /> Direct Pay to Salon (Optional)
            </p>
            <h3 className="mt-1 text-base font-bold text-white">
              {hasAmount ? `Pay ${formatINR(amount)} for ${label}` : `Pay for ${label}`}
            </h3>
            {paymentInfo.note && <p className="mt-0.5 text-xs text-white/60">{paymentInfo.note}</p>}
          </div>
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
            0% Fee · UPI
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {hasQr && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="group relative mx-auto h-36 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-white/20 bg-white p-1.5 sm:mx-0"
              title="Tap to enlarge QR scanner"
            >
              <img
                src={paymentInfo.qr_url!}
                alt={`${salonName} Payment QR`}
                className="h-full w-full rounded-xl object-contain"
              />
              <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-black/75 text-white opacity-90 group-hover:scale-105 transition">
                <ZoomIn className="h-3.5 w-3.5" />
              </span>
            </button>
          )}

          <div className="flex-1 space-y-2.5">
            {hasUpi && (
              <>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/45 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-white/45">UPI ID</p>
                    <p className="truncate font-mono text-xs font-bold text-white">{paymentInfo.upi_id}</p>
                  </div>
                  <button
                    type="button"
                    onClick={copyUpi}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-[#F2A7C3] hover:bg-white/15"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <a
                  href={buildUpiPayUrl(paymentInfo.upi_id, salonName, hasAmount ? amount : undefined, label)}
                  className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs"
                >
                  <Smartphone className="h-4 w-4" /> {hasAmount ? `Pay ${formatINR(amount)} via UPI App` : 'Pay via UPI App'}
                </a>
              </>
            )}

            <input
              type="text"
              className="input-dark py-2 text-xs"
              placeholder="Optional: paste UTR / Ref ID after paying"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
            />
            <a
              href={buildWhatsAppUrl(salonPhone, confirmMsg)}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              <MessageCircle className="h-4 w-4" /> I Paid — Notify Salon on WhatsApp
            </a>
          </div>
        </div>
        <p className="text-[10px] text-white/45">
          Scan using GPay, PhonePe, Paytm, or BHIM. Payment goes directly to {salonName}; send the screenshot on WhatsApp for instant confirmation.
        </p>
      </div>

      {/* Fullscreen QR Zoom Modal */}
      {zoomOpen && paymentInfo.qr_url && (
        <ModalPortal zIndexClass="z-[100]" onBackdropClick={() => setZoomOpen(false)}>
          <div className="my-auto w-full max-w-sm rounded-3xl bg-white p-5 text-center text-[#141016] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-base font-bold">{salonName}</span>
              <button onClick={() => setZoomOpen(false)} className="rounded-lg p-1 hover:bg-black/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={paymentInfo.qr_url}
              alt={`${salonName} QR Code`}
              className="mx-auto max-h-80 w-full rounded-2xl border border-black/10 object-contain"
            />
            {hasAmount && <p className="mt-3 text-sm font-extrabold text-[#0B090C]">Amount: {formatINR(amount)}</p>}
            {hasUpi && <p className="font-mono text-xs text-black/65">{paymentInfo.upi_id}</p>}
          </div>
        </ModalPortal>
      )}
    </>
  );
}
