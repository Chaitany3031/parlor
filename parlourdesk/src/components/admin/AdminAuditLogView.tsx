import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  History,
  Search,
  RefreshCw,
  Download,
  Copy,
  Check,
  Database,
} from 'lucide-react';
import { AdminAuditLog } from '../../types';
import { AUDIT_LOG_SQL } from '../../lib/auditLog';
import { downloadCSV, formatDateTime } from '../../lib/format';
import { getErrorMessage, isMissingTableError, supabase } from '../../lib/supabase';

interface AdminAuditLogViewProps {
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ACTION_META: Record<string, { label: string; color: string }> = {
  activate_salon: { label: 'Activated +30d', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' },
  extend_trial: { label: 'Trial +7d', color: 'bg-amber-500/15 text-amber-300 border-amber-400/25' },
  suspend_salon: { label: 'Suspended', color: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
  unsuspend_salon: { label: 'Unsuspended', color: 'bg-sky-500/15 text-sky-300 border-sky-400/25' },
  delete_salon: { label: 'Salon Deleted', color: 'bg-rose-700/30 text-rose-200 border-rose-400/40' },
  approve_payment: { label: 'Payment Approved', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' },
  reject_payment: { label: 'Payment Rejected', color: 'bg-rose-500/15 text-rose-300 border-rose-400/25' },
  toggle_free_access: { label: 'Free Access', color: 'bg-teal-500/15 text-teal-200 border-teal-400/25' },
  toggle_salon_qr: { label: 'Salon QR Toggle', color: 'bg-[#E8C67D]/15 text-[#E8C67D] border-[#E8C67D]/30' },
  toggle_global_qr: { label: 'Global QR Flag', color: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
  update_cms: { label: 'CMS Published', color: 'bg-[#F2A7C3]/15 text-[#F2A7C3] border-[#F2A7C3]/30' },
  update_settings: { label: 'Settings Updated', color: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/25' },
  invite_admin: { label: 'Admin Invited', color: 'bg-purple-500/20 text-purple-200 border-purple-400/30' },
  add_admin: { label: 'Admin Allowlisted', color: 'bg-purple-500/15 text-purple-200 border-purple-400/25' },
  remove_admin: { label: 'Admin Removed', color: 'bg-rose-500/15 text-rose-300 border-rose-400/25' },
};

type CategoryFilter = 'all' | 'salon' | 'payment_request' | 'admin' | 'cms_settings';

export function AdminAuditLogView({ onToast }: AdminAuditLogViewProps) {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setMissingTable(false);
    try {
      const { data, error } = await supabase
        .from('salon_admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) {
        if (isMissingTableError(error)) {
          setMissingTable(true);
          return;
        }
        throw error;
      }
      setLogs((data as AdminAuditLog[]) || []);
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (category === 'cms_settings') {
        if (log.target_type !== 'cms' && log.target_type !== 'settings') return false;
      } else if (category !== 'all' && log.target_type !== category) {
        return false;
      }
      if (!q) return true;
      const meta = ACTION_META[log.action]?.label || log.action;
      return (
        log.actor_email.toLowerCase().includes(q) ||
        meta.toLowerCase().includes(q) ||
        (log.target_label || '').toLowerCase().includes(q) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(q)
      );
    });
  }, [logs, search, category]);

  function handleCopySql() {
    navigator.clipboard.writeText(AUDIT_LOG_SQL).catch(() => {});
    setCopiedSql(true);
    onToast('success', 'Audit Log SQL copied! Paste and Run in Supabase SQL Editor.');
    setTimeout(() => setCopiedSql(false), 2000);
  }

  function handleExportCsv() {
    downloadCSV(
      `parlourdesk-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Admin Email', 'Action', 'Target Type', 'Target Label', 'Details'],
      filtered.map((l) => [
        formatDateTime(l.created_at),
        l.actor_email,
        ACTION_META[l.action]?.label || l.action,
        l.target_type,
        l.target_label || '',
        JSON.stringify(l.details || {}),
      ])
    );
  }

  function formatDetails(details: Record<string, unknown> | null): string {
    if (!details || Object.keys(details).length === 0) return '';
    return Object.entries(details)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
      .join(' · ');
  }

  if (missingTable) {
    return (
      <div className="glass-card rounded-3xl border border-amber-400/30 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-white">Enable Admin Audit Log (1-Step SQL)</h2>
            <p className="mt-1 text-xs leading-relaxed text-white/65">
              Run this safe, append-only SQL snippet once in{' '}
              <strong className="text-white">Supabase Dashboard → SQL Editor</strong> to start recording every payment
              approval, suspension, Free Access toggle, CMS publish, and admin invite.
            </p>
          </div>
        </div>

        <pre className="max-h-72 overflow-auto rounded-2xl border border-white/10 bg-black/55 p-4 font-mono text-[11px] leading-relaxed text-emerald-200">
          {AUDIT_LOG_SQL}
        </pre>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleCopySql}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs"
          >
            {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedSql ? 'Copied SQL!' : 'Copy SQL'}
          </button>
          <button
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" /> I’ve Run It — Check Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <History className="h-5 w-5 text-[#E8C67D]" /> Super Admin Audit Log ({filtered.length})
          </h2>
          <p className="text-xs text-white/55">
            Append-only history of sensitive admin actions (cannot be edited or deleted)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
          <input
            className="input-dark py-2 pl-9 text-xs"
            placeholder="Search by admin email, salon, action, or details..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'salon', label: 'Salons' },
            { id: 'payment_request', label: 'Payments' },
            { id: 'admin', label: 'Admins' },
            { id: 'cms_settings', label: 'CMS & Settings' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setCategory(f.id as CategoryFilter)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                category === f.id ? 'bg-[#F2A7C3] text-[#0B090C]' : 'bg-white/[0.05] text-white/65 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-xs text-white/45">Loading audit trail...</p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-xs text-white/45">
          No audit events recorded yet. Every future admin action will appear here automatically.
        </p>
      ) : (
        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {filtered.map((log) => {
            const meta = ACTION_META[log.action] || {
              label: log.action.replace(/_/g, ' '),
              color: 'bg-white/10 text-white/80 border-white/15',
            };
            const detailLine = formatDetails(log.details);
            return (
              <div
                key={log.id}
                className="flex flex-col gap-2 rounded-2xl border border-white/8 bg-black/30 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.color}`}>
                      {meta.label}
                    </span>
                    {log.target_label && <span className="font-bold text-white">{log.target_label}</span>}
                  </div>
                  <p className="text-[11px] text-white/55">
                    By <span className="font-mono text-white/80">{log.actor_email}</span>
                    {detailLine && <span className="text-white/45"> · {detailLine}</span>}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-white/45">
                  {formatDateTime(log.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
