import {
  LogOut,
  MessageCircle,
  Calendar,
  Sparkles,
  Phone,
  CheckCircle2,
  MapPin,
  Clock,
  Receipt,
  Scissors,
} from 'lucide-react';
import { ClientPortalData } from '../types';
import {
  buildWhatsAppUrl,
  daysUntil,
  formatDateDDMMYYYY,
  formatDateTime,
  formatINR,
  getInitials,
  isWalkinPlan,
} from '../lib/format';
import { SalonPaymentCard } from './SalonPaymentCard';

export function ClientPortal({
  data,
  onSignOut,
}: {
  data: ClientPortalData;
  onSignOut: () => void;
}) {
  const { salon, client, stylist, package: carePkg, payments, visits, appointments } = data;
  const isWalkin = isWalkinPlan(client.plan);
  const daysLeft = isWalkin ? 0 : daysUntil(client.expiry_date);
  const totalRingDays = 30;
  const pct = isWalkin ? 1 : Math.max(0, Math.min(1, daysLeft / totalRingDays));
  const radius = 52;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - pct);
  const isExpired = !isWalkin && daysLeft < 0;

  // Build current month calendar grid
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const visitDays = new Set(visits.map((v) => new Date(v.checked_in_at).getDate()));

  // Today's ritual step based on day-of-week
  const schedule = Array.isArray(carePkg?.schedule) ? carePkg!.schedule : [];
  const todayStep = schedule.length > 0 ? schedule[now.getDay() % schedule.length] : null;

  const renewMessage = isWalkin
    ? `Hi ${salon.salon_name}! I am ${client.name} (+91 ${client.phone}). I would like to book an appointment or ask about beauty packages. Please share available slots. ✨`
    : `Hi ${salon.salon_name}! I am ${client.name} (+91 ${client.phone}). I would like to renew my ${client.plan} beauty package / book an appointment. Please share available slots. ✨`;

  return (
    <div className="hero-mesh min-h-screen px-4 pb-20 pt-5 text-white">
      <div className="mx-auto max-w-lg space-y-4 animate-fade-up">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {salon.logo_url ? (
              <img src={salon.logo_url} alt={salon.salon_name} className="h-9 w-9 rounded-xl object-cover border border-[#E8C67D]/30" />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                <Sparkles className="h-5 w-5" />
              </div>
            )}
            <div>
              <p className="font-display text-sm font-bold leading-tight">{salon.salon_name}</p>
              <p className="text-[11px] text-white/50">Code: {salon.salon_code}</p>
            </div>
          </div>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/5 hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" /> Exit
          </button>
        </div>

        {/* Welcome Card + Circular Days Left Ring */}
        <div className="glass-card-strong rounded-3xl p-5 shadow-2xl">
          <div className="flex items-center gap-4">
            {client.photo_url ? (
              <img
                src={client.photo_url}
                alt={client.name}
                className="h-16 w-16 rounded-2xl border border-[#F2A7C3]/40 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3]/30 to-[#E8C67D]/20 text-lg font-extrabold text-[#F2A7C3]">
                {getInitials(client.name)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/55">Welcome back,</p>
              <h1 className="truncate font-display text-xl font-bold text-white">{client.name}</h1>
              <span className="mt-1 inline-flex rounded-full bg-[#F2A7C3]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F2A7C3]">
                {isWalkin ? 'Walk-in Client' : client.plan} · {client.skin_type || 'Normal'} Skin
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-black/35 p-4">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r={radius} stroke="rgba(255,255,255,0.1)" strokeWidth="10" fill="none" />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  stroke={isWalkin ? '#38BDF8' : isExpired ? '#FB7185' : daysLeft <= 3 ? '#FBBF24' : '#34D399'}
                  strokeWidth="10"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                {isWalkin ? (
                  <>
                    <span className="text-sm font-extrabold text-sky-300">Walk-in</span>
                    <span className="text-[9px] font-semibold uppercase text-white/55">Pay / Visit</span>
                  </>
                ) : (
                  <>
                    <span className={`text-2xl font-extrabold ${isExpired ? 'text-rose-400' : 'text-white'}`}>
                      {isExpired ? 0 : daysLeft}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-white/55">
                      {isExpired ? 'Expired' : 'Days Left'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-2 text-xs">
              <div>
                <p className="text-white/45">{isWalkin ? 'Membership' : 'Valid Till'}</p>
                <p className={`text-sm font-bold ${isWalkin ? 'text-sky-300' : isExpired ? 'text-rose-400' : 'text-emerald-300'}`}>
                  {isWalkin ? 'No Active Package' : formatDateDDMMYYYY(client.expiry_date)}
                </p>
              </div>
              <div>
                <p className="text-white/45">Timing</p>
                <p className="flex items-center gap-1 text-white/80">
                  <Clock className="h-3 w-3 text-[#E8C67D]" /> {salon.open_time} – {salon.close_time}
                </p>
              </div>
              {salon.address && (
                <p className="flex items-start gap-1 text-[11px] text-white/55">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#F2A7C3]" /> {salon.address}
                </p>
              )}
            </div>
          </div>

          <a
            href={buildWhatsAppUrl(salon.phone, renewMessage)}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition"
          >
            <MessageCircle className="h-4 w-4" />
            {isExpired ? 'Renew Package on WhatsApp' : 'Book / Renew on WhatsApp'}
          </a>
        </div>

        {/* Optional Direct UPI / QR Payment Card (only shown when enabled by Admin + Salon Owner) */}
        {salon.payment_info && (
          <SalonPaymentCard
            salonName={salon.salon_name}
            salonPhone={salon.phone}
            paymentInfo={salon.payment_info}
            amount={isWalkin ? undefined : Number(client.fee || 0)}
            label={isWalkin ? 'Walk-in Salon Visit' : `${client.plan} Membership`}
            customerName={client.name}
            customerPhone={client.phone}
          />
        )}

        {/* Today's Care Ritual */}
        {todayStep && carePkg && (
          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E8C67D]">
              <Sparkles className="h-4 w-4" /> Today’s Care Step · {carePkg.name}
            </div>
            <h2 className="mt-2 text-base font-bold text-white">
              {todayStep.day}: {todayStep.title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-white/70">{todayStep.steps}</p>
          </div>
        )}

        {/* Assigned Stylist */}
        {stylist && (
          <div className="glass-card flex items-center justify-between gap-3 rounded-3xl p-4">
            <div className="flex items-center gap-3">
              {stylist.photo_url ? (
                <img src={stylist.photo_url} alt={stylist.name} className="h-12 w-12 rounded-xl object-cover" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F2A7C3]/15 text-[#F2A7C3]">
                  <Scissors className="h-5 w-5" />
                </div>
              )}
              <div>
                <p className="text-[11px] font-semibold text-white/50">Your Stylist</p>
                <p className="text-sm font-bold text-white">{stylist.name}</p>
                <p className="text-[11px] text-[#F2A7C3]">{stylist.speciality}</p>
              </div>
            </div>
            {stylist.phone && (
              <a
                href={`tel:+91${stylist.phone}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition"
                aria-label="Call stylist"
              >
                <Phone className="h-4 w-4" />
              </a>
            )}
          </div>
        )}

        {/* Upcoming Appointments */}
        {appointments.length > 0 && (
          <div className="glass-card rounded-3xl p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Calendar className="h-4 w-4 text-[#F2A7C3]" /> Your Appointments
            </h2>
            <div className="mt-3 space-y-2.5">
              {appointments.map((apt) => (
                <div key={apt.id} className="flex items-center justify-between rounded-2xl bg-black/35 px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-bold text-white">{apt.service_names || 'Salon Service'}</p>
                    <p className="text-[11px] text-white/55">
                      {formatDateDDMMYYYY(apt.appointment_date)} · {apt.time_slot}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#F2A7C3]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F2A7C3]">
                    {apt.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* This Month Visits Calendar */}
        <div className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })} Visits
            </h2>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {visits.length} visits
            </span>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[10px] text-white/40">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <div key={i} className="py-1 font-bold">{d}</div>
            ))}
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const visited = visitDays.has(day);
              const isToday = day === now.getDate();
              return (
                <div
                  key={day}
                  className={`flex h-8 items-center justify-center rounded-lg text-xs font-semibold ${
                    visited
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : isToday
                        ? 'border border-[#F2A7C3]/60 text-[#F2A7C3]'
                        : 'bg-white/[0.03] text-white/55'
                  }`}
                >
                  {day}
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment History */}
        <div className="glass-card rounded-3xl p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Receipt className="h-4 w-4 text-[#E8C67D]" /> Payment History
          </h2>
          {payments.length === 0 ? (
            <p className="mt-3 text-xs text-white/45">No payments recorded yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {payments.map((pay) => (
                <div key={pay.id} className="flex items-center justify-between rounded-2xl bg-black/35 px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-bold text-white">{pay.plan}</p>
                    <p className="text-[11px] text-white/50">
                      {pay.receipt_no} · {formatDateTime(pay.paid_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-emerald-300">{formatINR(pay.amount)}</p>
                    <p className="text-[10px] text-white/50">{pay.mode}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
