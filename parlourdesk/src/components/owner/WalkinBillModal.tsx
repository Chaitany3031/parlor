import { useMemo, useState } from 'react';
import { X, Plus, Minus, Trash2, Search, Receipt, Tag, Loader2 } from 'lucide-react';
import {
  Client,
  PaymentMode,
  ReceiptData,
  ReceiptLineItem,
  Salon,
  SalonService,
} from '../../types';
import { formatINR, generateReceiptNo, todayISO } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface WalkinBillModalProps {
  salon: Salon;
  client: Client | null;
  clients: Client[];
  services: SalonService[];
  onClose: () => void;
  onBillCreated: (receipt: ReceiptData) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const OFFER_CHIPS = ['Festive offer', 'Loyalty discount', 'Referral', 'First visit'];

export function WalkinBillModal({
  salon,
  client,
  clients,
  services,
  onClose,
  onBillCreated,
  onToast,
}: WalkinBillModalProps) {
  const [selectedClientId, setSelectedClientId] = useState(client?.id || clients[0]?.id || '');
  const [items, setItems] = useState<ReceiptLineItem[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');

  // Custom item entry
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  // Discount controls
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');

  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [billDate, setBillDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const activeClient = useMemo(
    () => client || clients.find((c) => c.id === selectedClientId) || null,
    [client, clients, selectedClientId]
  );

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return services
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
      .sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)))
      .slice(0, 12);
  }, [services, serviceSearch]);

  const subtotal = useMemo(
    () => items.reduce((sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.unitPrice), 0),
    [items]
  );

  const rawDisc = Number(discountValue);
  const discountAmount = useMemo(() => {
    if (!Number.isFinite(rawDisc) || rawDisc <= 0 || subtotal <= 0) return 0;
    const calc = discountType === 'percent' ? (subtotal * Math.min(100, rawDisc)) / 100 : rawDisc;
    return Math.min(subtotal, Math.round(calc));
  }, [rawDisc, discountType, subtotal]);

  const total = Math.max(0, Math.round(subtotal - discountAmount));

  function addService(svc: SalonService) {
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.name === svc.name && x.unitPrice === Number(svc.price));
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { name: svc.name, qty: 1, unitPrice: Number(svc.price) || 0 }];
    });
  }

  function addCustomItem() {
    const name = customName.trim();
    const price = Number(customPrice);
    if (!name) {
      onToast('error', 'Enter a service or item name.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      onToast('error', 'Enter a valid price (₹0 or more).');
      return;
    }
    setItems((prev) => [...prev, { name, qty: 1, unitPrice: Math.round(price) }]);
    setCustomName('');
    setCustomPrice('');
  }

  function updateQty(index: number, delta: number) {
    setItems((prev) =>
      prev
        .map((it, i) => (i === index ? { ...it, qty: it.qty + delta } : it))
        .filter((it) => it.qty > 0)
    );
  }

  function updatePrice(index: number, next: string) {
    const val = Number(next);
    if (next !== '' && (!Number.isFinite(val) || val < 0)) return;
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, unitPrice: next === '' ? 0 : Math.round(val) } : it))
    );
  }

  async function handleGenerateBill() {
    if (!activeClient) {
      onToast('error', 'Please select a client first.');
      return;
    }
    if (items.length === 0) {
      onToast('error', 'Add at least one service or item to the bill.');
      return;
    }

    const receiptNo = generateReceiptNo();
    const paidAt =
      billDate === todayISO()
        ? new Date().toISOString()
        : new Date(`${billDate}T12:00:00`).toISOString();

    const itemSummary = items.map((it) => (it.qty > 1 ? `${it.name} ×${it.qty}` : it.name)).join(', ');
    const discNote =
      discountAmount > 0
        ? ` (-${formatINR(discountAmount)}${discountReason.trim() ? ` ${discountReason.trim()}` : ''})`
        : '';
    const planSummary = `Bill: ${itemSummary}${discNote}`.slice(0, 180);

    setSaving(true);
    try {
      const { error } = await supabase.from('salon_payments').insert({
        salon_id: salon.id,
        client_id: activeClient.id,
        receipt_no: receiptNo,
        plan: planSummary,
        amount: total,
        mode,
        paid_at: paidAt,
        valid_till: billDate,
        is_demo: false,
      });
      if (error) throw error;

      const receipt: ReceiptData = {
        salonName: salon.salon_name,
        salonAddress: salon.address || salon.city,
        salonPhone: salon.phone,
        salonLogo: salon.logo_url,
        receiptNo,
        clientName: activeClient.name,
        clientPhone: activeClient.phone,
        plan: items.length === 1 ? items[0].name : `${items.length} Services`,
        amount: total,
        mode,
        paidAt,
        validTill: null,
        items,
        subtotal: Math.round(subtotal),
        discount: discountAmount,
        discountReason: discountReason.trim() || undefined,
      };
      onToast('success', `Bill ${receiptNo} (${formatINR(total)}) generated!`);
      onBillCreated(receipt);
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not save bill.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalPortal zIndexClass="z-[88]" onBackdropClick={onClose}>
      <div className="glass-card-strong animate-fade-up my-auto max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
              <Receipt className="h-5 w-5 text-[#E8C67D]" /> Create Itemized Bill
            </h2>
            <p className="mt-0.5 text-xs text-white/55">
              Combine multiple services, apply a discount with reason, and send the receipt on WhatsApp
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/50 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Client + Bill Date */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Client *</label>
              {client ? (
                <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm font-bold text-white">
                  {client.name} <span className="font-normal text-white/50">· +91 {client.phone}</span>
                </div>
              ) : (
                <select
                  className="input-dark"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                >
                  {clients.length === 0 && <option value="">No clients yet</option>}
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (+91 {c.phone})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Bill Date</label>
              <input
                type="date"
                className="input-dark"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
              />
            </div>
          </div>

          {/* Service Catalog Quick-Add */}
          {services.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5 space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold text-white/80">Tap Services to Add</p>
                <div className="relative sm:w-52">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                  <input
                    className="input-dark py-1.5 pl-8 text-xs"
                    placeholder="Filter services..."
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                {filteredServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => addService(svc)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#F2A7C3]/50 hover:bg-[#F2A7C3]/10 transition"
                  >
                    <Plus className="h-3 w-3 text-[#F2A7C3]" />
                    <span>{svc.name}</span>
                    <span className="text-[#E8C67D]">{formatINR(svc.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add Custom Line Item */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input-dark flex-1 text-xs"
              placeholder="Custom service / product (e.g. Hair Serum, Eyebrows)"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <input
              type="number"
              min={0}
              className="input-dark sm:w-28 text-xs"
              placeholder="Price (₹)"
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
            />
            <button
              type="button"
              onClick={addCustomItem}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E8C67D]/40 bg-[#E8C67D]/15 px-4 py-2 text-xs font-bold text-[#E8C67D] hover:bg-[#E8C67D]/25 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </button>
          </div>

          {/* Line Items List */}
          <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">
              Bill Items ({items.length})
            </p>
            {items.length === 0 ? (
              <p className="py-5 text-center text-xs text-white/40">
                No items yet — tap a service above or add a custom item.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {items.map((it, idx) => (
                  <div
                    key={`${it.name}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-xs"
                  >
                    <p className="min-w-0 flex-1 truncate font-semibold text-white">{it.name}</p>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-white/10 bg-black/40">
                        <button
                          type="button"
                          onClick={() => updateQty(idx, -1)}
                          className="p-1.5 text-white/70 hover:text-white"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-bold text-white">{it.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(idx, 1)}
                          className="p-1.5 text-white/70 hover:text-white"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        className="input-dark w-20 py-1 text-right text-xs"
                        value={it.unitPrice}
                        onChange={(e) => updatePrice(idx, e.target.value)}
                      />
                      <span className="w-16 text-right font-bold text-emerald-300">
                        {formatINR(it.qty * it.unitPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1 text-white/40 hover:text-rose-300"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Discount & Reason */}
          <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white/80">
                <Tag className="h-3.5 w-3.5 text-emerald-300" /> Discount (Optional)
              </span>
              <div className="inline-flex rounded-lg border border-white/10 bg-black/40 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDiscountType('flat')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    discountType === 'flat' ? 'bg-[#F2A7C3] text-[#0B090C]' : 'text-white/60'
                  }`}
                >
                  ₹ Flat
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    discountType === 'percent' ? 'bg-[#F2A7C3] text-[#0B090C]' : 'text-white/60'
                  }`}
                >
                  % Off
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="number"
                min={0}
                max={discountType === 'percent' ? 100 : undefined}
                className="input-dark text-xs"
                placeholder={discountType === 'percent' ? 'e.g. 10 (%)' : 'e.g. 200 (₹)'}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
              <input
                className="input-dark text-xs sm:col-span-2"
                placeholder="Reason (e.g. Festive offer, Loyalty, Referral)"
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OFFER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDiscountReason(chip)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                    discountReason === chip
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-white/[0.05] text-white/55 hover:text-white'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Totals & Payment Mode */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E8C67D]/25 bg-black/45 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs">
              <p className="text-white/60">
                Subtotal: <span className="font-semibold text-white">{formatINR(subtotal)}</span>
              </p>
              {discountAmount > 0 && (
                <p className="text-emerald-300">
                  Discount{discountReason.trim() ? ` (${discountReason.trim()})` : ''}: -{formatINR(discountAmount)}
                </p>
              )}
              <p className="text-lg font-extrabold text-white">
                Total: <span className="text-[#E8C67D]">{formatINR(total)}</span>
              </p>
            </div>
            <div className="flex gap-2">
              {(['UPI', 'Cash', 'Card'] as PaymentMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    mode === m
                      ? 'border-[#F2A7C3] bg-[#F2A7C3]/20 text-[#F2A7C3]'
                      : 'border-white/10 text-white/60'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white/75"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleGenerateBill}
              disabled={saving || items.length === 0 || !activeClient}
              className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs disabled:opacity-40"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? 'Saving Bill...' : `Generate Receipt (${formatINR(total)})`}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
