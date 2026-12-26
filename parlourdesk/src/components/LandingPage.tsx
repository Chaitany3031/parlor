import { useMemo, useState } from 'react';
import {
  Sparkles,
  Users,
  MessageCircle,
  CalendarCheck,
  QrCode,
  BarChart3,
  Scissors,
  Smartphone,
  ShieldCheck,
  Check,
  ChevronDown,
  MapPin,
  Download,
  ArrowRight,
  Star,
  Phone,
  Clock,
  Instagram,
  ExternalLink,
  X,
  Play,
} from 'lucide-react';
import { SAAS_PLANS } from '../lib/config';
import { buildWhatsAppUrl, formatINR } from '../lib/format';
import { CmsFeatureIcon, SiteCms } from '../types/cms';
import { getInstagramEmbedUrl } from '../lib/defaultCms';
import { AnimatedCounter } from './AnimatedCounter';

const FEATURE_ICON_MAP: Record<CmsFeatureIcon, typeof Users> = {
  users: Users,
  calendar: CalendarCheck,
  message: MessageCircle,
  qr: QrCode,
  smartphone: Smartphone,
  chart: BarChart3,
  scissors: Scissors,
  shield: ShieldCheck,
  sparkles: Sparkles,
};

interface LandingPageProps {
  cms: SiteCms;
  onStartTrial: (plan?: 'basic' | 'pro') => void;
  onLogin: (mode?: 'owner' | 'client') => void;
  onExplore: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

function isGalleryVideo(item: { image_url: string; media_type?: 'image' | 'video' }): boolean {
  return item.media_type === 'video' || /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(item.image_url.trim());
}

export function LandingPage({ cms, onStartTrial, onLogin, onExplore, canInstall, onInstallApp }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [galleryCat, setGalleryCat] = useState('All');
  const [lightboxItem, setLightboxItem] = useState<{ url: string; caption: string; isVideo: boolean } | null>(null);

  const galleryCategories = useMemo(() => {
    const s = new Set([...(cms.gallery_categories || []), ...cms.gallery.map((g) => g.category)].filter(Boolean));
    return ['All', ...Array.from(s)];
  }, [cms.gallery, cms.gallery_categories]);

  const visibleGallery = useMemo(() => {
    if (galleryCat === 'All') return cms.gallery;
    return cms.gallery.filter((g) => g.category === galleryCat);
  }, [cms.gallery, galleryCat]);

  const activeReviews = useMemo(
    () => cms.reviews.filter((r) => r.active && r.review_text.trim().length > 0 && r.reviewer_name.trim().length > 0),
    [cms.reviews]
  );

  const waBookMsg = `Hi ${cms.brand_name}! I visited your website and would like to book an appointment / enquire about bridal & spa packages. ✨`;

  return (
    <div className="hero-mesh min-h-screen text-white">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B090C]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            {cms.logo_url ? (
              <img
                src={cms.logo_url}
                alt={cms.brand_name}
                className="h-9 w-9 shrink-0 rounded-xl border border-[#E8C67D]/35 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                <Sparkles className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <span className="block truncate font-display text-sm sm:text-base font-bold leading-tight text-white">
                {cms.brand_name}
              </span>
              <span className="hidden truncate text-[10px] text-[#E8C67D]/85 sm:block">{cms.brand_tagline}</span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-white/75 lg:flex">
            {cms.sections.gallery && <a href="#gallery" className="hover:text-white transition">Gallery</a>}
            {cms.sections.instagram && <a href="#instagram" className="hover:text-white transition">Instagram</a>}
            {cms.sections.reviews && <a href="#reviews" className="hover:text-white transition">Reviews</a>}
            <button onClick={onExplore} className="text-[#F2A7C3] hover:text-white transition">Explore Salons</button>
            {cms.sections.saas_pricing && <a href="#for-salons" className="hover:text-white transition">For Salons</a>}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {canInstall && (
              <button
                onClick={onInstallApp}
                className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-2.5 py-2 text-[11px] font-bold text-[#F2A7C3]"
              >
                <Download className="h-3.5 w-3.5" /> App
              </button>
            )}
            <button
              onClick={() => onLogin('owner')}
              className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/5"
            >
              Login
            </button>
            <a
              href={buildWhatsAppUrl(cms.store_phone, waBookMsg)}
              target="_blank"
              rel="noreferrer"
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Book Now</span>
            </a>
          </div>
        </div>
      </header>

      {/* Flagship Store Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pt-16">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F2A7C3]/30 bg-[#F2A7C3]/10 px-4 py-1.5 text-xs font-semibold text-[#F2A7C3]">
              <Sparkles className="h-3.5 w-3.5" /> {cms.hero_badge}
            </div>

            <h1 className="mt-5 font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              {cms.hero_headline}{' '}
              <span className="bg-gradient-to-r from-[#F2A7C3] via-[#F7D7C4] to-[#E8C67D] bg-clip-text text-transparent">
                {cms.hero_highlight}
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm sm:text-base leading-relaxed text-white/70">
              {cms.hero_subheading}
            </p>

            {/* Quick Action Buttons */}
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={buildWhatsAppUrl(cms.store_phone, waBookMsg)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm"
              >
                <MessageCircle className="h-4 w-4" /> Book on WhatsApp
              </a>
              <button
                onClick={onExplore}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#F2A7C3]/40 bg-[#F2A7C3]/10 px-6 py-3.5 text-sm font-bold text-[#F2A7C3] hover:bg-[#F2A7C3]/20 transition"
              >
                Explore &amp; Book Online <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onLogin('client')}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#E8C67D]/30 bg-[#E8C67D]/10 px-5 py-3.5 text-sm font-bold text-[#E8C67D] hover:bg-[#E8C67D]/20 transition"
              >
                <Smartphone className="h-4 w-4" /> Client Card
              </button>
            </div>

            {/* Verified External Profile Badges */}
            <div className="mt-7 flex flex-wrap items-center gap-2.5 text-xs">
              <a
                href={cms.maps_url}
                target="_blank"
                rel="noreferrer"
                className="glass-card inline-flex items-center gap-2 rounded-xl px-3.5 py-2 font-semibold text-white hover:border-[#F2A7C3]/40 transition"
              >
                <MapPin className="h-3.5 w-3.5 text-[#F2A7C3]" /> Google Maps
                <ExternalLink className="h-3 w-3 text-white/40" />
              </a>
              <a
                href={cms.google_reviews_url}
                target="_blank"
                rel="noreferrer"
                className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-semibold text-[#E8C67D] hover:border-[#E8C67D]/40 transition"
              >
                <Star className="h-3.5 w-3.5 fill-current" /> {cms.google_reviews_count} Google Reviews
              </a>
              <a
                href={cms.justdial_url}
                target="_blank"
                rel="noreferrer"
                className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-semibold text-sky-300 hover:border-sky-400/40 transition"
              >
                Justdial {cms.justdial_rating}★ ({cms.justdial_reviews_count})
              </a>
              <a
                href={cms.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-semibold text-pink-300 hover:border-pink-400/40 transition"
              >
                <Instagram className="h-3.5 w-3.5" /> @{cms.instagram_handle}
              </a>
            </div>
          </div>

          {/* Flagship Store Info Card + Visual Mosaic */}
          <div className="lg:col-span-5 space-y-4 animate-fade-up">
            {cms.gallery.length >= 2 && (
              <div className="grid grid-cols-2 gap-3">
                {cms.gallery.slice(0, 2).map((item) => {
                  const vid = isGalleryVideo(item);
                  return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxItem({ url: item.image_url, caption: item.caption, isVideo: vid })}
                    className="group relative h-44 overflow-hidden rounded-3xl border border-white/12 bg-black/50"
                  >
                    {vid ? (
                      <video
                        src={item.image_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={item.image_url}
                        alt={item.caption}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    )}
                    {vid && (
                      <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-[#F2A7C3]">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 py-2 text-left text-[11px] font-semibold text-white">
                      {item.caption}
                    </span>
                  </button>
                  );
                })}
              </div>
            )}

            <div className="glass-card-strong rounded-3xl p-5 space-y-3 border-[#E8C67D]/25">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#E8C67D]">Visit Our Studio</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">{cms.brand_name}</h2>
                </div>
                <a
                  href={`tel:+91${cms.store_phone}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]"
                  aria-label="Call store"
                >
                  <Phone className="h-4 w-4" />
                </a>
              </div>
              <p className="flex items-start gap-2 text-xs text-white/70">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2A7C3]" /> {cms.store_address}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-white/70">
                  <Clock className="h-3.5 w-3.5 text-[#E8C67D]" /> {cms.store_hours}
                </span>
                <a href={`tel:+91${cms.store_phone}`} className="font-bold text-[#F2A7C3]">
                  {cms.store_display_phone}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Client Work Gallery */}
      {cms.sections.gallery && cms.gallery.length > 0 && (
        <section id="gallery" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#F2A7C3]">Portfolio Showcase</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">{cms.gallery_title}</h2>
              <p className="mt-1 text-xs text-white/60 max-w-xl">{cms.gallery_subtitle}</p>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {galleryCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setGalleryCat(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    galleryCat === cat ? 'bg-[#F2A7C3] text-[#0B090C]' : 'bg-white/[0.05] text-white/70 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleGallery.map((item) => {
              const vid = isGalleryVideo(item);
              return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem({ url: item.image_url, caption: item.caption, isVideo: vid })}
                className="group relative h-64 overflow-hidden rounded-3xl border border-white/10 bg-black/40 text-left"
              >
                {vid ? (
                  <video
                    src={item.image_url}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={item.image_url}
                    alt={item.caption}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
                {vid && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase text-[#F2A7C3] border border-[#F2A7C3]/35">
                    <Play className="h-3 w-3 fill-current" /> Video
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-4">
                  <span className="inline-block rounded-full bg-[#F2A7C3]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#F2A7C3]">
                    {item.category}
                  </span>
                  <p className="mt-1 text-sm font-bold text-white">{item.caption}</p>
                </div>
              </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Instagram Showcase (@priyathakur__makeover) */}
      {cms.sections.instagram && (
        <section id="instagram" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="glass-card-strong rounded-3xl p-6 sm:p-8 border-pink-400/20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 via-rose-500 to-amber-400 text-white shadow-lg">
                  <Instagram className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-pink-300">Latest Makeovers on Instagram</p>
                  <h2 className="font-display text-2xl font-bold text-white">@{cms.instagram_handle}</h2>
                  <p className="text-xs text-white/65">{cms.instagram_bio}</p>
                </div>
              </div>
              <a
                href={cms.instagram_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 px-5 py-3 text-xs font-bold text-white shadow-lg hover:opacity-95 transition"
              >
                <Instagram className="h-4 w-4" /> Follow @{cms.instagram_handle}
              </a>
            </div>

            {cms.instagram_posts.length > 0 ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {cms.instagram_posts.map((post) => {
                  const embedUrl = getInstagramEmbedUrl(post.url);
                  return (
                    <div key={post.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/50">
                      {embedUrl ? (
                        <iframe
                          src={embedUrl}
                          title={post.caption || 'Instagram Makeover Post'}
                          className="h-[460px] w-full bg-white"
                          loading="lazy"
                          allowTransparency
                        />
                      ) : (
                        <div className="flex h-48 items-center justify-center p-4 text-center text-xs text-white/60">
                          Unable to embed URL
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                        <span className="truncate text-white/75">{post.caption || 'View full reel on Instagram'}</span>
                        <a href={post.url} target="_blank" rel="noreferrer" className="shrink-0 font-bold text-pink-300 hover:underline">
                          Open →
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-white/10 bg-black/35 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-white/65">
                  View our bridal reels, party glam transformations &amp; before/after looks directly on Instagram.
                  <span className="block text-white/45 mt-0.5">
                    (Super Admin can paste individual Reel/Post URLs in <strong>/admin → Website CMS → Instagram</strong> to embed them live right here.)
                  </span>
                </p>
                <a
                  href={cms.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-pink-400/35 px-4 py-2 text-xs font-bold text-pink-300 hover:bg-pink-500/15"
                >
                  Open Instagram <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Real Google & Justdial Reviews */}
      {cms.sections.reviews && (
        <section id="reviews" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#E8C67D]">Verified Store Reviews</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">{cms.reviews_title}</h2>
              <p className="mt-1 text-xs text-white/60">{cms.reviews_subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={cms.google_reviews_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0B090C] hover:bg-white/90 transition"
              >
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {cms.google_reviews_count} Google Reviews
              </a>
              <a
                href={cms.justdial_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/20"
              >
                Justdial ({cms.justdial_rating}★ · {cms.justdial_reviews_count} Ratings)
              </a>
            </div>
          </div>

          {activeReviews.length > 0 ? (
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {activeReviews.map((rev) => (
                <div key={rev.id} className="glass-card flex flex-col justify-between rounded-3xl p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-0.5 text-[#E8C67D]">
                        {Array.from({ length: Math.round(rev.rating) }).map((_, i) => (
                          <Star key={i} className="h-4 w-4 fill-current" />
                        ))}
                      </div>
                      <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold text-white/65">
                        {rev.source}
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-white/80">“{rev.review_text}”</p>
                  </div>
                  <div className="mt-5 border-t border-white/8 pt-3.5">
                    <p className="text-sm font-bold text-white">{rev.reviewer_name}</p>
                    {rev.date_label && <p className="text-[11px] text-white/45">{rev.date_label}</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-card mt-8 rounded-3xl p-8 text-center">
              <div className="mx-auto flex justify-center gap-1 text-[#E8C67D]">
                {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-5 w-5 fill-current" />)}
              </div>
              <h3 className="mt-3 text-lg font-bold text-white">
                Read all {cms.google_reviews_count} original Google Reviews &amp; {cms.justdial_reviews_count} Justdial Ratings
              </h3>
              <p className="mx-auto mt-1 max-w-lg text-xs text-white/60">
                To display verbatim customer reviews right on this page, Super Admin can paste the exact 6 Google reviews in{' '}
                <strong>/admin → Website CMS → Reviews</strong>.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <a href={cms.google_reviews_url} target="_blank" rel="noreferrer" className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs">
                  View on Google Maps <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a href={cms.justdial_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10">
                  View on Justdial <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </section>
      )}

      {/* B2B Multi-Salon SaaS Showcase Section */}
      {(cms.sections.saas_features || cms.sections.saas_pricing) && (
        <section id="for-salons" className="border-t border-white/8 bg-black/25 px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-12">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C67D]/30 bg-[#E8C67D]/10 px-4 py-1.5 text-xs font-bold text-[#E8C67D]">
                <Sparkles className="h-3.5 w-3.5" /> {cms.saas_badge}
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
                {cms.saas_heading}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-white/65">{cms.saas_subheading}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button onClick={() => onStartTrial('pro')} className="btn-primary rounded-2xl px-7 py-3 text-sm">
                  Start 14-Day Free Trial
                </button>
                <button onClick={() => onLogin('owner')} className="rounded-2xl border border-white/15 px-6 py-3 text-sm font-bold text-white hover:bg-white/5">
                  Salon Owner Login
                </button>
              </div>
            </div>

            {/* Compact Live SaaS Stats Preview */}
            <div className="mx-auto max-w-4xl glass-card-strong rounded-3xl p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Active Clients', value: 148, prefix: '', color: 'text-[#F2A7C3]' },
                { label: 'Renewals Due', value: 7, prefix: '', color: 'text-amber-300' },
                { label: 'Today Bookings', value: 14, prefix: '', color: 'text-sky-300' },
                { label: 'Month Income', value: 184500, prefix: '₹', color: 'text-emerald-300' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-white/8 bg-black/40 p-4">
                  <p className="text-[11px] font-medium text-white/55">{s.label}</p>
                  <p className={`mt-1 text-xl sm:text-2xl font-extrabold ${s.color}`}>
                    <AnimatedCounter value={s.value} prefix={s.prefix} formatINR />
                  </p>
                </div>
              ))}
            </div>

            {cms.sections.saas_features && cms.features.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {cms.features.map((f) => {
                  const Icon = FEATURE_ICON_MAP[f.icon] || Sparkles;
                  return (
                    <div key={f.id || f.title} className="glass-card rounded-2xl p-5 hover:border-[#F2A7C3]/35 transition">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3]/20 to-[#E8C67D]/15 text-[#F2A7C3]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3.5 text-sm font-bold text-white">{f.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-white/60">{f.desc}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {cms.sections.saas_pricing && (
              <div className="mx-auto max-w-4xl grid gap-6 md:grid-cols-2">
                {(['basic', 'pro'] as const).map((key) => {
                  const p = SAAS_PLANS[key];
                  const isPopular = 'popular' in p && p.popular;
                  return (
                    <div
                      key={p.id}
                      className={`relative rounded-3xl p-7 ${
                        isPopular ? 'glass-card-strong border-[#F2A7C3]/50' : 'glass-card'
                      }`}
                    >
                      {isPopular && (
                        <span className="absolute -top-3 right-6 rounded-full bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] px-3 py-0.5 text-[10px] font-extrabold uppercase text-[#0B090C]">
                          Most Popular
                        </span>
                      )}
                      <h3 className="text-xl font-bold text-white">{p.name}</h3>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-4xl font-extrabold text-white">{formatINR(p.price)}</span>
                        <span className="text-sm text-white/55">/month</span>
                      </div>
                      <ul className="mt-5 space-y-2.5 text-sm text-white/80">
                        {p.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F2A7C3]" /> {feat}
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={() => onStartTrial(p.id)}
                        className={`mt-6 w-full rounded-2xl py-3 text-sm font-bold transition ${
                          isPopular ? 'btn-primary' : 'border border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.1]'
                        }`}
                      >
                        Start 14-Day Free Trial ({p.name})
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* FAQ */}
      {cms.sections.faq && cms.faqs.length > 0 && (
        <section id="faq" className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <h2 className="text-center font-display text-3xl font-bold text-white">Frequently Asked Questions</h2>
          <div className="mt-8 space-y-3">
            {cms.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={`${item.q}-${idx}`} className="glass-card overflow-hidden rounded-2xl">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-[#F2A7C3] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="px-5 pb-4 text-sm leading-relaxed text-white/65">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-white/8 bg-black/40 px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row sm:px-2">
          <div className="flex items-center gap-2.5">
            {cms.logo_url ? (
              <img src={cms.logo_url} alt={cms.brand_name} className="h-8 w-8 rounded-lg object-cover" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                <Sparkles className="h-4 w-4" />
              </div>
            )}
            <div>
              <p className="font-display text-sm font-bold text-white">{cms.brand_name}</p>
              <p className="text-[11px] text-white/45">{cms.footer_note}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-white/55">
            <button onClick={onExplore} className="hover:text-white transition">Explore Salons</button>
            <a href={cms.maps_url} target="_blank" rel="noreferrer" className="hover:text-white transition">Maps</a>
            <a href={cms.justdial_url} target="_blank" rel="noreferrer" className="hover:text-white transition">Justdial</a>
            <a href={cms.instagram_url} target="_blank" rel="noreferrer" className="hover:text-white transition">Instagram</a>
            <button onClick={() => onLogin('client')} className="hover:text-white transition">Client App</button>
            <button onClick={() => onLogin('owner')} className="hover:text-white transition">Owner / Admin Login</button>
          </div>
        </div>
      </footer>

      {/* Lightbox Zoom Modal (Photos & Videos) */}
      {lightboxItem && (
        <div
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative max-w-3xl w-full">
            <button
              onClick={() => setLightboxItem(null)}
              className="absolute -top-11 right-0 rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
            {lightboxItem.isVideo ? (
              <video
                src={lightboxItem.url}
                controls
                autoPlay
                playsInline
                className="max-h-[80vh] w-full rounded-2xl bg-black object-contain"
              />
            ) : (
              <img src={lightboxItem.url} alt={lightboxItem.caption} className="max-h-[80vh] w-full rounded-2xl object-contain" />
            )}
            <p className="mt-3 text-center text-sm font-semibold text-white/85">{lightboxItem.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
