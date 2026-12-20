import { Printer, MessageCircle, X, Sparkles, CheckCircle2 } from 'lucide-react';
import { ReceiptData } from '../types';
import { buildWhatsAppUrl, formatDateDDMMYYYY, formatDateTime, formatINR } from '../lib/format';

export function ReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData | null;
  onClose: () => void;
}) {
  if (!receipt) return null;

  const waMessage = `✨ Payment Receipt — ${receipt.salonName}\nReceipt No: ${receipt.receiptNo}\nClient: ${receipt.clientName}\nPlan/Service: ${receipt.plan}\nAmount Paid: ${formatINR(receipt.amount)} (${receipt.mode})\nDate: ${formatDateDDMMYYYY(receipt.paidAt)}\nValid Till: ${formatDateDDMMYYYY(receipt.validTill)}\n\nThank you for visiting ${receipt.salonName}! 💖`;

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md animate-fade-up">
        <div className="print-only-area overflow-hidden rounded-3xl border border-[#E8C67D]/30 bg-white text-[#141016] shadow-2xl">
          <div className="bg-[#0B090C] px-6 py-5 text-white">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {receipt.salonLogo ? (
                  <img
                    src={receipt.salonLogo}
                    alt={receipt.salonName}
                    className="h-12 w-12 rounded-2xl border border-[#E8C67D]/40 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                    <Sparkles className="h-6 w-6" />
                  </div>
                )}
                <div>
                  <h3 className="font-display text-lg font-bold leading-tight">{receipt.salonName}</h3>
                  <p className="text-xs text-white/65">{receipt.salonAddress || 'Beauty Parlour & Spa'}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="no-print rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="p-6">
            <div className="flex items-center justify-between border-b border-dashed border-black/15 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">Official Receipt</p>
                <p className="mt-0.5 text-sm font-bold text-black">{receipt.receiptNo}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> PAID
              </span>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-black/55">Client Name</span>
                <span className="font-semibold text-black">{receipt.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-black/55">Phone</span>
                <span className="font-medium text-black">+91 {receipt.clientPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-black/55">Package / Plan</span>
                <span className="font-semibold text-black">{receipt.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-black/55">Payment Mode</span>
                <span className="font-semibold text-black">{receipt.mode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-black/55">Paid On</span>
                <span className="font-medium text-black">{formatDateTime(receipt.paidAt)}</span>
              </div>
              {receipt.validTill && (
                <div className="flex justify-between">
                  <span className="text-black/55">Valid Till</span>
                  <span className="font-bold text-emerald-700">{formatDateDDMMYYYY(receipt.validTill)}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#FAF4F7] px-4 py-3.5 border border-[#F2A7C3]/35">
              <span className="text-xs font-bold uppercase tracking-wider text-black/60">Total Paid</span>
              <span className="text-2xl font-extrabold text-[#0B090C]">{formatINR(receipt.amount)}</span>
            </div>

            <p className="mt-4 text-center text-[11px] text-black/50">
              Salon Helpline: +91 {receipt.salonPhone} · Powered by ParlourDesk
            </p>

            <div className="no-print mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={() => window.print()}
                className="flex items-center justify-center gap-2 rounded-xl border border-black/15 bg-white px-4 py-2.5 text-sm font-bold text-black hover:bg-black/5 transition"
              >
                <Printer className="h-4 w-4" /> Print / Save
              </button>
              <a
                href={buildWhatsAppUrl(receipt.clientPhone, waMessage)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
