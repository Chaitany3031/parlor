const SAMPLE_CHART_DATA = [
  { label: 'Mon', fullDate: 'Sample Mon', earnings: 1200, bookings: 4, cancelled: 0 },
  { label: 'Tue', fullDate: 'Sample Tue', earnings: 1900, bookings: 6, cancelled: 1 },
  { label: 'Wed', fullDate: 'Sample Wed', earnings: 1500, bookings: 5, cancelled: 0 },
  { label: 'Thu', fullDate: 'Sample Thu', earnings: 2400, bookings: 8, cancelled: 1 },
  { label: 'Fri', fullDate: 'Sample Fri', earnings: 3100, bookings: 10, cancelled: 0 },
  { label: 'Sat', fullDate: 'Sample Sat', earnings: 4200, bookings: 14, cancelled: 1 },
  { label: 'Sun', fullDate: 'Sample Sun', earnings: 3600, bookings: 11, cancelled: 0 },
];

const formatShortDate = (dateKey) => {
  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
};

/**
 * Aggregates Redux salon bookings by date for Recharts visualizations.
 * Falls back to sample series when no bookings exist yet so the chart layout renders cleanly.
 */
export const buildSalonChartData = (bookings) => {
  if (!Array.isArray(bookings) || bookings.length === 0) {
    return { data: SAMPLE_CHART_DATA, isSample: true };
  }

  const grouped = new Map();

  for (const booking of bookings) {
    const rawDate = booking?.startTime ? String(booking.startTime).split('T')[0] : 'Unknown';
    const current = grouped.get(rawDate) || {
      dateKey: rawDate,
      label: rawDate === 'Unknown' ? 'N/A' : formatShortDate(rawDate),
      fullDate: rawDate,
      earnings: 0,
      bookings: 0,
      cancelled: 0,
    };

    current.bookings += 1;
    if (booking?.status === 'CANCELLED') {
      current.cancelled += 1;
    } else {
      current.earnings += Number(booking?.totalPrice) || 0;
    }

    grouped.set(rawDate, current);
  }

  const data = Array.from(grouped.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  return { data, isSample: false };
};
