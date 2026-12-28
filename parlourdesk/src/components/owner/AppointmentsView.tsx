import { FormEvent, useMemo, useState } from 'react';
import {
  Plus,
  MessageCircle,
  CheckCircle2,
  XCircle,
  CalendarCheck,
  X,
  Clock,
  Trash2,
} from 'lucide-react';
import {
  AppointmentStatus,
  Client,
  PaymentMode,
  Salon,
  SalonAppointment,
  SalonService,
  Stylist,
} from '../../types';
import { APPOINTMENT_TIME_SLOTS } from '../../lib/config';
import {
  buildWhatsAppUrl,
  cleanIndianPhone,
  formatDateDDMMYYYY,
  formatINR,
  todayISO,
} from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface AppointmentsViewProps {
  salon: Salon;
  appointments: SalonAppointment[];
  clients: Client[];
  services: SalonService[];
  stylists: Stylist[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function AppointmentsView({
  salon,
  appointments,
  clients,
  services,
  stylists,
  onRefresh,
  onToast,
}: AppointmentsViewProps) {
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'all' | 'completed' | 'cancelled'>('today');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [stylistId, setStylistId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [timeSlot, setTimeSlot] = useState(APPOINTMENT_TIME_SLOTS[2]);
  const [paymentMode, setPaymentMode] = useState<PaymentMode | 'Pending'>('UPI');
  const [notes, setNotes] = useState('');

  const today = todayISO();
  const stylistMap = new Map(stylists.map((s) => [s.id, s]));

  const filtered = useMemo(() => {
    return appointments
      .filter((a) => {
        if (filter === 'today') return a.appointment_date === today;
        if (filter === 'upcoming') return a.appointment_date >= today && a.status !== 'cancelled' && a.status !== 'completed';
        if (filter === 'completed') return a.status === 'completed';
        if (filter === 'cancelled') return a.status === 'cancelled';
        return true;
      })
      .sort((a, b) => a.appointment_date.localeCompare(b.appointment_date));
  }, [appointments, filter, today]);

  const chosenServices = services.filter((s) => selectedServiceIds.includes(s.id));
  const totalPrice = chosenServices.reduce((sum, s) => sum + Number(s.price || 0), 0);
  const totalDuration = chosenServices.reduce((sum, s) => sum + Number(s.duration_min || 30), 0);

  function toggleService(id: string) {
    setSelectedServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleClientPick(id: string) {
    setSelectedClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) {
      setClientName(c.name);
      setClientPhone(c.phone);
      if (c.stylist_id) setStylistId(c.stylist_id);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const clean = cleanIndianPhone(clientPhone);
    if (!clientName.trim() || clean.length !== 10) {
      onToast('error', 'Enter client name and 10-digit phone number.');
      return;
    }
    if (chosenServices.length === 0) {
      onToast('error', 'Select at least one service from the catalog.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('salon_appointments').insert({
        salon_id: salon.id,
        client_id: selectedClientId || null,
        client_name: clientName.trim(),
        client_phone: clean,
        service_ids: chosenServices.map((s) => s.id),
        service_names: chosenServices.map((s) => s.name).join(', '),
        stylist_id: stylistId || null,
        appointment_date: date,
        time_slot: timeSlot,
        duration_min: totalDuration,
        total_price: totalPrice,
        status: 'confirmed',
        payment_mode: paymentMode,
        notes: notes.trim(),
        is_demo: false,
      });
      if (error) throw error;
      onToast('success', 'Appointment booked!');
      setModalOpen(false);
      setSelectedClientId('');
      setClientName('');
      setClientPhone('');
      setSelectedServiceIds([]);
      setNotes('');
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to create appointment.'));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(apt: SalonAppointment, status: AppointmentStatus) {
    const { error } = await supabase.from('salon_appointments').update({ status }).eq('id', apt.id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', `Marked ${status}.`);
    await onRefresh();
  }

  async function deleteAppointment(apt: SalonAppointment) {
    const { error } = await supabase.from('salon_appointments').delete().eq('id', apt.id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', 'Appointment deleted.');
    await onRefresh();
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Appointments</h1>
          <p className="text-xs text-white/55">Manage daily salon slots, bridal trials, and walk-in bookings</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" /> New Appointment
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'today', label: 'Today' },
          { id: 'upcoming', label: 'Upcoming' },
          { id: 'all', label: 'All' },
          { id: 'completed', label: 'Completed' },
          { id: 'cancelled', label: 'Cancelled' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id as typeof filter)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              filter === f.id
                ? 'bg-[#F2A7C3] text-[#0B090C]'
                : 'border border-white/10 bg-white/[0.03] text-white/70 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <CalendarCheck className="mx-auto h-8 w-8 text-white/30" />
          <p className="mt-3 text-sm font-semibold text-white/70">No appointments in this filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((apt) => {
            const st = apt.stylist_id ? stylistMap.get(apt.stylist_id) : null;
            const waMsg = `✨ Appointment Confirmation — ${salon.salon_name}\nHi ${apt.client_name}, your booking is ${apt.status.toUpperCase()}!\nDate: ${formatDateDDMMYYYY(apt.appointment_date)}\nTime: ${apt.time_slot}\nServices: ${apt.service_names}\nTotal: ${formatINR(apt.total_price)}\nSee you soon! 💖`;
            return (
              <div key={apt.id} className="glass-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{apt.client_name}</h3>
                    <span className="rounded-full bg-[#F2A7C3]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F2A7C3]">
                      {apt.status}
                    </span>
                    <span className="text-xs text-white/50">+91 {apt.client_phone}</span>
                  </div>
                  <p className="text-xs text-white/75">{apt.service_names}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/50">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-[#E8C67D]" /> {formatDateDDMMYYYY(apt.appointment_date)} · {apt.time_slot} ({apt.duration_min}m)
                    </span>
                    {st && <span className="text-[#E8C67D]">Stylist: {st.name}</span>}
                    <span className="font-bold text-emerald-300">{formatINR(apt.total_price)} ({apt.payment_mode})</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildWhatsAppUrl(apt.client_phone, waMsg)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                    <>
                      <button
                        onClick={() => updateStatus(apt, 'completed')}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Done
                      </button>
                      <button
                        onClick={() => updateStatus(apt, 'cancelled')}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => deleteAppointment(apt)}
                    className="rounded-xl bg-white/5 p-1.5 text-white/50 hover:text-rose-300"
                    title="Delete booking"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Appointment Modal */}
      {modalOpen && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setModalOpen(false)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Book Appointment</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Pick Existing Client (optional)</label>
                <select className="input-dark" value={selectedClientId} onChange={(e) => handleClientPick(e.target.value)}>
                  <option value="">Walk-in / New Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} (+91 {c.phone})</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Client Name *</label>
                  <input className="input-dark" value={clientName} onChange={(e) => setClientName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Phone (+91) *</label>
                  <input className="input-dark" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} required />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/70">Select Services *</label>
                {services.length === 0 ? (
                  <p className="text-xs text-amber-300">Add services in the Services tab first.</p>
                ) : (
                  <div className="grid max-h-44 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {services.map((s) => {
                      const picked = selectedServiceIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleService(s.id)}
                          className={`rounded-xl border p-2.5 text-left transition ${
                            picked
                              ? 'border-[#F2A7C3] bg-[#F2A7C3]/15'
                              : 'border-white/10 bg-black/30 hover:border-white/25'
                          }`}
                        >
                          <p className="truncate text-xs font-bold text-white">{s.name}</p>
                          <p className="text-[11px] text-[#E8C67D]">{formatINR(s.price)} · {s.duration_min} min</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Date</label>
                  <input type="date" className="input-dark" value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Time Slot</label>
                  <select className="input-dark" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
                    {APPOINTMENT_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Stylist</label>
                  <select className="input-dark" value={stylistId} onChange={(e) => setStylistId(e.target.value)}>
                    <option value="">Any Available</option>
                    {stylists.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Payment</label>
                  <select className="input-dark" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode | 'Pending')}>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Pending">Pay at Salon</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-black/40 border border-white/10 px-4 py-3 text-sm">
                <span className="text-white/60">Total ({totalDuration} mins)</span>
                <span className="text-lg font-extrabold text-emerald-300">{formatINR(totalPrice)}</span>
              </div>

              <div className="flex justify-end gap-2.5">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white/75">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary rounded-xl px-5 py-2.5 text-xs">
                  {saving ? 'Booking...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
