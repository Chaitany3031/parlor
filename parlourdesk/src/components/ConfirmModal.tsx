import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ModalPortal } from './ModalPortal';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  requireTypedText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  requireTypedText,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  if (!open) return null;

  const canConfirm = requireTypedText
    ? typed.trim().toLowerCase() === requireTypedText.trim().toLowerCase()
    : true;

  return (
    <ModalPortal zIndexClass="z-[90]" onBackdropClick={onClose}>
      <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                danger ? 'bg-rose-500/15 text-rose-400' : 'bg-[#F2A7C3]/15 text-[#F2A7C3]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-white">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-white/75">{description}</p>

        {requireTypedText && (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-white/60">
              Type <span className="font-bold text-rose-300">{requireTypedText}</span> to confirm permanent deletion:
            </label>
            <input
              type="text"
              className="input-dark border-rose-500/30 focus:border-rose-400"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireTypedText}
              autoFocus
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-white/12 px-4 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/5 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading || !canConfirm}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-40 disabled:cursor-not-allowed ${
              danger
                ? 'bg-rose-500 text-white hover:bg-rose-600'
                : 'btn-primary'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
