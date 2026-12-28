import { FormEvent, useState } from 'react';
import { Upload, Loader2, Database, Trash2, Save, Download, QrCode, Lock, X } from 'lucide-react';
import { PlatformSettings, Salon, ServicePackage } from '../../types';
import { DEFAULT_PLAN_PRICES } from '../../lib/config';
import { DEMO_STYLISTS, buildDemoClients } from '../../lib/seedData';
import { generateReceiptNo, todayISO, addDaysISO } from '../../lib/format';
import { getErrorMessage, supabase, uploadMediaFile } from '../../lib/supabase';

interface SettingsViewProps {
  salon: Salon;
  platformSettings: PlatformSettings | null;
  packages: ServicePackage[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
  canInstall: boolean;
  onInstallApp: () => void;
}

export function SettingsView({
  salon,
  platformSettings,
  packages,
  onRefresh,
  onToast,
  canInstall,
  onInstallApp,
}: SettingsViewProps) {
  const [salonName, setSalonName] = useState(salon.salon_name);
  const [ownerName, setOwnerName] = useState(salon.owner_name);
  const [city, setCity] = useState(salon.city);
  const [address, setAddress] = useState(salon.address || '');
  const [phone, setPhone] = useState(salon.phone);
  const [openTime, setOpenTime] = useState(salon.open_time || '09:30');
  const [closeTime, setCloseTime] = useState(salon.close_time || '21:30');
  const [logoUrl, setLogoUrl] = useState(salon.logo_url || '');
  const [prices, setPrices] = useState<Record<string, number>>({
    ...DEFAULT_PLAN_PRICES,
    ...(salon.plan_prices || {}),
  });

  // Optional Direct Customer Payment (UPI / QR Scanner) — gated by global & admin per-salon flag
  const globalPayEnabled = platformSettings?.feature_salon_payments !== false;
  const adminPayAllowed = Boolean(salon.payment_feature_enabled);
  const [payEnabled, setPayEnabled] = useState(Boolean(salon.payment_method_enabled));
  const [upiId, setUpiId] = useState(salon.upi_id || '');
  const [payQrUrl, setPayQrUrl] = useState(salon.payment_qr_url || '');
  const [payNote, setPayNote] = useState(salon.payment_note || '');
  const [uploadingQr, setUploadingQr] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  async function handleQrUpload(file: File | undefined) {
    if (!file) return;
    setUploadingQr(true);
    try {
      const url = await uploadMediaFile(file, `${salon.id}/payment-qr`);
      setPayQrUrl(url);
      onToast('success', 'QR Scanner photo uploaded! Click Save Settings to apply.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'QR upload failed.'));
    } finally {
      setUploadingQr(false);
    }
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, `${salon.id}/logo`);
      setLogoUrl(url);
      onToast('success', 'Logo uploaded! Click Save Settings to apply.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Logo upload failed.'));
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase
        .from('salons')
        .update({
          salon_name: salonName.trim(),
          owner_name: ownerName.trim(),
          city: city.trim(),
          address: address.trim(),
          phone: phone.trim(),
          open_time: openTime,
          close_time: closeTime,
          logo_url: logoUrl || null,
          plan_prices: prices,
          ...(globalPayEnabled && adminPayAllowed
            ? {
                payment_method_enabled: payEnabled,
                upi_id: upiId.trim(),
                payment_qr_url: payQrUrl || null,
                payment_note: payNote.trim(),
              }
            : {}),
        })
        .eq('id', salon.id);
      if (error) throw error;
      onToast('success', 'Salon settings saved!');
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to save settings.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleLoadDemo() {
    setDemoBusy(true);
    try {
      // 1. Insert 2 demo stylists
      const { data: createdStylists, error: sErr } = await supabase
        .from('stylists')
        .insert(DEMO_STYLISTS.map((st) => ({ salon_id: salon.id, ...st, is_demo: true })))
        .select('*');
      if (sErr) throw sErr;

      // 2. Insert 15 realistic Indian salon clients
      const demoClientsRaw = buildDemoClients().map((c, idx) => ({
        salon_id: salon.id,
        ...c,
        stylist_id: createdStylists && createdStylists.length > 0 ? createdStylists[idx % createdStylists.length].id : null,
        package_id: packages.length > 0 ? packages[idx % packages.length].id : null,
        is_demo: true,
      }));
      const { data: createdClients, error: cErr } = await supabase.from('clients').insert(demoClientsRaw).select('*');
      if (cErr) throw cErr;

      // 3. Spread realistic payments across the last 6 months
      const now = new Date();
      const modes: Array<'UPI' | 'Cash' | 'Card'> = ['UPI', 'Cash', 'Card'];
      const demoPayments = (createdClients || []).flatMap((c, idx) => {
        const monthsAgo = idx % 6;
        const paidDate = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(25, 4 + idx));
        return [
          {
            salon_id: salon.id,
            client_id: c.id,
            receipt_no: generateReceiptNo(),
            plan: c.plan,
            amount: c.fee,
            mode: modes[idx % 3],
            paid_at: paidDate.toISOString(),
            valid_till: c.expiry_date,
            is_demo: true,
          },
        ];
      });
      const { error: payErr } = await supabase.from('salon_payments').insert(demoPayments);
      if (payErr) throw payErr;

      // 4. Recent visits
      const demoVisits = (createdClients || []).slice(0, 8).map((c, idx) => ({
        salon_id: salon.id,
        client_id: c.id,
        service_note: idx % 2 === 0 ? 'Hydra Facial Check-in' : 'Hair Spa Visit',
        checked_in_at: new Date(Date.now() - idx * 1000 * 60 * 60 * 18).toISOString(),
        is_demo: true,
      }));
      const { error: visErr } = await supabase.from('salon_visits').insert(demoVisits);
      if (visErr) throw visErr;

      // 5. Today & upcoming demo appointments
      const today = todayISO();
      const demoApts = (createdClients || []).slice(0, 4).map((c, idx) => ({
        salon_id: salon.id,
        client_id: c.id,
        client_name: c.name,
        client_phone: c.phone,
        service_ids: [],
        service_names: idx === 0 ? 'Hydra-Luxe 24K Gold Facial' : idx === 1 ? 'Keratin Deep Infusion & Hair Spa' : 'Gel Luxury Spa Manicure',
        stylist_id: createdStylists?.[idx % (createdStylists.length || 1)]?.id || null,
        appointment_date: idx < 2 ? today : addDaysISO(today, idx),
        time_slot: ['11:30 AM', '03:00 PM', '05:00 PM', '06:30 PM'][idx],
        duration_min: 60,
        total_price: [2199, 1899, 899, 1499][idx],
        status: 'confirmed',
        payment_mode: modes[idx % 3],
        notes: 'Demo booking',
        is_demo: true,
      }));
      const { error: aptErr } = await supabase.from('salon_appointments').insert(demoApts);
      if (aptErr) throw aptErr;

      // 6. Demo customer reviews (ported from Angels Parlor project)
      const { error: revErr } = await supabase.from('salon_reviews').insert([
        { salon_id: salon.id, reviewer_name: 'Ananya Sharma', rating: 5.0, review_text: 'Absolutely heavenly experience! The staff are true artists. My hair never looked this shiny and vibrant.', is_demo: true },
        { salon_id: salon.id, reviewer_name: 'Pooja Varma', rating: 5.0, review_text: 'The Hydra-Luxe Gold Facial left my skin glowing for days. Spotless hygiene and very professional.', is_demo: true },
        { salon_id: salon.id, reviewer_name: 'Rohan Kulkarni', rating: 4.5, review_text: 'Super sleek vibe and minimal waiting time. Booked online smoothly!', is_demo: true },
      ]);
      if (revErr) throw revErr;

      onToast('success', 'Loaded 15 demo clients, 2 stylists, 6-month payments, visits, appointments & reviews!');
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to load demo data.'));
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleClearDemo() {
    setDemoBusy(true);
    try {
      const results = await Promise.all([
        supabase.from('salon_reviews').delete().eq('salon_id', salon.id).eq('is_demo', true),
        supabase.from('salon_appointments').delete().eq('salon_id', salon.id).eq('is_demo', true),
        supabase.from('salon_visits').delete().eq('salon_id', salon.id).eq('is_demo', true),
        supabase.from('salon_payments').delete().eq('salon_id', salon.id).eq('is_demo', true),
        supabase.from('clients').delete().eq('salon_id', salon.id).eq('is_demo', true),
        supabase.from('stylists').delete().eq('salon_id', salon.id).eq('is_demo', true),
      ]);
      const err = results.find((r) => r.error)?.error;
      if (err) throw err;
      onToast('success', 'All demo rows removed cleanly!');
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to clear demo data.'));
    } finally {
      setDemoBusy(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Salon Settings</h1>
          <p className="text-xs text-white/55">Branding, pricing, timings &amp; demo data</p>
        </div>
        {canInstall && (
          <button onClick={onInstallApp} className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs">
            <Download className="h-4 w-4" /> Install App on Phone
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="glass-card rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="h-16 w-16 rounded-2xl object-cover border border-[#E8C67D]/40" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.06] text-xs text-white/40">Logo</div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold text-white hover:bg-white/10">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload Salon Logo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
          </label>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">Salon Name</label>
            <input className="input-dark" value={salonName} onChange={(e) => setSalonName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">Owner Name</label>
            <input className="input-dark" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">City</label>
            <input className="input-dark" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">Phone (+91)</label>
            <input className="input-dark" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-white/70">Full Address (shown on receipts &amp; Client App)</label>
            <input className="input-dark" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">Open Time</label>
            <input type="time" className="input-dark" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/70">Close Time</label>
            <input type="time" className="input-dark" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
          </div>
        </div>

        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#E8C67D]">Membership Package Prices (₹)</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.keys(prices).map((key) => (
              <div key={key}>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">{key}</label>
                <input
                  type="number"
                  className="input-dark"
                  value={prices[key]}
                  onChange={(e) => setPrices((prev) => ({ ...prev, [key]: Number(e.target.value) || 0 }))}
                />
              </div>
            ))}
          </div>
        </div>

        {globalPayEnabled && (
          <div className="rounded-2xl border border-[#E8C67D]/25 bg-black/35 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#E8C67D]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E8C67D]">
                  Direct Customer Payments (UPI / QR Scanner)
                </h3>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                  Optional · Beta
                </span>
              </div>
              {adminPayAllowed && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-white">
                  <input
                    type="checkbox"
                    checked={payEnabled}
                    onChange={(e) => setPayEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#E8C67D]"
                  />
                  Show to Customers
                </label>
              )}
            </div>

            {!adminPayAllowed ? (
              <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-white/65">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
                <p>
                  This optional payment scanner feature is currently disabled for your salon. Ask the ParlourDesk Super
                  Admin to enable <strong>UPI/QR Payments</strong> for your account so customers can pay directly to your
                  bank with 0% fees.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-white/60">
                  Upload your GPay / PhonePe / Paytm QR scanner photo and/or enter your UPI ID. Customers will see it on
                  the Client App and right after booking online.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  {payQrUrl ? (
                    <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-[#E8C67D]/40 bg-white p-1">
                      <img src={payQrUrl} alt="Payment QR" className="h-full w-full rounded-xl object-contain" />
                      <button
                        type="button"
                        onClick={() => setPayQrUrl('')}
                        className="absolute -right-1 -top-1 rounded-full bg-rose-600 p-1 text-white shadow"
                        title="Remove QR photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/[0.03] text-center text-[10px] text-white/40 px-2">
                      No QR Uploaded
                    </div>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E8C67D]/35 bg-[#E8C67D]/10 px-4 py-2.5 text-xs font-bold text-[#E8C67D] hover:bg-[#E8C67D]/20 transition">
                    {uploadingQr ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {uploadingQr ? 'Uploading...' : 'Upload QR Scanner Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleQrUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-white/65">UPI ID (for 1-tap Pay App link)</label>
                    <input
                      className="input-dark font-mono text-xs"
                      placeholder="e.g. angels@okaxis"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-white/65">Account Name / Note (optional)</label>
                    <input
                      className="input-dark text-xs"
                      placeholder="e.g. Pay to Sunita Patil · Send screenshot"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <button type="submit" disabled={saving || uploading || uploadingQr} className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {/* Demo Data Section */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <Database className="h-4 w-4 text-[#F2A7C3]" /> Demo Data Controls
        </h2>
        <p className="mt-1 text-xs text-white/60">
          Load 15 realistic Indian salon clients (active, due soon &amp; expired), 2 stylists, 6 months of payments,
          check-ins &amp; appointments to test everything. Clear removes ONLY demo rows.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={handleLoadDemo}
            disabled={demoBusy}
            className="btn-primary rounded-xl px-5 py-2.5 text-xs"
          >
            {demoBusy ? 'Working...' : 'Load Demo Data'}
          </button>
          <button
            onClick={handleClearDemo}
            disabled={demoBusy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
