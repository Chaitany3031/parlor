import { useEffect, useState } from 'react';
import { Delete, ArrowLeft, CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { Client, Salon } from '../../types';
import { cleanIndianPhone, daysUntil, formatINR, getInitials, isWalkinPlan } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';

interface CheckinDeskProps {
  salon: Salon;
  clients: Client[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
}

type ResultState =
  | { type: 'welcome'; client: Client; daysLeft: number }
  | { type: 'expired'; client: Client }
  | { type: 'not_found'; phone: string }
  | { type: 'error'; message: string }
  | null;

export function CheckinDesk({ salon, clients, onBack, onRefresh }: CheckinDeskProps) {
  const [digits, setDigits] = useState('');
  const [result, setResult] = useState<ResultState>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => {
      setResult(null);
      setDigits('');
    }, 4000);
    return () => clearTimeout(timer);
  }, [result]);

  async function handleCheckIn() {
    const clean = cleanIndianPhone(digits);
    if (clean.length < 10) return;
    setChecking(true);

    const found = clients.find((c) => cleanIndianPhone(c.phone) === clean);
    if (!found) {
      setResult({ type: 'not_found', phone: clean });
      setChecking(false);
      return;
    }

    const walkin = isWalkinPlan(found.plan);
    const left = walkin ? -1 : daysUntil(found.expiry_date);
    if (!walkin && left < 0) {
      setResult({ type: 'expired', client: found });
      setChecking(false);
      return;
    }

    const { error: visitErr } = await supabase.from('salon_visits').insert({
      salon_id: salon.id,
      client_id: found.id,
      service_note: walkin ? 'Walk-in Visit Check-in' : `${found.plan} Visit Check-in`,
      is_demo: false,
    });
    if (visitErr) {
      setResult({ type: 'error', message: getErrorMessage(visitErr, 'Could not save check-in. Please retry.') });
      setChecking(false);
      return;
    }
    setResult({ type: 'welcome', client: found, daysLeft: left });
    setChecking(false);
    void onRefresh();
  }

  function pressKey(k: string) {
    if (digits.length >= 10) return;
    setDigits((prev) => prev + k);
  }

  // Full-screen Result Overlay
  if (result) {
    const isOk = result.type === 'welcome';
    return (
      <div
        onClick={() => {
          setResult(null);
          setDigits('');
        }}
        className={`fixed inset-0 z-[95] flex cursor-pointer flex-col items-center justify-center p-6 text-center transition ${
          isOk
            ? 'bg-gradient-to-br from-emerald-950 via-[#07261B] to-[#0B090C]'
            : 'bg-gradient-to-br from-rose-950 via-[#2C0A15] to-[#0B090C]'
        }`}
      >
        {result.type === 'welcome' && (
          <div className="animate-fade-up max-w-md">
            {result.client.photo_url ? (
              <img
                src={result.client.photo_url}
                alt={result.client.name}
                className="mx-auto h-32 w-32 rounded-3xl border-4 border-emerald-400 object-cover shadow-2xl"
              />
            ) : (
              <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-3xl border-4 border-emerald-400 bg-emerald-500/20 text-4xl font-extrabold text-emerald-200">
                {getInitials(result.client.name)}
              </div>
            )}
            <CheckCircle2 className="mx-auto mt-6 h-12 w-12 text-emerald-400" />
            <h1 className="mt-3 font-display text-4xl font-bold text-white">Welcome {result.client.name}!</h1>
            <p className="mt-2 text-xl font-bold text-emerald-300">
              {isWalkinPlan(result.client.plan)
                ? 'Walk-in Client · Enjoy your visit!'
                : `${result.daysLeft} day${result.daysLeft === 1 ? '' : 's'} left on ${result.client.plan}`}
            </p>
            <p className="mt-6 text-xs text-white/55">Visit checked in · Resetting in 4 seconds...</p>
          </div>
        )}

        {result.type === 'expired' && (
          <div className="animate-fade-up max-w-md">
            <AlertTriangle className="mx-auto h-20 w-20 text-rose-400" />
            <h1 className="mt-4 font-display text-4xl font-bold text-white">Plan Expired</h1>
            <p className="mt-2 text-lg text-rose-200">
              {result.client.name}, please renew <strong>{formatINR(result.client.fee)}</strong> at the reception desk.
            </p>
            <p className="mt-6 text-xs text-white/55">Tap anywhere to reset · Auto-reset in 4 seconds</p>
          </div>
        )}

        {result.type === 'not_found' && (
          <div className="animate-fade-up max-w-md">
            <AlertTriangle className="mx-auto h-20 w-20 text-amber-400" />
            <h1 className="mt-4 font-display text-3xl font-bold text-white">Number Not Found</h1>
            <p className="mt-2 text-base text-amber-200">
              +91 {result.phone} is not registered at {salon.salon_name}. Please contact the front desk.
            </p>
            <p className="mt-6 text-xs text-white/55">Tap anywhere to reset</p>
          </div>
        )}

        {result.type === 'error' && (
          <div className="animate-fade-up max-w-md">
            <AlertTriangle className="mx-auto h-20 w-20 text-rose-400" />
            <h1 className="mt-4 font-display text-3xl font-bold text-white">Check-in Not Saved</h1>
            <p className="mt-2 text-sm text-rose-200 break-words">{result.message}</p>
            <p className="mt-6 text-xs text-white/55">Tap anywhere to try again</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="hero-mesh fixed inset-0 z-[75] flex flex-col items-center justify-between p-4 sm:p-8">
      <div className="flex w-full max-w-md items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white/80 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" /> Exit Kiosk
        </button>
        <div className="flex items-center gap-2 text-xs font-bold text-[#E8C67D]">
          <Sparkles className="h-4 w-4" /> Check-in Desk
        </div>
      </div>

      <div className="w-full max-w-sm animate-fade-up text-center">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{salon.salon_name}</h1>
        <p className="mt-1 text-xs text-white/55">Enter your 10-digit mobile number to check in</p>

        <div className="mt-6 rounded-2xl border border-[#F2A7C3]/35 bg-black/55 px-4 py-4 text-3xl font-extrabold tracking-[0.2em] text-white tabular-nums">
          {digits ? digits : <span className="text-white/20">98XXXXXXXX</span>}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
            <button
              key={k}
              onClick={() => pressKey(k)}
              className="glass-card h-16 rounded-2xl text-2xl font-bold text-white hover:bg-white/10 active:scale-95 transition"
            >
              {k}
            </button>
          ))}
          <button
            onClick={() => setDigits('')}
            className="glass-card h-16 rounded-2xl text-xs font-bold uppercase text-white/60 hover:text-white active:scale-95 transition"
          >
            Clear
          </button>
          <button
            onClick={() => pressKey('0')}
            className="glass-card h-16 rounded-2xl text-2xl font-bold text-white hover:bg-white/10 active:scale-95 transition"
          >
            0
          </button>
          <button
            onClick={() => setDigits((prev) => prev.slice(0, -1))}
            className="glass-card flex h-16 items-center justify-center rounded-2xl text-white/70 hover:text-white active:scale-95 transition"
            aria-label="Backspace"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>

        <button
          onClick={handleCheckIn}
          disabled={digits.length < 10 || checking}
          className="btn-primary mt-5 w-full rounded-2xl py-4 text-base disabled:opacity-40"
        >
          {checking ? 'Checking...' : 'Check In'}
        </button>
      </div>

      <p className="text-[11px] text-white/35">Salon Code: {salon.salon_code} · Powered by ParlourDesk</p>
    </div>
  );
}
