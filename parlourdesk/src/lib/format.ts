import { NO_PACKAGE_PLAN, PLAN_DURATION_DAYS } from './config';

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return '₹' + Math.round(num).toLocaleString('en-IN');
}

export function formatDateDDMMYYYY(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDateDDMMYYYY(d)}, ${d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const d = new Date(baseISO.length === 10 ? `${baseISO}T00:00:00` : baseISO);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysUntil(dateISO: string | null | undefined): number {
  if (!dateISO) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(dateISO.length === 10 ? `${dateISO}T00:00:00` : dateISO);
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((targetDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isWalkinPlan(planName: string | null | undefined): boolean {
  return (planName || '') === NO_PACKAGE_PLAN;
}

export function calcExpiryDate(startDateISO: string, planName: string): string {
  if (isWalkinPlan(planName)) return '2099-12-31';
  const days = PLAN_DURATION_DAYS[planName] ?? 30;
  return addDaysISO(startDateISO, days);
}

export function cleanIndianPhone(phone: string | null | undefined): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function formatIndianPhone(phone: string | null | undefined): string {
  const clean = cleanIndianPhone(phone);
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return phone || '—';
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = cleanIndianPhone(phone);
  return `https://wa.me/91${clean}?text=${encodeURIComponent(message)}`;
}

export function buildUpiPayUrl(
  upiId: string,
  payeeName: string,
  amount?: number,
  note?: string
): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim().slice(0, 40),
    cu: 'INR',
  });
  if (amount && Number.isFinite(amount) && amount > 0) {
    params.set('am', Number(amount).toFixed(2));
  }
  if (note && note.trim()) {
    params.set('tn', note.trim().slice(0, 60));
  }
  return `upi://pay?${params.toString()}`;
}

export function generateSalonCode(salonName: string): string {
  const letters = salonName
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
    .padEnd(3, 'P');
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${letters}${suffix}`;
}

export function generateReceiptNo(): string {
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PD-${ym}-${rand}`;
}

export function getClientStatus(expiryDate: string): 'active' | 'due_soon' | 'expired' {
  const left = daysUntil(expiryDate);
  if (left < 0) return 'expired';
  if (left <= 3) return 'due_soon';
  return 'active';
}

export function getInitials(name: string): string {
  return (name || 'P')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function downloadCSV(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
