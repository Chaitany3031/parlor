import {
  Users,
  Clock,
  AlertCircle,
  IndianRupee,
  CalendarCheck,
  QrCode,
  MessageCircle,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Client, OwnerTab, Salon, SalonAppointment, SalonPayment, SalonVisit } from '../../types';
import { AnimatedCounter } from '../AnimatedCounter';
import {
  buildWhatsAppUrl,
  daysUntil,
  formatDateDDMMYYYY,
  formatDateTime,
  formatINR,
  isWalkinPlan,
  todayISO,
} from '../../lib/format';

interface OwnerDashboardProps {
  salon: Salon;
  clients: Client[];
  payments: SalonPayment[];
  visits: SalonVisit[];
  appointments: SalonAppointment[];
  onNavigate: (tab: OwnerTab) => void;
  onQuickCheckin: () => void;
}

export function OwnerDashboard({
  salon,
  clients,
  payments,
  visits,
  appointments,
  onNavigate,
  onQuickCheckin,
}: OwnerDashboardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const now = new Date();
  const today = todayISO();

  const activeClients = clients.filter((c) => isWalkinPlan(c.plan) || daysUntil(c.expiry_date) >= 0);
  const dueSoonClients = clients.filter((c) => {
    if (isWalkinPlan(c.plan)) return false;
    const d = daysUntil(c.expiry_date);
    return d >= 0 && d <= 3;
  });
  const expiredClients = clients.filter((c) => !isWalkinPlan(c.plan) && daysUntil(c.expiry_date) < 0);

  const monthIncome = payments
    .filter((p) => {
      const d = new Date(p.paid_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const todayAppointments = appointments.filter(
    (a) => a.appointment_date === today && a.status !== 'cancelled'
  );

  // Build last 6 months chart data
  const chartData = Array.from({ length: 6 }).map((_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const income = payments
      .filter((p) => {
        const pd = new Date(p.paid_at);
        return pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear();
      })
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    return { month: label, income };
  });

  const expiringNext7 = clients
    .filter((c) => {
      if (isWalkinPlan(c.plan)) return false;
      const d = daysUntil(c.expiry_date);
      return d >= 0 && d <= 7;
    })
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
    .slice(0, 6);

  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const recentVisits = [...visits]
    .sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at))
    .slice(0, 6);

  function copyCode() {
    navigator.clipboard.writeText(salon.salon_code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="glass-card-strong flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {salon.logo_url ? (
            <img
              src={salon.logo_url}
              alt={salon.salon_name}
              className="h-14 w-14 rounded-2xl border border-[#E8C67D]/35 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <Sparkles className="h-7 w-7" />
            </div>
          )}
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">{salon.salon_name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/60">
              <span>{salon.city}</span>
              <span>•</span>
              <button
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C67D]/15 px-2 py-0.5 font-mono font-bold text-[#E8C67D] hover:bg-[#E8C67D]/25 transition"
                title="Copy Salon Code for Client App"
              >
                Code: {salon.salon_code}
                {copiedCode ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={onQuickCheckin}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/[0.1] transition"
          >
            <QrCode className="h-4 w-4 text-[#E8C67D]" /> Check-in Desk
          </button>
          <button
            onClick={() => onNavigate('appointments')}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs"
          >
            <CalendarCheck className="h-4 w-4" /> Bookings ({todayAppointments.length} today)
          </button>
        </div>
      </div>

      {/* Empty Hint for brand new salons */}
      {clients.length === 0 && (
        <div className="rounded-2xl border border-[#F2A7C3]/30 bg-[#F2A7C3]/10 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-white">Your parlour is fresh &amp; ready!</p>
            <p className="text-xs text-white/70">
              Add your first client or load 15 realistic demo clients &amp; 6 months of income data in one click.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onNavigate('clients')}
              className="btn-primary rounded-xl px-4 py-2 text-xs"
            >
              Add Client
            </button>
            <button
              onClick={() => onNavigate('settings')}
              className="rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 transition"
            >
              Load Demo Data
            </button>
          </div>
        </div>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          onClick={() => onNavigate('clients')}
          className="glass-card rounded-2xl p-4 sm:p-5 text-left hover:border-[#F2A7C3]/35 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">Active Clients</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F2A7C3]/15 text-[#F2A7C3]">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white">
            <AnimatedCounter value={activeClients.length} />
          </p>
          <p className="mt-1 text-[11px] text-white/45">{clients.length} total registered</p>
        </button>

        <button
          onClick={() => onNavigate('fees')}
          className="glass-card rounded-2xl p-4 sm:p-5 text-left hover:border-amber-400/35 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">Fees Due Soon</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-amber-300">
            <AnimatedCounter value={dueSoonClients.length} />
          </p>
          <p className="mt-1 text-[11px] text-white/45">Expiring within 3 days</p>
        </button>

        <button
          onClick={() => onNavigate('fees')}
          className="glass-card rounded-2xl p-4 sm:p-5 text-left hover:border-rose-400/35 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">Expired Clients</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <AlertCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-rose-400">
            <AnimatedCounter value={expiredClients.length} />
          </p>
          <p className="mt-1 text-[11px] text-white/45">Needs renewal follow-up</p>
        </button>

        <button
          onClick={() => onNavigate('reports')}
          className="glass-card rounded-2xl p-4 sm:p-5 text-left hover:border-emerald-400/35 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/60">This Month Income</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-emerald-300">
            <AnimatedCounter value={monthIncome} prefix="₹" formatINR />
          </p>
          <p className="mt-1 text-[11px] text-white/45">{now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}</p>
        </button>
      </div>

      {/* Income Chart + Today's Appointments */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-card rounded-3xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Income (Last 6 Months)</h2>
              <p className="text-xs text-white/50">Membership &amp; package collections in ₹</p>
            </div>
            <button
              onClick={() => onNavigate('reports')}
              className="text-xs font-bold text-[#F2A7C3] hover:underline"
            >
              Full Reports →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <defs>
                  <linearGradient id="salonBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F2A7C3" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#E8C67D" stopOpacity={0.5} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="month" stroke="rgba(255,255,255,0.45)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="rgba(255,255,255,0.45)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#1B151E',
                    border: '1px solid rgba(242,167,195,0.25)',
                    borderRadius: '14px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                  formatter={(v: number) => [formatINR(v), 'Income']}
                />
                <Bar dataKey="income" fill="url(#salonBarGrad)" radius={[8, 8, 0, 0]} maxBarSize={46} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Today’s Appointments</h2>
            <button onClick={() => onNavigate('appointments')} className="text-xs font-bold text-[#E8C67D] hover:underline">
              Manage
            </button>
          </div>
          {todayAppointments.length === 0 ? (
            <p className="mt-6 text-center text-xs text-white/45 py-8">No appointments booked for today yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {todayAppointments.slice(0, 5).map((apt) => (
                <div key={apt.id} className="rounded-2xl border border-white/8 bg-black/30 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-white">{apt.client_name}</p>
                    <span className="rounded-full bg-[#F2A7C3]/15 px-2 py-0.5 text-[10px] font-bold text-[#F2A7C3]">
                      {apt.time_slot}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-white/55">{apt.service_names}</p>
                  <p className="mt-1 text-xs font-bold text-emerald-300">{formatINR(apt.total_price)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Expiring in 7 Days + Recent Check-ins */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Expiring in Next 7 Days</h2>
            <button onClick={() => onNavigate('fees')} className="text-xs font-bold text-[#F2A7C3] hover:underline">
              View All Dues
            </button>
          </div>
          {expiringNext7.length === 0 ? (
            <p className="py-8 text-center text-xs text-white/45">All active clients have more than 7 days left! ✨</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {expiringNext7.map((c) => {
                const left = daysUntil(c.expiry_date);
                const msg = `Hi ${c.name}, your ${c.plan} package at ${salon.salon_name} expires on ${formatDateDDMMYYYY(c.expiry_date)}. Renew now for ${formatINR(c.fee)} to keep enjoying your glow sessions! ✨💖`;
                return (
                  <div key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{c.name}</p>
                      <p className="text-xs text-amber-300">
                        {left === 0 ? 'Expires Today' : `${left} day${left > 1 ? 's' : ''} left`} · {formatDateDDMMYYYY(c.expiry_date)}
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppUrl(c.phone, msg)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Remind
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Recent Check-ins</h2>
            <button onClick={onQuickCheckin} className="text-xs font-bold text-[#E8C67D] hover:underline">
              Open Kiosk
            </button>
          </div>
          {recentVisits.length === 0 ? (
            <p className="py-8 text-center text-xs text-white/45">No visits logged yet. Try the Check-in Desk!</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {recentVisits.map((v) => {
                const c = clientMap.get(v.client_id);
                return (
                  <div key={v.id} className="flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{c?.name || 'Client'}</p>
                      <p className="text-[11px] text-white/50">{v.service_note || 'Salon Visit'}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-emerald-300">
                      {formatDateTime(v.checked_in_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
