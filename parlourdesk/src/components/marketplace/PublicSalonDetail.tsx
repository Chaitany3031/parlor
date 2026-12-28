import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Clock,
  Phone,
  Star,
  Sparkles,
  Check,
  MessageCircle,
  Loader2,
  CalendarCheck,
  Scissors,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import { PublicSalonDetail as SalonDetailData } from '../../types';
import { APPOINTMENT_TIME_SLOTS } from '../../lib/config';
import {
  buildWhatsAppUrl,
  cleanIndianPhone,
  formatDateDDMMYYYY,
  formatINR,
  todayISO,
} from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { SalonPaymentCard } from '../SalonPaymentCard';

interface PublicSalonDetailProps {
  salonCode: string;
  onBack: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface BookingResult {
  booking_id: string;
  salon_name: string;
  salon_phone: string;
  service_names: string;
  total_price: number;
  duration_min: number;
  appointment_date: string;
  time_slot: string;
}

export function PublicSalonDetail({ salonCode, onBack, onToast }: PublicSalonDetailProps) {
  const [data, setData] = useState<SalonDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'services' | 'reviews'>('services');
  const [catFilter, setCatFilter] = useState('All');

  // Booking cart state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stylistId, setStylistId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [timeSlot, setTimeSlot] = useState(APPOINTMENT_TIME_SLOTS[2]);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingResult | null>(null);

  // Review form state
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: res, error: rpcErr } = await supabase.rpc('public_get_salon_detail', {
        p_salon_code: salonCode,
      });
      if (rpcErr) throw rpcErr;
      const parsed = res as SalonDetailData;
      if (!parsed || parsed.error) {
        setError(parsed?.error || 'Salon not found.');
        return;
      }
      setData(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load salon details.');
    } finally {
      setLoading(false);
    }
  }, [salonCode]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const categories = useMemo(() => {
    const set = new Set((data?.services || []).map((s) => s.category));
    return ['All', ...Array.from(set)];
  }, [data?.services]);

  const visibleServices = useMemo(() => {
    const list = data?.services || [];
    if (catFilter === 'All') return list;
    return list.filter((s) => s.category === catFilter);
  }, [data?.services, catFilter]);

  const chosenServices = useMemo(
    () => (data?.services || []).filter((s) => selectedIds.includes(s.id)),
    [data?.services, selectedIds]
  );
  const totalPrice = chosenServices.reduce((sum, s) => sum + Number(s.price || 0), 0);
  const totalDuration = chosenServices.reduce((sum, s) => sum + Number(s.duration_min || 0), 0);

  const takenSlots = useMemo(() => {
    const set = new Set<string>();
    (data?.booked_slots || []).forEach((b) => {
      if (b.appointment_date !== date) return;
      if (stylistId) {
        if (b.stylist_id === stylistId) set.add(b.time_slot);
      } else if (!b.stylist_id) {
        set.add(b.time_slot);
      }
    });
    return set;
  }, [data?.booked_slots, date, stylistId]);

  const avgRating = useMemo(() => {
    const list = data?.reviews || [];
    if (list.length === 0) return 0;
    return Math.round((list.reduce((s, r) => s + Number(r.rating), 0) / list.length) * 10) / 10;
  }, [data?.reviews]);

  function toggleService(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    if (selectedIds.length === 0) {
      onToast('error', 'Select at least one service to book.');
      return;
    }
    const clean = cleanIndianPhone(clientPhone);
    if (!clientName.trim() || clean.length !== 10) {
      onToast('error', 'Enter your name and a valid 10-digit mobile number.');
      return;
    }
    if (takenSlots.has(timeSlot)) {
      onToast('error', 'Selected slot is already booked. Pick another time.');
      return;
    }

    setBookingBusy(true);
    try {
      const { data: res, error: rpcErr } = await supabase.rpc('public_book_appointment', {
        p_salon_code: data.salon.salon_code,
        p_client_name: clientName.trim(),
        p_client_phone: clean,
        p_service_ids: selectedIds,
        p_stylist_id: stylistId || null,
        p_date: date,
        p_time_slot: timeSlot,
        p_notes: notes.trim(),
      });
      if (rpcErr) throw rpcErr;
      const out = res as BookingResult & { error?: string };
      if (out.error) {
        onToast('error', out.error);
        return;
      }
      setConfirmation(out);
      setSelectedIds([]);
      setNotes('');
      onToast('success', 'Appointment requested! The salon has been notified.');
      await loadDetail();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setBookingBusy(false);
    }
  }

  async function handleReview(e: FormEvent) {
    e.preventDefault();
    if (!data) return;
    setReviewBusy(true);
    try {
      const { data: res, error: rpcErr } = await supabase.rpc('public_add_review', {
        p_salon_code: data.salon.salon_code,
        p_reviewer_name: reviewerName.trim(),
        p_rating: rating,
        p_review_text: reviewText.trim(),
      });
      if (rpcErr) throw rpcErr;
      const parsed = res as { error?: string };
      if (parsed?.error) {
        onToast('error', parsed.error);
        return;
      }
      setReviewerName('');
      setReviewText('');
      setRating(5);
      onToast('success', 'Thank you! Your review is live.');
      await loadDetail();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not post review.');
    } finally {
      setReviewBusy(false);
    }
  }

  function handleShare() {
    const shareUrl = `${window.location.origin}/salon/${salonCode.toUpperCase()}`;
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    onToast('success', `Booking link copied: ${shareUrl}`);
  }

  if (loading) {
    return (
      <div className="hero-mesh flex min-h-screen items-center justify-center text-white/70">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#F2A7C3]" /> Loading salon menu...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="hero-mesh flex min-h-screen flex-col items-center justify-center p-6 text-center text-white">
        <p className="text-lg font-bold text-rose-300">{error || 'Salon not found'}</p>
        <button onClick={onBack} className="btn-primary mt-4 rounded-xl px-5 py-2.5 text-sm">
          Back to Explore
        </button>
      </div>
    );
  }

  const { salon, stylists, reviews } = data;

  return (
    <div className="hero-mesh min-h-screen w-full overflow-x-clip pb-28 text-white lg:pb-20">
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B090C]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <button
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/12 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/5"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" /> <span>Salons</span>
          </button>
          <span className="truncate font-display text-xs font-bold text-white/80 sm:hidden">
            {salon.salon_name}
          </span>
          <button
            onClick={handleShare}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#F2A7C3]/30 bg-[#F2A7C3]/10 px-3 py-1.5 text-xs font-bold text-[#F2A7C3]"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" /> <span>Share</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3.5 pt-4 sm:px-6 sm:pt-6 space-y-5 sm:space-y-6 animate-fade-up">
        {/* Salon Hero */}
        <div className="glass-card-strong rounded-3xl p-4 sm:p-8 flex flex-col gap-4 sm:gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            {salon.logo_url ? (
              <img
                src={salon.logo_url}
                alt={salon.salon_name}
                className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-2xl border border-[#E8C67D]/40 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                <Sparkles className="h-7 w-7 sm:h-8 sm:w-8" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl sm:text-3xl font-bold leading-tight text-white break-words">
                  {salon.salon_name}
                </h1>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8C67D]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#E8C67D]">
                  <Star className="h-3 w-3 fill-current" /> {avgRating || 'New'} ({reviews.length})
                </span>
              </div>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-white/65 break-words">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2A7C3]" />
                <span>{salon.address ? `${salon.address}, ${salon.city}` : salon.city}</span>
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/55">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#E8C67D]" /> {salon.open_time} – {salon.close_time}
                </span>
                <span className="font-mono text-[#F2A7C3]">Code: {salon.salon_code}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:flex md:shrink-0">
            <a
              href={`tel:+91${salon.phone}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10"
            >
              <Phone className="h-4 w-4 text-[#E8C67D]" /> Call
            </a>
            <a
              href={buildWhatsAppUrl(salon.phone, `Hi ${salon.salon_name}, I found you on ParlourDesk and would like to enquire about services! ✨`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </div>
        </div>

        {/* Booking Confirmation Card */}
        {confirmation && (
          <div className="space-y-4">
            <div className="glass-card-strong rounded-3xl border border-emerald-400/40 bg-emerald-950/30 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-400" />
                  <div>
                    <h2 className="text-lg font-bold text-white">Booking Sent to {confirmation.salon_name}!</h2>
                    <p className="mt-1 text-xs text-emerald-100/80">
                      {confirmation.service_names} · {formatDateDDMMYYYY(confirmation.appointment_date)} at{' '}
                      {confirmation.time_slot} · Total <strong>{formatINR(confirmation.total_price)}</strong> ({confirmation.duration_min}m)
                    </p>
                  </div>
                </div>
                <a
                  href={buildWhatsAppUrl(
                    confirmation.salon_phone,
                    `Hi ${confirmation.salon_name}! I just booked on ParlourDesk.\nServices: ${confirmation.service_names}\nDate: ${formatDateDDMMYYYY(confirmation.appointment_date)}\nSlot: ${confirmation.time_slot}\nEstimate: ${formatINR(confirmation.total_price)}\nPlease confirm! ✨`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" /> Confirm on WhatsApp
                </a>
              </div>
            </div>

            {salon.payment_info && (
              <SalonPaymentCard
                salonName={salon.salon_name}
                salonPhone={salon.phone}
                paymentInfo={salon.payment_info}
                amount={Number(confirmation.total_price || 0)}
                label={confirmation.service_names || 'Salon Booking'}
                customerName={clientName || 'Customer'}
                customerPhone={cleanIndianPhone(clientPhone)}
              />
            )}
          </div>
        )}

        {/* Services / Reviews Switcher */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button
            onClick={() => setTab('services')}
            className={`min-h-[44px] rounded-xl px-3 sm:px-5 py-2.5 text-xs font-bold transition ${
              tab === 'services' ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]' : 'glass-card text-white/75'
            }`}
          >
            <span className="sm:hidden">Services ({data.services.length})</span>
            <span className="hidden sm:inline">Services &amp; Slot Booking ({data.services.length})</span>
          </button>
          <button
            onClick={() => setTab('reviews')}
            className={`min-h-[44px] rounded-xl px-3 sm:px-5 py-2.5 text-xs font-bold transition ${
              tab === 'reviews' ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]' : 'glass-card text-white/75'
            }`}
          >
            <span className="sm:hidden">Reviews ({reviews.length})</span>
            <span className="hidden sm:inline">Customer Reviews ({reviews.length})</span>
          </button>
        </div>

        {tab === 'services' ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Service List */}
            <div className="min-w-0 lg:col-span-2 space-y-4">
              <div className="-mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCatFilter(cat)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      catFilter === cat ? 'bg-[#F2A7C3] text-[#0B090C]' : 'bg-white/[0.05] text-white/70'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {visibleServices.length === 0 ? (
                <div className="glass-card rounded-3xl p-10 text-center text-sm text-white/55">
                  No services listed yet. Call or WhatsApp the salon directly.
                </div>
              ) : (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {visibleServices.map((s) => {
                    const picked = selectedIds.includes(s.id);
                    return (
                      <div
                        key={s.id}
                        onClick={() => toggleService(s.id)}
                        className={`glass-card cursor-pointer overflow-hidden rounded-2xl border transition ${
                          picked ? 'border-[#F2A7C3] bg-[#F2A7C3]/10' : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        {s.image_url && (
                          <div className="relative h-32 bg-black/40">
                            <img src={s.image_url} alt={s.name} className="h-full w-full object-cover" />
                            {picked && (
                              <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#F2A7C3] text-[#0B090C]">
                                <Check className="h-4 w-4" />
                              </span>
                            )}
                          </div>
                        )}
                        <div className="p-4 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-[#F2A7C3]">{s.category}</p>
                              <h3 className="text-sm font-bold text-white break-words">{s.name}</h3>
                            </div>
                            <span className="shrink-0 text-sm font-extrabold text-emerald-300">{formatINR(s.price)}</span>
                          </div>
                          {s.description && <p className="mt-1 text-xs text-white/55 line-clamp-2">{s.description}</p>}
                          <div className="mt-3 flex items-center justify-between text-[11px] text-white/55">
                            <span>{s.duration_min} mins</span>
                            <span className={`font-bold ${picked ? 'text-[#F2A7C3]' : 'text-white/75'}`}>
                              {picked ? '✓ Selected' : '+ Select'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Stylists Showcase */}
              {stylists.length > 0 && (
                <div className="pt-4">
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
                    <Scissors className="h-4 w-4 text-[#E8C67D]" /> Our Stylists
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {stylists.map((st) => (
                      <div key={st.id} className="glass-card flex min-w-0 items-center gap-3 rounded-2xl p-3.5">
                        {st.photo_url ? (
                          <img src={st.photo_url} alt={st.name} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F2A7C3]/15 text-[#F2A7C3]">
                            <Scissors className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">{st.name}</p>
                          <p className="truncate text-[11px] text-[#F2A7C3]">{st.speciality}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Booking Summary Panel */}
            <div id="booking-panel" className="min-w-0 scroll-mt-20">
              <form onSubmit={handleBook} className="glass-card-strong rounded-3xl p-4 sm:p-5 space-y-3.5 lg:sticky lg:top-20">
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <CalendarCheck className="h-4 w-4 text-[#F2A7C3]" /> Book Appointment
                </h2>

                {chosenServices.length === 0 ? (
                  <p className="rounded-xl bg-black/35 p-3 text-xs text-white/55">
                    <span className="lg:hidden">Tap one or more services above to build your booking.</span>
                    <span className="hidden lg:inline">Tap one or more services on the left to build your booking.</span>
                  </p>
                ) : (
                  <div className="space-y-1.5 rounded-xl bg-black/35 p-3 text-xs">
                    {chosenServices.map((s) => (
                      <div key={s.id} className="flex min-w-0 justify-between gap-2">
                        <span className="truncate text-white/80">{s.name}</span>
                        <span className="font-bold text-emerald-300 shrink-0">{formatINR(s.price)}</span>
                      </div>
                    ))}
                    <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-sm font-extrabold">
                      <span className="text-white">Total ({totalDuration}m)</span>
                      <span className="text-[#E8C67D]">{formatINR(totalPrice)}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className="mb-1 block text-[11px] font-semibold text-white/65">Date</label>
                    <input
                      type="date"
                      className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs"
                      min={todayISO()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="mb-1 block text-[11px] font-semibold text-white/65">Stylist</label>
                    <select className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs" value={stylistId} onChange={(e) => setStylistId(e.target.value)}>
                      <option value="">Any Stylist</option>
                      {stylists.map((st) => (
                        <option key={st.id} value={st.id}>{st.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-white/65">Time Slot</label>
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    {APPOINTMENT_TIME_SLOTS.map((slot) => {
                      const booked = takenSlots.has(slot);
                      const active = timeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={booked}
                          onClick={() => setTimeSlot(slot)}
                          className={`min-h-[38px] rounded-lg px-1 py-1.5 text-[11px] font-bold transition ${
                            booked
                              ? 'bg-white/[0.03] text-white/25 line-through cursor-not-allowed'
                              : active
                                ? 'bg-[#F2A7C3] text-[#0B090C]'
                                : 'bg-white/[0.05] text-white/75 hover:bg-white/10'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <input
                  className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs"
                  placeholder="Your full name *"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs"
                  placeholder="10-digit mobile (+91) *"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  required
                />
                <input
                  className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs"
                  placeholder="Notes / preference (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <button
                  type="submit"
                  disabled={bookingBusy || chosenServices.length === 0}
                  className="btn-primary min-h-[46px] w-full rounded-xl py-3 text-sm"
                >
                  {bookingBusy ? 'Booking...' : `Request Booking · ${formatINR(totalPrice)}`}
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2 space-y-3">
              {reviews.length === 0 ? (
                <div className="glass-card rounded-3xl p-10 text-center text-sm text-white/55">
                  No reviews yet. Be the first to review {salon.salon_name}!
                </div>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="glass-card rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{r.reviewer_name}</p>
                        <p className="text-[11px] text-white/45">{formatDateDDMMYYYY(r.created_at)}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8C67D]/15 px-2.5 py-0.5 text-xs font-bold text-[#E8C67D]">
                        <Star className="h-3 w-3 fill-current" /> {r.rating}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-white/75">{r.review_text}</p>
                  </div>
                ))
              )}
            </div>

            <div>
              <form onSubmit={handleReview} className="glass-card-strong rounded-3xl p-5 space-y-3.5">
                <h2 className="text-base font-bold text-white">Write a Review</h2>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                        rating >= n
                          ? 'border-[#E8C67D]/60 bg-[#E8C67D]/20 text-[#E8C67D]'
                          : 'border-white/10 text-white/30'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${rating >= n ? 'fill-current' : ''}`} />
                    </button>
                  ))}
                </div>
                <input
                  className="input-dark min-h-[44px] text-base sm:min-h-0 sm:text-xs"
                  placeholder="Your name *"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  required
                />
                <textarea
                  className="input-dark min-h-[96px] text-base sm:text-xs"
                  placeholder="Share your experience..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  required
                />
                <button type="submit" disabled={reviewBusy} className="btn-primary min-h-[44px] w-full rounded-xl py-2.5 text-xs">
                  {reviewBusy ? 'Posting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Sticky Mobile Checkout Bar when services are selected */}
      {tab === 'services' && chosenServices.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#F2A7C3]/25 bg-[#0D0A0F]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white/60">
                {chosenServices.length} service{chosenServices.length === 1 ? '' : 's'} · {totalDuration}m
              </p>
              <p className="text-base font-extrabold text-[#E8C67D]">{formatINR(totalPrice)}</p>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="btn-primary shrink-0 rounded-xl px-5 py-2.5 text-xs"
            >
              Book Now ↓
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
