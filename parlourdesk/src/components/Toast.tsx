import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed right-4 top-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto animate-fade-up flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${
            toast.type === 'success'
              ? 'border-emerald-400/30 bg-[#0F1F18]/95 text-emerald-100'
              : toast.type === 'error'
                ? 'border-rose-400/35 bg-[#231016]/95 text-rose-100'
                : 'border-[#F2A7C3]/30 bg-[#1B141F]/95 text-white'
          }`}
        >
          {toast.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
          {toast.type === 'error' && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />}
          {toast.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F2A7C3]" />}
          <span className="flex-1 break-words leading-snug">{toast.message}</span>
          <button
            onClick={() => onDismiss(toast.id)}
            className="text-white/50 hover:text-white transition"
            aria-label="Close notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
