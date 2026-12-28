import { Bell, CheckCheck, Star, Trash2, CalendarCheck, Share2 } from 'lucide-react';
import { OwnerTab, Salon, SalonNotification, SalonReview } from '../../types';
import { formatDateTime, formatDateDDMMYYYY } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';

interface NotificationsViewProps {
  salon: Salon;
  notifications: SalonNotification[];
  reviews: SalonReview[];
  onRefresh: () => Promise<void>;
  onNavigate: (tab: OwnerTab) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function NotificationsView({
  salon,
  notifications,
  reviews,
  onRefresh,
  onNavigate,
  onToast,
}: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const bookingUrl = `${window.location.origin}/salon/${salon.salon_code}`;

  async function markAllRead() {
    const { error } = await supabase
      .from('salon_notifications')
      .update({ is_read: true })
      .eq('salon_id', salon.id)
      .eq('is_read', false);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', 'All notifications marked read.');
    await onRefresh();
  }

  async function markOneRead(id: string) {
    const { error } = await supabase.from('salon_notifications').update({ is_read: true }).eq('id', id);
    if (error) {
      onToast('error', getErrorMessage(error, 'Could not mark alert as read.'));
      return;
    }
    await onRefresh();
  }

  async function deleteReview(id: string) {
    const { error } = await supabase.from('salon_reviews').delete().eq('id', id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', 'Review removed.');
    await onRefresh();
  }

  function copyPublicPage() {
    navigator.clipboard.writeText(bookingUrl).catch(() => {});
    onToast('success', 'Public booking link copied! Share on Instagram & WhatsApp.');
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Live Alerts &amp; Reviews</h1>
          <p className="text-xs text-white/55">Real-time online booking notifications and customer feedback</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={copyPublicPage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-3.5 py-2 text-xs font-bold text-[#F2A7C3]"
          >
            <Share2 className="h-3.5 w-3.5" /> Copy Booking Link
          </button>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Share Public Marketplace Card */}
      <div className="glass-card rounded-2xl p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-[#E8C67D]/25">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#E8C67D]">Your Public Marketplace Booking URL</p>
          <p className="truncate font-mono text-xs text-white/80">{bookingUrl}</p>
        </div>
        <a
          href={`/salon/${salon.salon_code}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/10"
        >
          Preview Page →
        </a>
      </div>

      {/* Notifications List */}
      <div className="glass-card rounded-3xl p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Bell className="h-4 w-4 text-[#F2A7C3]" /> Notifications ({notifications.length})
        </h2>
        {notifications.length === 0 ? (
          <p className="py-8 text-center text-xs text-white/45">
            No alerts yet. Online bookings and new reviews will appear here in real time.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.is_read) void markOneRead(n.id);
                  if (n.type === 'booking') onNavigate('appointments');
                }}
                className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                  n.is_read
                    ? 'border-white/6 bg-black/25 text-white/65'
                    : 'border-[#F2A7C3]/35 bg-[#F2A7C3]/10 text-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {n.type === 'booking' ? (
                      <CalendarCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Star className="h-4 w-4 text-[#E8C67D] shrink-0" />
                    )}
                    <p className="text-sm font-bold">{n.title}</p>
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#F2A7C3]" />}
                  </div>
                  <span className="text-[10px] text-white/45 shrink-0">{formatDateTime(n.created_at)}</span>
                </div>
                <p className="mt-1 pl-6 text-xs text-white/70">{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reviews Management */}
      <div className="glass-card rounded-3xl p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Star className="h-4 w-4 text-[#E8C67D]" /> Customer Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="py-8 text-center text-xs text-white/45">No customer reviews yet.</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {reviews.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 rounded-2xl bg-black/30 p-3.5 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{r.reviewer_name}</span>
                    <span className="inline-flex items-center gap-0.5 text-[#E8C67D] font-bold">
                      <Star className="h-3 w-3 fill-current" /> {r.rating}
                    </span>
                    <span className="text-white/40">{formatDateDDMMYYYY(r.created_at)}</span>
                  </div>
                  <p className="mt-1 text-white/70">{r.review_text}</p>
                </div>
                <button
                  onClick={() => deleteReview(r.id)}
                  className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25 shrink-0"
                  title="Delete review"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
