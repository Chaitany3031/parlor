import { FormEvent, useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, Star, Sparkles, X, Upload, Loader2, Clock } from 'lucide-react';
import { Salon, SalonService } from '../../types';
import { SERVICE_CATEGORIES } from '../../lib/config';
import { SIGNATURE_SERVICES } from '../../lib/seedData';
import { formatINR } from '../../lib/format';
import { getErrorMessage, supabase, uploadMediaFile } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface ServicesViewProps {
  salon: Salon;
  services: SalonService[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ServicesView({ salon, services, onRefresh, onToast }: ServicesViewProps) {
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingPreset, setLoadingPreset] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(SERVICE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('799');
  const [durationMin, setDurationMin] = useState('45');
  const [popular, setPopular] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  const filtered = useMemo(() => {
    if (catFilter === 'All') return services;
    return services.filter((s) => s.category === catFilter);
  }, [services, catFilter]);

  function openAdd() {
    setEditing(null);
    setName('');
    setCategory(SERVICE_CATEGORIES[0]);
    setDescription('');
    setPrice('799');
    setDurationMin('45');
    setPopular(false);
    setImageUrl('');
    setModalOpen(true);
  }

  function openEdit(s: SalonService) {
    setEditing(s);
    setName(s.name);
    setCategory(s.category);
    setDescription(s.description || '');
    setPrice(String(s.price));
    setDurationMin(String(s.duration_min));
    setPopular(Boolean(s.popular));
    setImageUrl(s.image_url || '');
    setModalOpen(true);
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMediaFile(file, `${salon.id}/services`);
      setImageUrl(url);
      onToast('success', 'Service image uploaded.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Upload failed.'));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        description: description.trim(),
        price: Number(price) || 0,
        duration_min: Number(durationMin) || 30,
        popular,
        image_url: imageUrl || null,
      };
      if (editing) {
        const { error } = await supabase.from('salon_services').update(payload).eq('id', editing.id);
        if (error) throw error;
        onToast('success', 'Service updated!');
      } else {
        const { error } = await supabase.from('salon_services').insert({
          salon_id: salon.id,
          ...payload,
          is_demo: false,
        });
        if (error) throw error;
        onToast('success', 'Service added!');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not save service.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: SalonService) {
    const { error } = await supabase.from('salon_services').delete().eq('id', s.id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', `${s.name} deleted.`);
    await onRefresh();
  }

  async function loadSignatureMenu() {
    setLoadingPreset(true);
    try {
      const existingNames = new Set(services.map((s) => s.name.toLowerCase()));
      const toInsert = SIGNATURE_SERVICES.filter((s) => !existingNames.has(s.name.toLowerCase())).map((s) => ({
        salon_id: salon.id,
        ...s,
        is_demo: false,
      }));
      if (toInsert.length === 0) {
        onToast('info', 'Signature menu is already loaded!');
        return;
      }
      const { error } = await supabase.from('salon_services').insert(toInsert);
      if (error) throw error;
      onToast('success', `Loaded ${toInsert.length} signature salon services!`);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to load preset.'));
    } finally {
      setLoadingPreset(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Service Menu</h1>
          <p className="text-xs text-white/55">Manage hair, facial, bridal, nail, spa &amp; waxing rates</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadSignatureMenu}
            disabled={loadingPreset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8C67D]/35 bg-[#E8C67D]/10 px-3.5 py-2 text-xs font-bold text-[#E8C67D] hover:bg-[#E8C67D]/20 transition"
          >
            <Sparkles className="h-3.5 w-3.5" /> {loadingPreset ? 'Loading...' : 'Load Angels Signature Menu'}
          </button>
          <button onClick={openAdd} className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs">
            <Plus className="h-4 w-4" /> Add Service
          </button>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {['All', ...SERVICE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              catFilter === cat
                ? 'bg-[#F2A7C3] text-[#0B090C]'
                : 'border border-white/10 bg-white/[0.03] text-white/70 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <p className="text-sm text-white/65">No services in this category yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
            <div key={s.id} className="glass-card overflow-hidden rounded-2xl flex flex-col">
              <div className="relative h-36 bg-black/40">
                {s.image_url ? (
                  <img src={s.image_url} alt={s.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-white/25">
                    <Sparkles className="h-8 w-8" />
                  </div>
                )}
                {s.popular && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0B090C]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#E8C67D] border border-[#E8C67D]/30">
                    <Star className="h-3 w-3 fill-current" /> Popular
                  </span>
                )}
                <span className="absolute right-3 bottom-3 rounded-xl bg-[#0B090C]/85 px-2.5 py-1 text-sm font-extrabold text-emerald-300 border border-white/10">
                  {formatINR(s.price)}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#F2A7C3]">{s.category}</p>
                  <h3 className="mt-1 text-sm font-bold text-white">{s.name}</h3>
                  {s.description && <p className="mt-1 text-xs text-white/55 line-clamp-2">{s.description}</p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3">
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/55">
                    <Clock className="h-3 w-3 text-[#E8C67D]" /> {s.duration_min} min
                  </span>
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(s)} className="rounded-lg bg-white/8 p-1.5 text-white/75 hover:bg-white/15">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => handleDelete(s)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setModalOpen(false)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editing ? 'Edit Service' : 'Add Service'}</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="flex items-center gap-3">
                {imageUrl ? (
                  <img src={imageUrl} alt="Service" className="h-14 w-20 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-14 w-20 items-center justify-center rounded-xl bg-white/5 text-[10px] text-white/40">Image</div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/10">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
                </label>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Service Name *</label>
                <input className="input-dark" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Category</label>
                <select className="input-dark" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Price (₹) *</label>
                  <input type="number" className="input-dark" value={price} onChange={(e) => setPrice(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Duration (mins)</label>
                  <input type="number" className="input-dark" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Description</label>
                <textarea className="input-dark min-h-[68px]" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-white/80 cursor-pointer">
                <input type="checkbox" checked={popular} onChange={(e) => setPopular(e.target.checked)} className="accent-[#E8C67D]" />
                Mark as Popular Service
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/75">Cancel</button>
                <button type="submit" disabled={saving || uploading} className="btn-primary rounded-xl px-5 py-2 text-xs">
                  {saving ? 'Saving...' : 'Save Service'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
