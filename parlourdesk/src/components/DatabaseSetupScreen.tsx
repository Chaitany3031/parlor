import { useState } from 'react';
import { Database, Copy, Check, RefreshCw, Sparkles, ExternalLink, ShieldCheck } from 'lucide-react';
import { SETUP_SQL } from '../lib/setupSql';
import { SUPABASE_URL } from '../lib/config';

interface DatabaseSetupScreenProps {
  errorMessage?: string;
  checking: boolean;
  onRecheck: () => void;
}

export function DatabaseSetupScreen({ errorMessage, checking, onRecheck }: DatabaseSetupScreenProps) {
  const [copied, setCopied] = useState(false);

  const projectRef = SUPABASE_URL.replace(/^https?:\/\//, '').split('.')[0];
  const sqlEditorUrl = `https://supabase.com/dashboard/project/${projectRef}/sql/new`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(SETUP_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = SETUP_SQL;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div className="hero-mesh min-h-screen px-4 py-10">
      <div className="mx-auto max-w-4xl animate-fade-up">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">ParlourDesk</h1>
            <p className="text-xs text-white/55">One-Time Database Setup</p>
          </div>
        </div>

        <div className="glass-card-strong rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F2A7C3]/15 text-[#F2A7C3]">
                <Database className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-white">Connect your database</h2>
                <p className="mt-1 text-sm text-white/65">
                  The ParlourDesk tables are not created in your Supabase project yet. Paste this safe, idempotent SQL
                  script once and your entire multi-salon SaaS will go live instantly.
                </p>
              </div>
            </div>

            <a
              href={sqlEditorUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-4 py-2 text-xs font-bold text-[#F2A7C3] hover:bg-[#F2A7C3]/20 transition"
            >
              Open SQL Editor <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {errorMessage && (
            <div className="mt-5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              Supabase response: {errorMessage}
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { step: '1', title: 'Open Supabase', desc: 'Go to your Supabase project → SQL Editor → New Query.' },
              { step: '2', title: 'Paste & Run', desc: 'Click "Copy SQL" below, paste it into the editor, and click Run.' },
              { step: '3', title: 'Check again', desc: 'Return here and click "I\'ve run it — Check again" below.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-white/10 bg-black/35 p-4">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-xs font-extrabold text-[#0B090C]">
                  {item.step}
                </span>
                <h3 className="mt-2.5 text-sm font-bold text-white">{item.title}</h3>
                <p className="mt-1 text-xs text-white/60 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl border border-white/12 bg-[#070608]">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                supabase-setup.sql (safe to re-run, salon-prefixed tables)
              </div>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2A7C3]/15 px-3 py-1.5 text-xs font-bold text-[#F2A7C3] hover:bg-[#F2A7C3]/25 transition"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy SQL
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-72 overflow-auto p-4 text-[11px] leading-relaxed text-emerald-200/90 font-mono">
              {SETUP_SQL}
            </pre>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-white/50">
              Tip: Turn <strong className="text-white/75">Confirm email OFF</strong> in Authentication → Providers →
              Email so new salon owners log in instantly.
            </p>
            <button
              onClick={onRecheck}
              disabled={checking}
              className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : "I've run it — Check again"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
