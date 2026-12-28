import { FormEvent, useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  MessageCircle,
  Edit3,
  Trash2,
  X,
  Upload,
  Loader2,
  Phone,
  Sparkles,
  Calendar,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import {
  Client,
  PaymentMode,
  ReceiptData,
  Salon,
  SalonPayment,
  SalonService,
  SalonVisit,
  ServicePackage,
  Stylist,
} from '../../types';
import {
  buildWhatsAppUrl,
  calcExpiryDate,
  cleanIndianPhone,
  daysUntil,
  formatDateDDMMYYYY,
  formatDateTime,
  formatINR,
  generateReceiptNo,
  getClientStatus,
  getInitials,
  isWalkinPlan,
  todayISO,
} from '../../lib/format';
import {
  CUSTOM_SKIN_TYPE_OPTION,
  DEFAULT_PLAN_PRICES,
  NO_PACKAGE_PLAN,
  SAAS_PLANS,
  SKIN_TYPES,
} from '../../lib/config';
import { getErrorMessage, supabase, uploadMediaFile } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';
import { ConfirmModal } from '../ConfirmModal';
import { WalkinBillModal } from './WalkinBillModal';

interface ClientsViewProps {
  salon: Salon;
  clients: Client[];
  services: SalonService[];
  stylists: Stylist[];
  packages: ServicePackage[];
  payments: SalonPayment[];
  visits: SalonVisit[];
  onRefresh: () => Promise<void>;
  onShowReceipt: (receipt: ReceiptData) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ClientsView({
  salon,
  clients,
  services,
  stylists,
  packages,
  payments,
  visits,
  onRefresh,
  onShowReceipt,
  onToast,
}: ClientsViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'due_soon' | 'expired' | 'walkin'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [billClient, setBillClient] = useState<Client | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const planPrices = { ...DEFAULT_PLAN_PRICES, ...(salon.plan_prices || {}) };
  const planNames = Object.keys(planPrices);

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('Female');
  const [age, setAge] = useState('');
  const [skinType, setSkinType] = useState('Normal');
  const [customSkinType, setCustomSkinType] = useState('');
  const [beautyNotes, setBeautyNotes] = useState('');
  const [plan, setPlan] = useState(planNames[0] || '1 Month');
  const [startDate, setStartDate] = useState(todayISO());
  const [feePaidNow, setFeePaidNow] = useState(true);
  const [customAmount, setCustomAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [stylistId, setStylistId] = useState('');
  const [packageId, setPackageId] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const walkin = isWalkinPlan(c.plan);
      if (filter === 'walkin') {
        if (!walkin) return false;
      } else if (filter !== 'all') {
        if (walkin) return false;
        const status = getClientStatus(c.expiry_date);
        if (status !== filter) return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.plan.toLowerCase().includes(q)
      );
    });
  }, [clients, search, filter]);

  const stylistMap = new Map(stylists.map((s) => [s.id, s]));
  const pkgMap = new Map(packages.map((p) => [p.id, p]));

  function openAdd() {
    if (salon.plan === 'basic' && clients.length >= SAAS_PLANS.basic.clientLimit) {
      onToast('info', 'Basic plan supports up to 100 clients. Upgrade to Pro for unlimited clients.');
      return;
    }
    const defaultPlan = planNames[0] || '1 Month';
    setEditing(null);
    setName('');
    setPhone('');
    setGender('Female');
    setAge('');
    setSkinType('Normal');
    setCustomSkinType('');
    setBeautyNotes('');
    setPlan(defaultPlan);
    setStartDate(todayISO());
    setFeePaidNow(true);
    setCustomAmount(String(planPrices[defaultPlan] ?? 1499));
    setPaymentMode('UPI');
    setStylistId(stylists[0]?.id || '');
    setPackageId('');
    setPhotoUrl('');
    setModalOpen(true);
  }

  function openEdit(c: Client) {
    const savedSkin = (c.skin_type || 'Normal').trim();
    const isPresetSkin = SKIN_TYPES.includes(savedSkin);
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setGender(c.gender || 'Female');
    setAge(c.age ? String(c.age) : '');
    setSkinType(isPresetSkin ? savedSkin : CUSTOM_SKIN_TYPE_OPTION);
    setCustomSkinType(isPresetSkin ? '' : savedSkin);
    setBeautyNotes(c.beauty_notes || '');
    setPlan(c.plan);
    setStartDate(c.start_date);
    setFeePaidNow(false);
    setCustomAmount(String(c.fee ?? 0));
    setStylistId(c.stylist_id || '');
    setPackageId(c.package_id || '');
    setPhotoUrl(c.photo_url || '');
    setModalOpen(true);
  }

  function handlePlanChange(nextPlan: string) {
    setPlan(nextPlan);
    if (isWalkinPlan(nextPlan)) {
      setFeePaidNow(false);
      setCustomAmount('');
    } else {
      setCustomAmount(String(planPrices[nextPlan] ?? 1499));
      if (!editing) setFeePaidNow(true);
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, `${salon.id}/clients`);
      setPhotoUrl(url);
      onToast('success', 'Photo uploaded!');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Photo upload failed.'));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = cleanIndianPhone(phone);
    if (!name.trim() || clean.length !== 10) {
      onToast('error', 'Enter client name and a valid 10-digit Indian mobile number.');
      return;
    }
    const walkin = isWalkinPlan(plan);
    const listFee = walkin ? 0 : Number(planPrices[plan] ?? 1499);
    const finalSkinType =
      skinType === CUSTOM_SKIN_TYPE_OPTION ? customSkinType.trim() || 'Normal' : skinType;
    const expiryDate = calcExpiryDate(startDate, plan);

    const parsedAmount =
      customAmount.trim() === '' ? listFee : Number(customAmount);
    if (!editing && feePaidNow && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      onToast('error', 'Enter a valid payment amount (₹0 or more).');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from('clients')
          .update({
            name: name.trim(),
            phone: clean,
            gender,
            age: age ? Number(age) : null,
            skin_type: finalSkinType,
            beauty_notes: beautyNotes.trim(),
            plan,
            fee: listFee,
            start_date: startDate,
            expiry_date: expiryDate,
            stylist_id: stylistId || null,
            package_id: packageId || null,
            photo_url: photoUrl || null,
          })
          .eq('id', editing.id);
        if (error) throw error;
        onToast('success', `${name.trim()} updated!`);
        if (selectedClient?.id === editing.id) setSelectedClient(null);
      } else {
        const { data: created, error } = await supabase
          .from('clients')
          .insert({
            salon_id: salon.id,
            name: name.trim(),
            phone: clean,
            gender,
            age: age ? Number(age) : null,
            skin_type: finalSkinType,
            beauty_notes: beautyNotes.trim(),
            plan,
            fee: listFee,
            start_date: startDate,
            expiry_date: expiryDate,
            stylist_id: stylistId || null,
            package_id: packageId || null,
            photo_url: photoUrl || null,
            is_demo: false,
          })
          .select('*')
          .single();
        if (error) throw error;

        if (feePaidNow && created) {
          const receiptNo = generateReceiptNo();
          const paidAt = new Date().toISOString();
          const paidAmount = Math.round(parsedAmount);
          const validTill = walkin ? startDate : expiryDate;
          const { error: payErr } = await supabase.from('salon_payments').insert({
            salon_id: salon.id,
            client_id: created.id,
            receipt_no: receiptNo,
            plan: walkin ? 'Walk-in Service' : plan,
            amount: paidAmount,
            mode: paymentMode,
            paid_at: paidAt,
            valid_till: validTill,
            is_demo: false,
          });
          if (payErr) throw payErr;

          onShowReceipt({
            salonName: salon.salon_name,
            salonAddress: salon.address || salon.city,
            salonPhone: salon.phone,
            salonLogo: salon.logo_url,
            receiptNo,
            clientName: created.name,
            clientPhone: created.phone,
            plan: walkin ? 'Walk-in Service' : plan,
            amount: paidAmount,
            mode: paymentMode,
            paidAt,
            validTill,
          });
        }
        onToast('success', `${name.trim()} added!`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to save client.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('clients').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      onToast('success', `${deleteTarget.name} permanently deleted.`);
      if (selectedClient?.id === deleteTarget.id) setSelectedClient(null);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Delete failed.'));
    } finally {
      setDeleting(false);
    }
  }

  function statusBadge(expiryDate: string, planName?: string) {
    if (isWalkinPlan(planName)) {
      return (
        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
          Walk-in
        </span>
      );
    }
    const status = getClientStatus(expiryDate);
    const left = daysUntil(expiryDate);
    if (status === 'expired') {
      return (
        <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
          Expired ({Math.abs(left)}d ago)
        </span>
      );
    }
    if (status === 'due_soon') {
      return (
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
          Due in {left}d
        </span>
      );
    }
    return (
      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
        Active · {left}d left
      </span>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Clients &amp; Members</h1>
          <p className="text-xs text-white/55">{clients.length} registered clients in {salon.salon_name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setBillClient(null);
              setBillOpen(true);
            }}
            disabled={clients.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8C67D]/40 bg-[#E8C67D]/15 px-4 py-2.5 text-sm font-bold text-[#E8C67D] hover:bg-[#E8C67D]/25 transition disabled:opacity-40"
          >
            <Receipt className="h-4 w-4" /> New Bill
          </button>
          <button onClick={openAdd} className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm">
            <UserPlus className="h-4 w-4" /> Add Client
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            className="input-dark pl-10"
            placeholder="Search by name, phone, or package..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'due_soon', label: 'Due Soon' },
            { id: 'expired', label: 'Expired' },
            { id: 'walkin', label: 'Walk-in' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id as typeof filter)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                filter === f.id
                  ? 'bg-[#F2A7C3] text-[#0B090C]'
                  : 'border border-white/10 bg-white/[0.03] text-white/70 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Client Cards Grid */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <p className="text-sm font-semibold text-white/70">No clients match this view.</p>
          <button onClick={openAdd} className="btn-primary mt-4 rounded-xl px-5 py-2.5 text-xs">
            Add Your First Client
          </button>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const st = c.stylist_id ? stylistMap.get(c.stylist_id) : null;
            return (
              <div
                key={c.id}
                className="glass-card flex flex-col justify-between rounded-2xl p-4 hover:border-[#F2A7C3]/35 transition cursor-pointer"
                onClick={() => setSelectedClient(c)}
              >
                <div className="flex items-start gap-3.5">
                  {c.photo_url ? (
                    <img
                      src={c.photo_url}
                      alt={c.name}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover border border-white/15"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3]/25 to-[#E8C67D]/20 text-sm font-bold text-[#F2A7C3]">
                      {getInitials(c.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-white">{c.name}</h3>
                      {c.is_demo && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white/50">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/55">+91 {c.phone}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {statusBadge(c.expiry_date, c.plan)}
                      {!isWalkinPlan(c.plan) && (
                        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/70">
                          {c.plan}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3 text-xs">
                  <div className="text-white/55">
                    {isWalkinPlan(c.plan) ? (
                      <span className="font-semibold text-sky-300">Pay per visit</span>
                    ) : (
                      <>
                        <span className="font-bold text-white">{formatINR(c.fee)}</span> · Exp{' '}
                        {formatDateDDMMYYYY(c.expiry_date)}
                      </>
                    )}
                    {st && <p className="text-[10px] text-[#E8C67D]">Stylist: {st.name}</p>}
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setBillClient(c);
                        setBillOpen(true);
                      }}
                      className="rounded-lg bg-[#E8C67D]/15 p-1.5 text-[#E8C67D] hover:bg-[#E8C67D]/25"
                      title="Create itemized bill"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        c.phone,
                        `Hi ${c.name}, greetings from ${salon.salon_name}! Let us know when you’d like to book your next pampering session. ✨`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"
                      title="Message on WhatsApp"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => openEdit(c)}
                      className="rounded-lg bg-white/8 p-1.5 text-white/75 hover:bg-white/15"
                      title="Edit client"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(c)}
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                      title="Permanently delete client"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Client Profile Modal */}
      {selectedClient && (
        <ModalPortal zIndexClass="z-[80]" onBackdropClick={() => setSelectedClient(null)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                {selectedClient.photo_url ? (
                  <img
                    src={selectedClient.photo_url}
                    alt={selectedClient.name}
                    className="h-16 w-16 rounded-2xl object-cover border border-[#F2A7C3]/40"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F2A7C3]/20 text-xl font-bold text-[#F2A7C3]">
                    {getInitials(selectedClient.name)}
                  </div>
                )}
                <div>
                  <h2 className="font-display text-xl font-bold text-white">{selectedClient.name}</h2>
                  <p className="flex items-center gap-1.5 text-xs text-white/60">
                    <Phone className="h-3 w-3" /> +91 {selectedClient.phone}
                  </p>
                  <div className="mt-1.5">{statusBadge(selectedClient.expiry_date, selectedClient.plan)}</div>
                </div>
              </div>
              <button
                onClick={() => setSelectedClient(null)}
                className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-black/35 p-3">
                <span className="text-white/45">Package</span>
                <p className="mt-0.5 font-bold text-white">
                  {isWalkinPlan(selectedClient.plan)
                    ? 'Walk-in (No Package)'
                    : `${selectedClient.plan} (${formatINR(selectedClient.fee)})`}
                </p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <span className="text-white/45">Valid Till</span>
                <p className="mt-0.5 font-bold text-white">
                  {isWalkinPlan(selectedClient.plan)
                    ? 'Pay per visit'
                    : formatDateDDMMYYYY(selectedClient.expiry_date)}
                </p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <span className="text-white/45">Skin Type</span>
                <p className="mt-0.5 font-bold text-[#F2A7C3]">{selectedClient.skin_type || 'Normal'}</p>
              </div>
              <div className="rounded-xl bg-black/35 p-3">
                <span className="text-white/45">Stylist</span>
                <p className="mt-0.5 font-bold text-[#E8C67D]">
                  {selectedClient.stylist_id ? stylistMap.get(selectedClient.stylist_id)?.name || '—' : 'Unassigned'}
                </p>
              </div>
            </div>

            {selectedClient.package_id && pkgMap.get(selectedClient.package_id) && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E8C67D]/20 bg-[#E8C67D]/10 px-3.5 py-2.5 text-xs text-[#E8C67D]">
                <Sparkles className="h-4 w-4 shrink-0" />
                Care Plan: <strong>{pkgMap.get(selectedClient.package_id)?.name}</strong>
              </div>
            )}

            {selectedClient.beauty_notes && (
              <div className="mt-3 rounded-xl bg-black/35 p-3 text-xs text-white/75">
                <span className="font-bold text-white/90">Beauty Notes:</span> {selectedClient.beauty_notes}
              </div>
            )}

            {/* Payment history */}
            <div className="mt-5">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/60">
                <Receipt className="h-3.5 w-3.5 text-[#E8C67D]" /> Payment History
              </h3>
              <div className="mt-2 space-y-2">
                {payments.filter((p) => p.client_id === selectedClient.id).length === 0 ? (
                  <p className="text-xs text-white/40">No payments yet.</p>
                ) : (
                  payments
                    .filter((p) => p.client_id === selectedClient.id)
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 text-xs">
                        <div>
                          <p className="font-semibold text-white">{p.plan} · {p.mode}</p>
                          <p className="text-[10px] text-white/45">{p.receipt_no} · {formatDateDDMMYYYY(p.paid_at)}</p>
                        </div>
                        <span className="font-bold text-emerald-300">{formatINR(p.amount)}</span>
                      </div>
                    ))
                )}
              </div>
            </div>

            {/* Visit history */}
            <div className="mt-5">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/60">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" /> Recent Visits
              </h3>
              <div className="mt-2 space-y-1.5">
                {visits.filter((v) => v.client_id === selectedClient.id).length === 0 ? (
                  <p className="text-xs text-white/40">No check-ins recorded.</p>
                ) : (
                  visits
                    .filter((v) => v.client_id === selectedClient.id)
                    .slice(0, 6)
                    .map((v) => (
                      <div key={v.id} className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 text-xs">
                        <span className="flex items-center gap-1.5 text-white/80">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> {v.service_note}
                        </span>
                        <span className="text-[10px] text-white/50">{formatDateTime(v.checked_in_at)}</span>
                      </div>
                    ))
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  const target = selectedClient;
                  setSelectedClient(null);
                  setBillClient(target);
                  setBillOpen(true);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8C67D]/40 bg-[#E8C67D]/15 py-2.5 text-xs font-bold text-[#E8C67D] hover:bg-[#E8C67D]/25"
              >
                <Receipt className="h-3.5 w-3.5" /> New Bill
              </button>
              <button
                onClick={() => {
                  const target = selectedClient;
                  setSelectedClient(null);
                  openEdit(target);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2.5 text-xs font-bold text-white hover:bg-white/10"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
              <a
                href={buildWhatsAppUrl(
                  selectedClient.phone,
                  isWalkinPlan(selectedClient.plan)
                    ? `Hi ${selectedClient.name}, greetings from ${salon.salon_name}! Let us know when you’d like to book your next pampering visit. ✨`
                    : `Hi ${selectedClient.name}, your ${selectedClient.plan} package at ${salon.salon_name} is valid till ${formatDateDDMMYYYY(selectedClient.expiry_date)}. ✨`
                )}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <button
                onClick={() => setDeleteTarget(selectedClient)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Add / Edit Client Modal */}
      {modalOpen && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setModalOpen(false)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                {editing ? 'Edit Client' : 'Add New Client'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Photo upload */}
              <div className="flex items-center gap-4">
                {photoUrl ? (
                  <img src={photoUrl} alt="Preview" className="h-16 w-16 rounded-2xl object-cover border border-[#F2A7C3]/40" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.06] text-xs text-white/45">
                    Photo
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10 transition">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploading ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Full Name *</label>
                  <input className="input-dark" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Phone (+91) *</label>
                  <input className="input-dark" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Gender</label>
                  <select className="input-dark" value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Age</label>
                  <input type="number" className="input-dark" value={age} onChange={(e) => setAge(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Skin Type</label>
                  <select className="input-dark" value={skinType} onChange={(e) => setSkinType(e.target.value)}>
                    {SKIN_TYPES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                    <option value={CUSTOM_SKIN_TYPE_OPTION}>Other (Manual)</option>
                  </select>
                </div>
              </div>

              {skinType === CUSTOM_SKIN_TYPE_OPTION && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">
                    Custom Skin Type / Concern
                  </label>
                  <input
                    className="input-dark"
                    placeholder="e.g. Acne-prone, Rosacea, Mature, Dehydrated"
                    value={customSkinType}
                    onChange={(e) => setCustomSkinType(e.target.value)}
                  />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Package Plan (Optional)</label>
                  <select className="input-dark" value={plan} onChange={(e) => handlePlanChange(e.target.value)}>
                    <option value={NO_PACKAGE_PLAN}>Walk-in / No Package</option>
                    {planNames.map((pn) => (
                      <option key={pn} value={pn}>
                        {pn} — {formatINR(planPrices[pn])}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">
                    {isWalkinPlan(plan) ? 'Visit Date' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    className="input-dark"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                  {isWalkinPlan(plan) ? (
                    <p className="mt-1 text-[10px] text-sky-300">
                      Pay-per-visit — won’t show as expired or in Fees Due
                    </p>
                  ) : (
                    <p className="mt-1 text-[10px] text-emerald-300">
                      Expiry auto-set: {formatDateDDMMYYYY(calcExpiryDate(startDate, plan))}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Assign Stylist (Optional)</label>
                  <select className="input-dark" value={stylistId} onChange={(e) => setStylistId(e.target.value)}>
                    <option value="">None</option>
                    {stylists.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Care Routine Plan (Optional)</label>
                  <select className="input-dark" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                    <option value="">None</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Beauty Preferences / Notes</label>
                <textarea
                  className="input-dark min-h-[68px]"
                  placeholder="Skin allergies, preferred facial brand, shade notes..."
                  value={beautyNotes}
                  onChange={(e) => setBeautyNotes(e.target.value)}
                />
              </div>

              {!editing && (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 space-y-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-white">
                    <input
                      type="checkbox"
                      checked={feePaidNow}
                      onChange={(e) => setFeePaidNow(e.target.checked)}
                      className="h-4 w-4 accent-[#F2A7C3]"
                    />
                    {isWalkinPlan(plan)
                      ? 'Record payment now — generate receipt'
                      : `Fee paid now — generate receipt`}
                  </label>
                  {feePaidNow && (() => {
                    const listPrice = isWalkinPlan(plan) ? 0 : Number(planPrices[plan] ?? 1499);
                    const entered = customAmount.trim() === '' ? listPrice : Number(customAmount);
                    const diff = Number.isFinite(entered) ? listPrice - entered : 0;
                    return (
                      <div className="space-y-2.5">
                        <div>
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                            <label className="font-semibold text-white/70">
                              Receipt Amount (₹){' '}
                              <span className="font-normal text-white/45">(editable for discount)</span>
                            </label>
                            {!isWalkinPlan(plan) && diff > 0 && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                Discount: {formatINR(diff)}
                              </span>
                            )}
                            {!isWalkinPlan(plan) && diff < 0 && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                +{formatINR(Math.abs(diff))} extra
                              </span>
                            )}
                          </div>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            className="input-dark"
                            placeholder={isWalkinPlan(plan) ? 'Enter bill amount (₹)' : String(listPrice)}
                            value={customAmount}
                            onChange={(e) => setCustomAmount(e.target.value)}
                          />
                          {!isWalkinPlan(plan) && (
                            <p className="mt-1 text-[10px] text-white/45">
                              Standard plan price: {formatINR(listPrice)}. Editing only affects this receipt.
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {(['UPI', 'Cash', 'Card'] as PaymentMode[]).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPaymentMode(m)}
                              className={`flex-1 rounded-xl py-1.5 text-xs font-bold border transition ${
                                paymentMode === m
                                  ? 'border-[#F2A7C3] bg-[#F2A7C3]/20 text-[#F2A7C3]'
                                  : 'border-white/10 text-white/60'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white/75"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving || uploading} className="btn-primary rounded-xl px-5 py-2.5 text-xs">
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Client'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}

      {billOpen && (
        <WalkinBillModal
          salon={salon}
          client={billClient}
          clients={clients}
          services={services}
          onClose={() => {
            setBillOpen(false);
            setBillClient(null);
          }}
          onBillCreated={(receipt) => {
            setBillOpen(false);
            setBillClient(null);
            onShowReceipt(receipt);
            void onRefresh();
          }}
          onToast={onToast}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Permanently Delete Client?"
        description={`This will permanently remove ${deleteTarget?.name} along with all their payment and visit records. This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
