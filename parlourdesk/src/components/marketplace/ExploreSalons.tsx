import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  Star,
  Clock,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Store,
  Smartphone,
} from 'lucide-react';
import { PublicSalonCard } from '../../types';
import { SERVICE_CATEGORIES } from '../../lib/config';
import { formatINR } from '../../lib/format';
import { supabase } from '../../lib/supabase';

interface ExploreSalonsProps {
  onBack: () => void;
  onOpenSalon: (salonCode: string) => void;
  onOpenAuth: (mode: 'login' | 'signup' | 'client') => void;
}

export function ExploreSalons({ onBack, onOpenSalon, onOpenAuth }: ExploreSalonsProps) {
  const [city, setCity] = useState('');
  const [query, setQuery] = useState('');
  const [salons, setSalons] = useState<PublicSalonCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSalons = useCallback(async (cityFilter: string, qFilter: string) => {
    setLoading(true);
    setError('');
    try {
      const { data, error: rpcErr } = await supabase.rpc('public_list_salons', {
        p_city: cityFilter.trim() || null,
        p_query: qFilter.trim() || null,
      });
      if (rpcErr) throw rpcErr;
      setSalons((data as PublicSalonCard[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load salons. Ensure latest SQL script was run.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSalons('', '');
  }, [fetchSalons]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void fetchSalons(city, query);
  }

  function handleCategoryQuick(cat: string) {
    const next = query === cat ? '' : cat;
    setQuery(next);
    void fetchSalons(city, next);
  }

  return (
    <div className="hero-mesh min-h-screen text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B090C]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/5 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#F2A7C3]" />
              <span className="font-display text-base font-bold text-white">Explore &amp; Book Salons</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenAuth('client')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8C67D]/30 bg-[#E8C67D]/10 px-3 py-1.5 text-xs font-bold text-[#E8C67D]"
            >
              <Smartphone className="h-3.5 w-3.5" /> Client App
            </button>
            <button
              onClick={() => onOpenAuth('signup')}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs"
            >
              <Store className="h-3.5 w-3.5" /> List Your Salon
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        {/* Search Hero */}
        <div className="glass-card-strong rounded-3xl p-6 sm:p-8 animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2A7C3]/15 px-3 py-1 text-[11px] font-bold text-[#F2A7C3]">
            <Sparkles className="h-3 w-3" /> Local Salon Marketplace
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold text-white">
            Book your next glow slot, instantly
          </h1>
          <p className="mt-1.5 text-sm text-white/60">
            Browse verified beauty parlours &amp; spas in Uran, Navi Mumbai &amp; across India — view live prices, reviews &amp; available slots.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-4">
              <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E8C67D]" />
              <input
                className="input-dark pl-10"
                placeholder="City / Area (e.g. Uran, Panvel)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="relative sm:col-span-6">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F2A7C3]" />
              <input
                className="input-dark pl-10"
                placeholder="Search salon name, service (Hair, Facial, Bridal)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary rounded-xl py-3 text-sm sm:col-span-2">
              Search
            </button>
          </form>

          {/* Quick Service Category Chips */}
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {SERVICE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryQuick(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  query === cat
                    ? 'bg-[#F2A7C3] text-[#0B090C]'
                    : 'border border-white/10 bg-white/[0.04] text-white/75 hover:border-[#F2A7C3]/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            {error}
          </div>
        )}

        {/* Salon Grid */}
        <div className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              {loading ? 'Searching salons...' : `${salons.length} salon${salons.length === 1 ? '' : 's'} available`}
            </h2>
            {(city || query) && (
              <button
                onClick={() => {
                  setCity('');
                  setQuery('');
                  void fetchSalons('', '');
                }}
                className="text-xs font-bold text-[#F2A7C3] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-white/60">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#F2A7C3]" /> Loading salons...
            </div>
          ) : salons.length === 0 ? (
            <div className="glass-card rounded-3xl p-12 text-center">
              <Store className="mx-auto h-10 w-10 text-white/25" />
              <p className="mt-3 text-base font-bold text-white">No salons listed yet for this search</p>
              <p className="mt-1 text-xs text-white/55">
                Own a beauty parlour? Register free in 60 seconds to appear right here!
              </p>
              <button
                onClick={() => onOpenAuth('signup')}
                className="btn-primary mt-5 rounded-xl px-6 py-2.5 text-xs"
              >
                Become a Partner (14-Day Free Trial)
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {salons.map((s) => (
                <div
                  key={s.id}
                  onClick={() => onOpenSalon(s.salon_code)}
                  className="glass-card group cursor-pointer overflow-hidden rounded-3xl transition hover:border-[#F2A7C3]/45 hover:-translate-y-0.5"
                >
                  <div className="relative h-44 overflow-hidden bg-black/50">
                    {s.cover_image ? (
                      <img
                        src={s.cover_image}
                        alt={s.salon_name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F2A7C3]/15 to-[#E8C67D]/10">
                        <Sparkles className="h-10 w-10 text-[#F2A7C3]/60" />
                      </div>
                    )}
                    <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0B090C]/85 px-2.5 py-1 text-[11px] font-bold text-[#E8C67D] border border-[#E8C67D]/30">
                      <Star className="h-3 w-3 fill-current" />
                      {Number(s.avg_rating || 0) > 0 ? s.avg_rating : 'New'}
                      {s.review_count > 0 && <span className="text-white/55">({s.review_count})</span>}
                    </div>
                    <span className="absolute right-3 top-3 rounded-lg bg-[#0B090C]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F2A7C3]">
                      {s.salon_code}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="font-display text-lg font-bold text-white group-hover:text-[#F2A7C3] transition">
                      {s.salon_name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-white/60">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F2A7C3]" />
                      <span className="truncate">{s.address ? `${s.address}, ${s.city}` : s.city}</span>
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-white/50">
                      <Clock className="h-3.5 w-3.5 text-[#E8C67D]" /> {s.open_time} – {s.close_time}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3.5">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-white/45">
                          {s.service_count} service{s.service_count === 1 ? '' : 's'}
                        </p>
                        <p className="text-sm font-extrabold text-emerald-300">
                          {Number(s.starting_price) > 0 ? `From ${formatINR(s.starting_price)}` : 'View Menu'}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#F2A7C3]/15 px-3 py-2 text-xs font-bold text-[#F2A7C3] group-hover:bg-[#F2A7C3] group-hover:text-[#0B090C] transition">
                        Book <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
