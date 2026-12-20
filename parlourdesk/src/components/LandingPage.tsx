import { useState } from 'react';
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
} from 'lucide-react';
import { FLAGSHIP_SALON, SAAS_PLANS } from '../lib/config';
import { formatINR } from '../lib/format';
import { AnimatedCounter } from './AnimatedCounter';

interface LandingPageProps {
  onStartTrial: (plan?: 'basic' | 'pro') => void;
  onLogin: (mode?: 'owner' | 'client') => void;
  onExplore: () => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

const FEATURES = [
  {
    icon: Users,
    title: 'Client Memberships & Notes',
    desc: 'Track client photos, skin type, beauty preferences, active packages, and auto-calculated expiry dates.',
  },
  {
    icon: CalendarCheck,
    title: 'Appointment Book & Services',
    desc: 'Schedule bridal, facial, hair, and spa bookings with slot selection, stylists, and auto-summed pricing.',
  },
  {
    icon: MessageCircle,
    title: 'WhatsApp Reminders & Receipts',
    desc: 'One-tap renewal reminders and glossy printable receipts sent straight to your client’s WhatsApp.',
  },
  {
    icon: QrCode,
    title: 'Check-in Desk Kiosk',
    desc: 'Big touch-friendly phone keypad at your reception. Green welcome for active clients, red alert if expired.',
  },
  {
    icon: Smartphone,
    title: 'Zero-Login Client App',
    desc: 'Clients enter Salon Code + Phone to see days left ring, visits calendar, care routine, and book on WhatsApp.',
  },
  {
    icon: BarChart3,
    title: 'Income & Mode Analytics',
    desc: 'Live 6-month revenue charts, Cash vs UPI vs Card split, new clients growth, and one-click CSV exports.',
  },
  {
    icon: Scissors,
    title: 'Stylists & Care Packages',
    desc: 'Assign clients to stylists and share 6-day Bridal, Glow & Hair Care rituals directly inside the client app.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for Local Multi-Salon SaaS',
    desc: 'Super Admin dashboard with Razorpay links, payment approvals, suspension lockouts, and strict RLS security.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Earlier we lost track of monthly facial packages in paper diaries. Now ParlourDesk sends WhatsApp reminders and prints receipts in 10 seconds!',
    name: 'Angels Beauty Parlour & Spa',
    city: 'Uran, Navi Mumbai',
    role: 'Flagship Partner',
  },
  {
    quote:
      'My clients love entering our Salon Code to check their bridal prep steps and remaining days. It makes our salon look like a luxury chain.',
    name: 'Snehal Beauty Studio',
    city: 'Panvel, Navi Mumbai',
    role: 'Pro Plan Owner',
  },
  {
    quote:
      'The check-in desk and UPI/Cash revenue report saved me hours every Sunday. Worth ten times the ₹999 price.',
    name: 'Aroma Glow Salon & Spa',
    city: 'Kharghar, Navi Mumbai',
    role: 'Pro Plan Owner',
  },
];

const FAQS = [
  {
    q: 'Can I use ParlourDesk on my mobile phone?',
    a: 'Yes! ParlourDesk is an installable PWA designed for Indian salon owners who run everything from Android or iPhone. Tap "Install App" to add it to your home screen full-screen.',
  },
  {
    q: 'Do my clients need to create an account or remember a password?',
    a: 'No. Clients simply tap "Client App Login", enter your 6-character Salon Code and their 10-digit mobile number to view their plan, visits, appointments, and care steps.',
  },
  {
    q: 'Is my client and income data private from other salons?',
    a: '100% private. Every table is locked down with Supabase PostgreSQL Row Level Security (RLS), so each salon owner can strictly access only their own business records.',
  },
  {
    q: 'How do payments and renewals work?',
    a: 'You start with a 14-day free trial (no card required). To continue, pay ₹499 (Basic) or ₹999 (Pro) via the Razorpay link in your Subscription tab and tap "I have paid" for instant activation.',
  },
  {
    q: 'Can I test the app before adding real clients?',
    a: 'Yes! Inside Settings, click "Load Demo Data" to populate 15 realistic Indian salon clients, stylists, services, appointments, and 6-month income charts. Clear demo data anytime with one click.',
  },
];

export function LandingPage({ onStartTrial, onLogin, onExplore, canInstall, onInstallApp }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="hero-mesh min-h-screen text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#0B090C]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white">ParlourDesk</span>
              <span className="ml-2 hidden rounded-full border border-[#E8C67D]/30 bg-[#E8C67D]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E8C67D] sm:inline-block">
                India SaaS
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-white/70 md:flex">
            <button onClick={onExplore} className="text-[#F2A7C3] font-semibold hover:text-white transition">Explore Salons</button>
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#pricing" className="hover:text-white transition">Pricing</a>
            <a href="#faq" className="hover:text-white transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {canInstall && (
              <button
                onClick={onInstallApp}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-3 py-2 text-xs font-bold text-[#F2A7C3] hover:bg-[#F2A7C3]/20 transition"
              >
                <Download className="h-3.5 w-3.5" /> Install App
              </button>
            )}
            <button
              onClick={() => onLogin('owner')}
              className="rounded-xl border border-white/15 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white/90 hover:bg-white/5 transition"
            >
              Login
            </button>
            <button
              onClick={() => onStartTrial('pro')}
              className="btn-primary rounded-xl px-4 py-2 text-xs sm:text-sm"
            >
              Start Free Trial
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F2A7C3]/30 bg-[#F2A7C3]/10 px-4 py-1.5 text-xs font-semibold text-[#F2A7C3]">
            <Sparkles className="h-3.5 w-3.5" />
            Built with {FLAGSHIP_SALON.name} · Uran, Navi Mumbai
          </div>
          <h1 className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl">
            Run Your Beauty Parlour{' '}
            <span className="bg-gradient-to-r from-[#F2A7C3] via-[#F7D7C4] to-[#E8C67D] bg-clip-text text-transparent">
              on Autopilot
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/68 sm:text-lg">
            Client memberships, bridal &amp; spa appointments, WhatsApp fee reminders, instant receipts, reception
            check-ins, and income reports — all inside one luxury mobile-first app made for Indian salons.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
            <button
              onClick={onExplore}
              className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-sm sm:w-auto sm:text-base"
            >
              Explore &amp; Book Salons <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => onStartTrial('pro')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F2A7C3]/40 bg-[#F2A7C3]/10 px-6 py-3.5 text-sm font-bold text-[#F2A7C3] hover:bg-[#F2A7C3]/20 transition sm:w-auto sm:text-base"
            >
              Start 14-Day Free Trial
            </button>
            <button
              onClick={() => onLogin('client')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#E8C67D]/30 bg-[#E8C67D]/10 px-6 py-3.5 text-sm font-bold text-[#E8C67D] hover:bg-[#E8C67D]/20 transition sm:w-auto"
            >
              Client App
            </button>
            <button
              onClick={() => onLogin('owner')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.03] px-6 py-3.5 text-sm font-bold text-white hover:bg-white/[0.07] transition sm:w-auto"
            >
              Owner Login
            </button>
          </div>
          <p className="mt-3 text-xs text-white/45">
            No credit card required · Works on Android, iPhone &amp; Desktop · ₹499/mo after trial
          </p>
        </div>

        {/* Animated Dashboard Preview Mockup */}
        <div className="mx-auto mt-14 max-w-5xl animate-fade-up">
          <div className="glass-card-strong overflow-hidden rounded-3xl p-4 sm:p-6 shadow-[0_30px_90px_rgba(242,167,195,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C] font-bold">
                  A
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">{FLAGSHIP_SALON.name}</p>
                  <p className="text-[11px] text-white/55">Salon Code: <span className="font-mono text-[#E8C67D]">ANG84K</span> · Uran, Navi Mumbai</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                ● Live Preview
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Active Clients', value: 148, prefix: '', color: 'text-[#F2A7C3]' },
                { label: 'Renewals Due', value: 7, prefix: '', color: 'text-amber-300' },
                { label: 'Today Bookings', value: 14, prefix: '', color: 'text-sky-300' },
                { label: 'Month Income', value: 184500, prefix: '₹', color: 'text-emerald-300' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-white/8 bg-black/40 p-4">
                  <p className="text-[11px] font-medium text-white/55">{s.label}</p>
                  <p className={`mt-1.5 text-xl sm:text-2xl font-extrabold ${s.color}`}>
                    <AnimatedCounter value={s.value} prefix={s.prefix} formatINR />
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="md:col-span-2 rounded-2xl border border-white/8 bg-black/35 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white/80">6-Month Income Growth</span>
                  <span className="text-[11px] text-emerald-300 font-semibold">+28% this month</span>
                </div>
                <div className="mt-4 flex h-28 items-end gap-2 sm:gap-3">
                  {[52, 68, 61, 79, 86, 100].map((h, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                      <div
                        className="w-full rounded-t-lg bg-gradient-to-t from-[#F2A7C3]/40 to-[#E8C67D]"
                        style={{ height: `${h}%` }}
                      />
                      <span className="text-[10px] text-white/45">
                        {['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/8 bg-black/35 p-4">
                <p className="text-xs font-bold text-white/80">Quick WhatsApp Queue</p>
                <div className="mt-3 space-y-2.5">
                  {[
                    { name: 'Neha Patil', due: '2 days left', amt: '₹1,499' },
                    { name: 'Ritu Kulkarni', due: 'Tomorrow', amt: '₹1,499' },
                    { name: 'Sneha Deshmukh', due: '5d overdue', amt: '₹3,999' },
                  ].map((r) => (
                    <div key={r.name} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{r.name}</p>
                        <p className="text-[10px] text-amber-300">{r.due}</p>
                      </div>
                      <span className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        {r.amt}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Local Business Card */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="glass-card flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 border-[#E8C67D]/25">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#E8C67D]">Flagship Launch Partner</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">{FLAGSHIP_SALON.name}</h2>
            <p className="mt-2 flex items-start gap-2 text-sm text-white/65">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F2A7C3]" />
              {FLAGSHIP_SALON.address}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={FLAGSHIP_SALON.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/5 transition"
            >
              <MapPin className="h-4 w-4 text-[#F2A7C3]" /> View on Maps
            </a>
            <button
              onClick={() => onStartTrial('pro')}
              className="btn-primary rounded-xl px-5 py-2.5 text-sm"
            >
              Get ParlourDesk for Your Salon
            </button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#F2A7C3]">Everything You Need</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Crafted for modern Indian parlours &amp; spas
          </h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass-card rounded-2xl p-5 hover:border-[#F2A7C3]/35 transition">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3]/20 to-[#E8C67D]/15 text-[#F2A7C3]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-white">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/60">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E8C67D]">Simple 3-Step Launch</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Go live in under 3 minutes
          </h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Create your salon account',
              desc: 'Enter your parlour name, city & phone. Get a unique 6-character Salon Code and 14-day Pro trial instantly.',
            },
            {
              step: '02',
              title: 'Add services & clients',
              desc: 'Load our ready Angels Signature Menu in one click, add stylists, or import clients with photo & expiry dates.',
            },
            {
              step: '03',
              title: 'Automate reminders & income',
              desc: 'Send one-tap WhatsApp fee reminders, issue printable receipts, and watch monthly income grow from your phone.',
            },
          ].map((item) => (
            <div key={item.step} className="glass-card rounded-3xl p-6">
              <span className="font-display text-4xl font-bold text-[#F2A7C3]/40">{item.step}</span>
              <h3 className="mt-3 text-lg font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/60">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#F2A7C3]">Transparent Pricing</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Simple plans built for local salons
          </h2>
          <p className="mt-2 text-sm text-white/60">Every plan starts with a 14-day free trial.</p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {(['basic', 'pro'] as const).map((key) => {
            const p = SAAS_PLANS[key];
            const isPopular = 'popular' in p && p.popular;
            return (
              <div
                key={p.id}
                className={`relative rounded-3xl p-7 ${
                  isPopular
                    ? 'glass-card-strong border-[#F2A7C3]/50 shadow-[0_20px_70px_rgba(242,167,195,0.14)]'
                    : 'glass-card'
                }`}
              >
                {isPopular && (
                  <span className="absolute -top-3.5 right-6 rounded-full bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0B090C]">
                    Most Popular
                  </span>
                )}
                <h3 className="text-xl font-bold text-white">{p.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-white">{formatINR(p.price)}</span>
                  <span className="text-sm text-white/55">/month</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-white/80">
                  {p.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F2A7C3]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => onStartTrial(p.id)}
                  className={`mt-7 w-full rounded-2xl py-3 text-sm font-bold transition ${
                    isPopular
                      ? 'btn-primary'
                      : 'border border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.1]'
                  }`}
                >
                  Start 14-Day Free Trial ({p.name})
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-[#E8C67D]">Salon Owners Love It</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Trusted across Navi Mumbai &amp; India
          </h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div key={t.name} className="glass-card rounded-3xl p-6">
              <div className="flex gap-1 text-[#E8C67D]">
                {[0, 1, 2, 3, 4].map((s) => (
                  <Star key={s} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-white/75">“{t.quote}”</p>
              <div className="mt-5 border-t border-white/8 pt-4">
                <p className="text-sm font-bold text-white">{t.name}</p>
                <p className="text-xs text-white/50">
                  {t.role} · {t.city}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 className="text-center font-display text-3xl font-bold text-white">Frequently Asked Questions</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="glass-card overflow-hidden rounded-2xl">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#F2A7C3] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && <p className="px-5 pb-4 text-sm leading-relaxed text-white/65">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/8 bg-black/35 px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row sm:px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-white">ParlourDesk</p>
              <p className="text-[11px] text-white/45">Made with care for Indian Beauty Parlours &amp; Spas</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-white/55">
            <button onClick={onExplore} className="hover:text-white transition">Explore Salons</button>
            <button onClick={() => onLogin('owner')} className="hover:text-white transition">Owner / Admin Login</button>
            <button onClick={() => onLogin('client')} className="hover:text-white transition">Client Portal</button>
            <a href={FLAGSHIP_SALON.mapsUrl} target="_blank" rel="noreferrer" className="hover:text-white transition">
              Angels Parlour (Uran)
            </a>
            <span>© {new Date().getFullYear()} ParlourDesk</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
