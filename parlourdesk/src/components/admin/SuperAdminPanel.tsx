import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  Building2,
  CheckCircle2,
  Clock,
  ShieldBan,
  Trash2,
  IndianRupee,
  Search,
  RefreshCw,
  Plus,
  X,
  Save,
  UserPlus,
  Sparkles,
  QrCode,
  Gift,
  FlaskConical,
  LayoutTemplate,
  History,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AdminSalonStat,
  PaymentRequest,
  PlatformAdmin,
  PlatformSettings,
  Salon,
  SalonStatus,
} from '../../types';
import { SAAS_PLANS } from '../../lib/config';
import { formatDateDDMMYYYY, formatINR } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { logAdminAction } from '../../lib/auditLog';
import { AnimatedCounter } from '../AnimatedCounter';
import { ConfirmModal } from '../ConfirmModal';
import { ModalPortal } from '../ModalPortal';
import { SiteCmsEditor } from './SiteCmsEditor';
import { AdminAuditLogView } from './AdminAuditLogView';
import { SiteCms } from '../../types/cms';
import { mergeSiteCms } from '../../lib/defaultCms';

interface SuperAdminPanelProps {
  userEmail: string;
  onSignOut: () => void;
  onCmsUpdated: (cms: SiteCms) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function SuperAdminPanel({ userEmail, onSignOut, onCmsUpdated, onToast }: SuperAdminPanelProps) {
  const [adminView, setAdminView] = useState<'salons' | 'cms' | 'audit'>('salons');
  const [salons, setSalons] = useState<Salon[]>([]);
  const [stats, setStats] = useState<AdminSalonStat[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [admins, setAdmins] = useState<PlatformAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SalonStatus>('all');

  // Suspend modal
  const [suspendTarget, setSuspendTarget] = useState<Salon | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Permanent delete modal (typed confirmation)
  const [deleteTarget, setDeleteTarget] = useState<Salon | null>(null);

  // Settings form
  const [link499, setLink499] = useState('');
  const [link999, setLink999] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Add / Invite admin email
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [invitingAdmin, setInvitingAdmin] = useState(false);
  const [inviteSetupHint, setInviteSetupHint] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [salonsRes, statsRes, reqRes, setRes, adminRes] = await Promise.all([
        supabase.from('salons').select('*').order('created_at', { ascending: false }),
        supabase.rpc('admin_get_salon_stats'),
        supabase.from('salon_payment_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('salon_platform_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('salon_platform_admins').select('*').order('created_at', { ascending: true }),
      ]);

      if (salonsRes.error) throw salonsRes.error;
      if (statsRes.error) onToast('error', `Stats warning: ${getErrorMessage(statsRes.error)}`);
      if (reqRes.error) onToast('error', `Payment requests warning: ${getErrorMessage(reqRes.error)}`);
      if (setRes.error) onToast('error', `Platform settings warning: ${getErrorMessage(setRes.error)}`);
      if (adminRes.error) onToast('error', `Admin list warning: ${getErrorMessage(adminRes.error)}`);
      setSalons((salonsRes.data as Salon[]) || []);
      setStats((statsRes.data as AdminSalonStat[]) || []);
      setRequests((reqRes.data as PaymentRequest[]) || []);
      setAdmins((adminRes.data as PlatformAdmin[]) || []);

      if (setRes.data) {
        const s = setRes.data as PlatformSettings;
        setSettings(s);
        setLink499(s.razorpay_link_499 || '');
        setLink999(s.razorpay_link_999 || '');
        setSupportPhone(s.support_phone || '');
        setSupportEmail(s.support_email || '');
      }
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to load admin data.'));
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const statMap = useMemo(() => new Map(stats.map((st) => [st.salon_id, st])), [stats]);
  const salonMap = useMemo(() => new Map(salons.map((s) => [s.id, s])), [salons]);

  const activeSalons = salons.filter((s) => s.status === 'active');
  const freeAccessSalons = salons.filter((s) => s.subscription_required === false);
  const trialSalons = salons.filter((s) => s.status === 'trial');
  const expiredSalons = salons.filter((s) => s.status === 'expired');
  const suspendedSalons = salons.filter((s) => s.status === 'suspended');

  // Exclude complimentary free-access salons from MRR so revenue is accurate
  const mrr = activeSalons
    .filter((s) => s.subscription_required !== false)
    .reduce((sum, s) => sum + SAAS_PLANS[s.plan].price, 0);
  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const globalPayEnabled = settings?.feature_salon_payments !== false;

  async function handleToggleGlobalPayments() {
    setBusyId('global-pay');
    try {
      const next = !globalPayEnabled;
      const { error } = await supabase.rpc('set_global_payment_feature', { p_enabled: next });
      if (error) throw error;
      void logAdminAction({
        action: 'toggle_global_qr',
        targetType: 'settings',
        targetId: '1',
        targetLabel: 'Global UPI/QR Feature',
        details: { enabled: next },
      });
      onToast(
        'success',
        next
          ? 'Direct UPI/QR Payment feature enabled globally.'
          : 'Direct UPI/QR Payment feature hidden globally across the app.'
      );
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to toggle global feature.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleSubRequired(salon: Salon) {
    setBusyId(salon.id);
    try {
      const currentlyRequired = salon.subscription_required !== false;
      const nextRequired = !currentlyRequired;
      const { error } = await supabase.rpc('set_salon_subscription_required', {
        p_salon_id: salon.id,
        p_required: nextRequired,
      });
      if (error) throw error;
      void logAdminAction({
        action: 'toggle_free_access',
        targetType: 'salon',
        targetId: salon.id,
        targetLabel: `${salon.salon_name} (${salon.salon_code})`,
        details: { free_access: !nextRequired },
      });
      onToast(
        'success',
        nextRequired
          ? `Subscription re-enabled for ${salon.salon_name}.`
          : `${salon.salon_name} now has Complimentary Free Access!`
      );
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to update subscription mode.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleSalonPaymentFeature(salon: Salon) {
    setBusyId(salon.id);
    try {
      const next = !Boolean(salon.payment_feature_enabled);
      const { error } = await supabase.rpc('set_salon_payment_feature', {
        p_salon_id: salon.id,
        p_enabled: next,
      });
      if (error) throw error;
      void logAdminAction({
        action: 'toggle_salon_qr',
        targetType: 'salon',
        targetId: salon.id,
        targetLabel: `${salon.salon_name} (${salon.salon_code})`,
        details: { qr_enabled: next },
      });
      onToast(
        'success',
        next
          ? `UPI/QR scanner enabled for ${salon.salon_name}.`
          : `UPI/QR scanner disabled for ${salon.salon_name}.`
      );
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to toggle salon payment feature.'));
    } finally {
      setBusyId(null);
    }
  }

  const filteredSalons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salons.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.salon_name.toLowerCase().includes(q) ||
        s.owner_name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.salon_code.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [salons, search, statusFilter]);

  const statusChart = [
    { name: 'Active', count: activeSalons.length },
    { name: 'Trial', count: trialSalons.length },
    { name: 'Expired', count: expiredSalons.length },
    { name: 'Suspended', count: suspendedSalons.length },
  ];

  async function handleActivate(salon: Salon) {
    setBusyId(salon.id);
    try {
      const { error } = await supabase.rpc('activate_salon_plan', { p_salon_id: salon.id, p_days: 30 });
      if (error) throw error;
      void logAdminAction({
        action: 'activate_salon',
        targetType: 'salon',
        targetId: salon.id,
        targetLabel: `${salon.salon_name} (${salon.salon_code})`,
        details: { days: 30, plan: salon.plan },
      });
      onToast('success', `${salon.salon_name} activated for 30 days!`);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Activation failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleExtendTrial(salon: Salon) {
    setBusyId(salon.id);
    try {
      const { error } = await supabase.rpc('extend_salon_trial', { p_salon_id: salon.id, p_days: 7 });
      if (error) throw error;
      void logAdminAction({
        action: 'extend_trial',
        targetType: 'salon',
        targetId: salon.id,
        targetLabel: `${salon.salon_name} (${salon.salon_code})`,
        details: { days: 7 },
      });
      onToast('success', `${salon.salon_name} trial extended by +7 days.`);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Trial extension failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmSuspend() {
    if (!suspendTarget) return;
    setBusyId(suspendTarget.id);
    try {
      const { error } = await supabase.rpc('set_salon_suspension', {
        p_salon_id: suspendTarget.id,
        p_suspended: true,
        p_reason: suspendReason.trim() || 'Suspended by administrator',
      });
      if (error) throw error;
      void logAdminAction({
        action: 'suspend_salon',
        targetType: 'salon',
        targetId: suspendTarget.id,
        targetLabel: `${suspendTarget.salon_name} (${suspendTarget.salon_code})`,
        details: { reason: suspendReason.trim() || 'Suspended by administrator' },
      });
      onToast('success', `${suspendTarget.salon_name} suspended (lockout screen enabled).`);
      setSuspendTarget(null);
      setSuspendReason('');
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Suspension failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnsuspend(salon: Salon) {
    setBusyId(salon.id);
    try {
      const { error } = await supabase.rpc('set_salon_suspension', {
        p_salon_id: salon.id,
        p_suspended: false,
        p_reason: null,
      });
      if (error) throw error;
      void logAdminAction({
        action: 'unsuspend_salon',
        targetType: 'salon',
        targetId: salon.id,
        targetLabel: `${salon.salon_name} (${salon.salon_code})`,
      });
      onToast('success', `${salon.salon_name} unsuspended!`);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Unsuspend failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const { error } = await supabase.rpc('delete_salon_permanently', { p_salon_id: deleteTarget.id });
      if (error) throw error;
      void logAdminAction({
        action: 'delete_salon',
        targetType: 'salon',
        targetId: deleteTarget.id,
        targetLabel: `${deleteTarget.salon_name} (${deleteTarget.salon_code})`,
        details: { owner_email: deleteTarget.email, city: deleteTarget.city },
      });
      onToast('success', `${deleteTarget.salon_name} and all its records permanently deleted.`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Permanent delete failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleApproveRequest(req: PaymentRequest) {
    setBusyId(req.id);
    try {
      const { error } = await supabase.rpc('approve_payment_request', { p_request_id: req.id });
      if (error) throw error;
      const targetSalon = salonMap.get(req.salon_id);
      void logAdminAction({
        action: 'approve_payment',
        targetType: 'payment_request',
        targetId: req.id,
        targetLabel: targetSalon ? `${targetSalon.salon_name} (${targetSalon.salon_code})` : req.salon_id,
        details: { plan: req.plan, amount: req.amount, reference: req.reference_note || '' },
      });
      onToast('success', 'Payment approved & salon activated for 30 days!');
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Approval failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectRequest(req: PaymentRequest) {
    setBusyId(req.id);
    try {
      const { error } = await supabase
        .from('salon_payment_requests')
        .update({ status: 'rejected' })
        .eq('id', req.id);
      if (error) throw error;
      const targetSalon = salonMap.get(req.salon_id);
      void logAdminAction({
        action: 'reject_payment',
        targetType: 'payment_request',
        targetId: req.id,
        targetLabel: targetSalon ? `${targetSalon.salon_name} (${targetSalon.salon_code})` : req.salon_id,
        details: { plan: req.plan, amount: req.amount },
      });
      onToast('info', 'Payment request rejected.');
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Reject failed.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        platform_name: settings?.platform_name || 'ParlourDesk',
        razorpay_link_499: link499.trim(),
        razorpay_link_999: link999.trim(),
        support_phone: supportPhone.trim(),
        support_email: supportEmail.trim(),
        updated_at: new Date().toISOString(),
      };
      const { error } = settings?.id
        ? await supabase.from('salon_platform_settings').update(payload).eq('id', 1)
        : await supabase.from('salon_platform_settings').upsert({ id: 1, ...payload });
      if (error) throw error;
      void logAdminAction({
        action: 'update_settings',
        targetType: 'settings',
        targetId: '1',
        targetLabel: 'Platform Billing & Support',
        details: { support_phone: supportPhone.trim(), support_email: supportEmail.trim() },
      });
      onToast('success', 'Platform payment links & support settings saved!');
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Save failed.'));
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddAdminAllowlistOnly() {
    const em = newAdminEmail.trim().toLowerCase();
    if (!em.includes('@')) {
      onToast('error', 'Enter a valid email address.');
      return;
    }
    setInvitingAdmin(true);
    try {
      const { error } = await supabase.from('salon_platform_admins').upsert(
        { email: em, note: newAdminNote.trim() || 'Admin' },
        { onConflict: 'email' }
      );
      if (error) throw error;
      void logAdminAction({
        action: 'add_admin',
        targetType: 'admin',
        targetId: em,
        targetLabel: em,
        details: { note: newAdminNote.trim() || 'Admin' },
      });
      setNewAdminEmail('');
      setNewAdminNote('');
      onToast('success', `${em} added to Admin allowlist!`);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to add admin email.'));
    } finally {
      setInvitingAdmin(false);
    }
  }

  async function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    const em = newAdminEmail.trim().toLowerCase();
    if (!em.includes('@')) return;
    setInvitingAdmin(true);
    setInviteSetupHint(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        onToast('error', 'Session expired. Please sign in again.');
        return;
      }

      const resp = await fetch('/api/admin-invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: em,
          note: newAdminNote.trim() || 'Admin',
          redirectTo: `${window.location.origin}/reset-password`,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
        message?: string;
        allowlisted?: boolean;
      };

      if (!resp.ok) {
        if (json.code === 'MISSING_SERVICE_KEY') {
          setInviteSetupHint(
            json.error ||
              'Add SUPABASE_SERVICE_ROLE_KEY in Vercel → Project Settings → Environment Variables and redeploy.'
          );
          return;
        }
        onToast('error', json.error || `Invite failed (HTTP ${resp.status}).`);
        if (json.allowlisted) await loadAll();
        return;
      }

      setNewAdminEmail('');
      setNewAdminNote('');
      onToast('success', json.message || `Invite sent to ${em}!`);
      await loadAll();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not reach /api/admin-invite.'));
    } finally {
      setInvitingAdmin(false);
    }
  }

  async function handleRemoveAdmin(email: string) {
    if (email.toLowerCase() === userEmail.toLowerCase()) {
      onToast('error', 'You cannot remove your own currently signed-in admin email.');
      return;
    }
    const { error } = await supabase.from('salon_platform_admins').delete().eq('email', email);
    if (error) {
      onToast('error', error.message);
      return;
    }
    void logAdminAction({
      action: 'remove_admin',
      targetType: 'admin',
      targetId: email,
      targetLabel: email,
    });
    onToast('success', `${email} removed.`);
    await loadAll();
  }

  return (
    <div className="hero-mesh min-h-screen px-4 pb-16 pt-5 text-white sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6 animate-fade-up">
        {/* Header */}
        <header className="glass-card-strong flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-white">ParlourDesk Super Admin</h1>
                <span className="rounded-full bg-[#E8C67D]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#E8C67D]">
                  SaaS Owner
                </span>
              </div>
              <p className="text-xs text-white/55">Signed in as {userEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </header>

        {/* Admin View Switcher */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setAdminView('salons')}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold transition ${
              adminView === 'salons'
                ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]'
                : 'glass-card text-white/75 hover:text-white'
            }`}
          >
            <Building2 className="h-4 w-4" /> Salons &amp; Billing
          </button>
          <button
            onClick={() => setAdminView('cms')}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold transition ${
              adminView === 'cms'
                ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]'
                : 'glass-card text-white/75 hover:text-white'
            }`}
          >
            <LayoutTemplate className="h-4 w-4" /> Website CMS (Logo, Favicon, Gallery &amp; Reviews)
          </button>
          <button
            onClick={() => setAdminView('audit')}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold transition ${
              adminView === 'audit'
                ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]'
                : 'glass-card text-white/75 hover:text-white'
            }`}
          >
            <History className="h-4 w-4" /> Audit Log
          </button>
        </div>

        {adminView === 'audit' ? (
          <AdminAuditLogView onToast={onToast} />
        ) : adminView === 'cms' ? (
          <SiteCmsEditor
            initialCms={mergeSiteCms(settings?.site_cms as Partial<SiteCms> | null)}
            onCmsSaved={(cms) => {
              setSettings((prev) => (prev ? { ...prev, site_cms: cms as unknown as Record<string, unknown> } : prev));
              onCmsUpdated(cms);
            }}
            onToast={onToast}
          />
        ) : (
        <>
        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {[
            { label: 'Total Salons', val: salons.length, icon: Building2, color: 'text-white' },
            { label: 'Active Subs', val: activeSalons.length, icon: CheckCircle2, color: 'text-emerald-300' },
            { label: 'Trial Salons', val: trialSalons.length, icon: Clock, color: 'text-amber-300' },
            { label: 'Expired / Susp.', val: expiredSalons.length + suspendedSalons.length, icon: ShieldBan, color: 'text-rose-400' },
            { label: 'Monthly MRR', val: mrr, prefix: '₹', icon: IndianRupee, color: 'text-[#E8C67D]' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-white/55">{kpi.label}</span>
                  <Icon className={`h-4 w-4 ${kpi.color}`} />
                </div>
                <p className={`mt-2 text-2xl font-extrabold ${kpi.color}`}>
                  <AnimatedCounter value={kpi.val} prefix={kpi.prefix} formatINR />
                </p>
              </div>
            );
          })}
        </div>

        {/* Chart + Pending Payment Requests */}
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="glass-card rounded-3xl p-5">
            <h2 className="text-sm font-bold text-white">Salons by Status</h2>
            <div className="mt-4 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" stroke="rgba(255,255,255,0.45)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.45)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1B151E', border: '1px solid rgba(242,167,195,0.25)', borderRadius: '12px', color: '#fff' }}
                  />
                  <Bar dataKey="count" fill="#F2A7C3" radius={[8, 8, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Payment Requests ({pendingRequests.length} pending)</h2>
            </div>
            {requests.length === 0 ? (
              <p className="py-10 text-center text-xs text-white/45">No payment requests submitted yet.</p>
            ) : (
              <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {requests.map((r) => {
                  const s = salonMap.get(r.salon_id);
                  return (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black/35 px-4 py-3 text-xs">
                      <div>
                        <p className="font-bold text-white">
                          {s?.salon_name || 'Salon'} ({s?.salon_code || '—'}) ·{' '}
                          <span className="text-[#E8C67D] uppercase">{r.plan} {formatINR(r.amount)}</span>
                        </p>
                        <p className="text-[11px] text-white/50">
                          {r.reference_note || 'No reference'} · {formatDateDDMMYYYY(r.created_at)}
                        </p>
                      </div>
                      {r.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApproveRequest(r)}
                            disabled={busyId === r.id}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
                          >
                            Approve (+30d)
                          </button>
                          <button
                            onClick={() => handleRejectRequest(r)}
                            disabled={busyId === r.id}
                            className="rounded-lg border border-rose-400/35 px-3 py-1.5 font-bold text-rose-300 hover:bg-rose-500/15"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            r.status === 'approved' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {r.status}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Experimental Feature Flag Kill-Switch */}
        <div className="glass-card rounded-3xl border border-amber-400/30 bg-amber-950/15 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-white">Direct Customer Payments (UPI / QR Scanner)</h2>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                  Test Feature Flag
                </span>
              </div>
              <p className="mt-1 text-xs text-white/65">
                {globalPayEnabled
                  ? `Active globally — you can enable or disable UPI/QR scanners per salon below. ${freeAccessSalons.length} salon(s) currently on Free Access.`
                  : 'Currently HIDDEN globally from all salons, Client App, and Booking pages. No code revert needed!'}
              </p>
            </div>
          </div>
          <button
            onClick={handleToggleGlobalPayments}
            disabled={busyId === 'global-pay'}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              globalPayEnabled
                ? 'border border-amber-400/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'btn-primary'
            }`}
          >
            {busyId === 'global-pay'
              ? 'Updating...'
              : globalPayEnabled
                ? 'Disable Feature Globally'
                : 'Enable Feature Globally'}
          </button>
        </div>

        {/* All Salons Table */}
        <div className="glass-card rounded-3xl p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-white">All Registered Salons ({filteredSalons.length})</h2>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  className="input-dark py-2 pl-9 text-xs sm:w-56"
                  placeholder="Search salon, owner, city..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {(['all', 'active', 'trial', 'expired', 'suspended'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-2 text-[11px] font-bold capitalize transition ${
                    statusFilter === st ? 'bg-[#F2A7C3] text-[#0B090C]' : 'bg-white/[0.05] text-white/65'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredSalons.length === 0 ? (
            <p className="py-10 text-center text-xs text-white/45">No salons found.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/45">
                    <th className="py-3 pr-3">Salon</th>
                    <th className="py-3 pr-3">Owner / City</th>
                    <th className="py-3 pr-3">Plan / Status</th>
                    <th className="py-3 pr-3">Clients / Income</th>
                    <th className="py-3 pr-3">Joined / Ends</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {filteredSalons.map((s) => {
                    const st = statMap.get(s.id);
                    const endDate = s.status === 'active' ? s.plan_ends_at : s.trial_ends_at;
                    return (
                      <tr key={s.id} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 pr-3">
                          <p className="font-bold text-white">{s.salon_name}</p>
                          <p className="font-mono text-[10px] text-[#E8C67D]">{s.salon_code}</p>
                        </td>
                        <td className="py-3.5 pr-3">
                          <p className="text-white/85">{s.owner_name}</p>
                          <p className="text-[11px] text-white/50">{s.city} · +91 {s.phone}</p>
                        </td>
                        <td className="py-3.5 pr-3">
                          <span className="mr-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white/80">
                            {s.plan}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              s.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : s.status === 'trial'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {s.status}
                          </span>
                          {s.subscription_required === false && (
                            <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-teal-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-200">
                              <Gift className="h-2.5 w-2.5" /> Free
                            </span>
                          )}
                          {globalPayEnabled && s.payment_feature_enabled && (
                            <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#E8C67D]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#E8C67D]">
                              <QrCode className="h-2.5 w-2.5" /> QR On
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-3">
                          <p className="font-bold text-white">{st?.client_count ?? 0} clients</p>
                          <p className="text-[11px] text-emerald-300">{formatINR(st?.month_income ?? 0)} / mo</p>
                        </td>
                        <td className="py-3.5 pr-3 text-white/65">
                          <p>Joined {formatDateDDMMYYYY(s.created_at)}</p>
                          <p className="text-[11px] text-white/45">Ends {formatDateDDMMYYYY(endDate)}</p>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              onClick={() => handleToggleSubRequired(s)}
                              disabled={busyId === s.id}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                                s.subscription_required === false
                                  ? 'bg-teal-500/25 text-teal-200 border border-teal-400/35 hover:bg-teal-500/35'
                                  : 'bg-white/8 text-white/75 hover:bg-white/15'
                              }`}
                              title={
                                s.subscription_required === false
                                  ? 'Click to require paid subscription again'
                                  : 'Grant complimentary free access (no subscription charge)'
                              }
                            >
                              <Gift className="h-3 w-3" />
                              {s.subscription_required === false ? 'Free Access' : 'Make Free'}
                            </button>
                            {globalPayEnabled && (
                              <button
                                onClick={() => handleToggleSalonPaymentFeature(s)}
                                disabled={busyId === s.id}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                                  s.payment_feature_enabled
                                    ? 'bg-[#E8C67D]/25 text-[#E8C67D] border border-[#E8C67D]/40 hover:bg-[#E8C67D]/35'
                                    : 'bg-white/8 text-white/65 hover:bg-white/15'
                                }`}
                                title="Toggle optional customer UPI/QR payment scanner for this salon"
                              >
                                <QrCode className="h-3 w-3" />
                                {s.payment_feature_enabled ? 'QR ON' : 'QR Off'}
                              </button>
                            )}
                            <button
                              onClick={() => handleActivate(s)}
                              disabled={busyId === s.id}
                              className="rounded-lg bg-emerald-600/85 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                            >
                              +30d
                            </button>
                            <button
                              onClick={() => handleExtendTrial(s)}
                              disabled={busyId === s.id}
                              className="rounded-lg bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                            >
                              +7d Trial
                            </button>
                            {s.status === 'suspended' ? (
                              <button
                                onClick={() => handleUnsuspend(s)}
                                disabled={busyId === s.id}
                                className="rounded-lg bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
                              >
                                Unsuspend
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setSuspendTarget(s);
                                  setSuspendReason(s.suspended_reason || '');
                                }}
                                className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                              >
                                Suspend
                              </button>
                            )}
                            <button
                              onClick={() => setDeleteTarget(s)}
                              className="rounded-lg border border-rose-500/35 bg-rose-950/60 p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white transition"
                              title="Permanently Delete Salon"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Platform Settings + Admin Access Emails */}
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleSaveSettings} className="glass-card rounded-3xl p-5 space-y-3.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Sparkles className="h-4 w-4 text-[#E8C67D]" /> Razorpay Links &amp; Support
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/65">Razorpay Payment Link — Basic ₹499</label>
              <input className="input-dark text-xs" placeholder="https://rzp.io/..." value={link499} onChange={(e) => setLink499(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/65">Razorpay Payment Link — Pro ₹999</label>
              <input className="input-dark text-xs" placeholder="https://rzp.io/..." value={link999} onChange={(e) => setLink999(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/65">Support WhatsApp</label>
                <input className="input-dark text-xs" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/65">Support Email</label>
                <input className="input-dark text-xs" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} />
              </div>
            </div>
            <button type="submit" disabled={savingSettings} className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs">
              <Save className="h-4 w-4" /> {savingSettings ? 'Saving...' : 'Save Platform Settings'}
            </button>
          </form>

          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <UserPlus className="h-4 w-4 text-[#F2A7C3]" /> Super Admin Access Emails
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-white/60">
                <strong className="text-white/85">One-click secure invite:</strong> Enter an email and click{' '}
                <strong className="text-[#E8C67D]">Send Invite</strong> — they receive a Supabase email link to set
                their own password and land straight in this Admin Panel (zero passwords stored in tables).
              </p>
            </div>
            <form onSubmit={handleAddAdmin} className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  className="input-dark text-xs flex-1"
                  placeholder="founder@yourdomain.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  required
                />
                <input
                  className="input-dark text-xs sm:w-32"
                  placeholder="Role note"
                  value={newAdminNote}
                  onChange={(e) => setNewAdminNote(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={invitingAdmin}
                  className="btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs shrink-0 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> {invitingAdmin ? 'Sending...' : 'Send Invite'}
                </button>
                <button
                  type="button"
                  disabled={invitingAdmin}
                  onClick={() => void handleAddAdminAllowlistOnly()}
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white/80 hover:bg-white/10 disabled:opacity-50"
                >
                  Allowlist Only
                </button>
              </div>
            </form>
            {inviteSetupHint && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
                <strong className="text-amber-300">1-time Vercel setup needed for email invites:</strong>{' '}
                {inviteSetupHint} Until then, use <strong>Allowlist Only</strong> and create the user in{' '}
                <strong>Supabase → Authentication → Users → Add user</strong> (Auto Confirm ON).
              </div>
            )}
            <div className="space-y-2">
              {admins.map((a) => (
                <div key={a.email} className="flex items-center justify-between rounded-xl bg-black/35 px-3.5 py-2 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-white">{a.email}</p>
                    <p className="text-[10px] text-white/45">{a.note}</p>
                  </div>
                  {a.email.toLowerCase() !== userEmail.toLowerCase() && (
                    <button
                      onClick={() => handleRemoveAdmin(a.email)}
                      className="rounded-lg p-1 text-white/45 hover:text-rose-300"
                      title="Remove admin"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Suspend Lockout Modal */}
      {suspendTarget && (
        <ModalPortal zIndexClass="z-[90]" onBackdropClick={() => setSuspendTarget(null)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Suspend {suspendTarget.salon_name}?</h3>
              <button onClick={() => setSuspendTarget(null)} className="rounded-lg p-1 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-xs text-white/65">
              This immediately replaces the salon owner’s dashboard with a full-screen <strong>Account Suspended</strong>{' '}
              lockout screen (and pauses their Client App portal). Their data stays safe.
            </p>
            <textarea
              className="input-dark mt-4 min-h-[84px]"
              placeholder="Optional reason shown to the owner (e.g. Subscription payment overdue)"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
            />
            <div className="mt-5 flex justify-end gap-2.5">
              <button onClick={() => setSuspendTarget(null)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/75">
                Cancel
              </button>
              <button
                onClick={handleConfirmSuspend}
                disabled={busyId === suspendTarget.id}
                className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500"
              >
                {busyId === suspendTarget.id ? 'Suspending...' : 'Suspend & Lock Out'}
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Permanent Delete Salon Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Permanently Delete Salon?"
        description={`This will irreversibly delete "${deleteTarget?.salon_name}" along with ALL its clients, stylists, services, appointments, payments, visits, and payment requests.`}
        confirmLabel="Delete Forever"
        danger
        requireTypedText={deleteTarget?.salon_code}
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handlePermanentDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
