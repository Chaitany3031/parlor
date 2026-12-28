import { FormEvent, useState } from 'react';
import { Sparkles, Edit3, Plus, Trash2, X } from 'lucide-react';
import { CareStep, Salon, ServicePackage } from '../../types';
import { DEFAULT_CARE_PACKAGES } from '../../lib/seedData';
import { formatINR } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface PackagesViewProps {
  salon: Salon;
  packages: ServicePackage[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function PackagesView({ salon, packages, onRefresh, onToast }: PackagesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServicePackage | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Glow Plan');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('1499');
  const [schedule, setSchedule] = useState<CareStep[]>(DEFAULT_CARE_PACKAGES[0].schedule);

  function openAdd() {
    setEditing(null);
    setName('');
    setCategory('Glow Plan');
    setDescription('');
    setPrice('1499');
    setSchedule(DEFAULT_CARE_PACKAGES[0].schedule.map((s) => ({ ...s })));
    setModalOpen(true);
  }

  function openEdit(pkg: ServicePackage) {
    setEditing(pkg);
    setName(pkg.name);
    setCategory(pkg.category);
    setDescription(pkg.description);
    setPrice(String(pkg.price));
    setSchedule(
      Array.isArray(pkg.schedule) && pkg.schedule.length > 0
        ? pkg.schedule.map((s) => ({ ...s }))
        : DEFAULT_CARE_PACKAGES[0].schedule.map((s) => ({ ...s }))
    );
    setModalOpen(true);
  }

  async function seedDefaults() {
    const { error } = await supabase.from('service_packages').insert(
      DEFAULT_CARE_PACKAGES.map((p) => ({
        salon_id: salon.id,
        ...p,
        is_demo: false,
      }))
    );
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', '3 ready beauty care plans created!');
    await onRefresh();
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category: category.trim(),
        description: description.trim(),
        price: Number(price) || 0,
        duration_label: `${schedule.length}-Day Ritual`,
        schedule,
      };
      if (editing) {
        const { error } = await supabase.from('service_packages').update(payload).eq('id', editing.id);
        if (error) throw error;
        onToast('success', 'Care plan updated!');
      } else {
        const { error } = await supabase.from('service_packages').insert({
          salon_id: salon.id,
          ...payload,
          is_demo: false,
        });
        if (error) throw error;
        onToast('success', 'Care plan created!');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Save failed.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(pkg: ServicePackage) {
    const { error } = await supabase.from('service_packages').delete().eq('id', pkg.id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', `${pkg.name} deleted.`);
    await onRefresh();
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Beauty Care Plans</h1>
          <p className="text-xs text-white/55">6-day guided skin, hair &amp; bridal prep routines shown in the Client App</p>
        </div>
        <div className="flex gap-2">
          {packages.length === 0 && (
            <button onClick={seedDefaults} className="rounded-xl border border-[#E8C67D]/35 bg-[#E8C67D]/10 px-3.5 py-2 text-xs font-bold text-[#E8C67D]">
              Load 3 Starter Plans
            </button>
          )}
          <button onClick={openAdd} className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs">
            <Plus className="h-4 w-4" /> New Plan
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {packages.map((pkg) => (
          <div key={pkg.id} className="glass-card flex flex-col justify-between rounded-3xl p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-[#F2A7C3]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#F2A7C3]">
                    {pkg.category}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-white">{pkg.name}</h3>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(pkg)} className="rounded-lg bg-white/8 p-1.5 text-white/75 hover:bg-white/15">
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => handleDelete(pkg)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-1 text-xs text-white/60">{pkg.description}</p>
              <p className="mt-2 text-sm font-extrabold text-[#E8C67D]">{formatINR(pkg.price)}</p>

              <div className="mt-4 space-y-2">
                {(Array.isArray(pkg.schedule) ? pkg.schedule : []).map((st, idx) => (
                  <div key={idx} className="rounded-xl bg-black/30 p-2.5 text-xs">
                    <p className="font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-[#F2A7C3]" /> {st.day}: {st.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/55">{st.steps}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setModalOpen(false)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editing ? 'Edit Care Plan' : 'New Care Plan'}</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Plan Name *</label>
                  <input className="input-dark" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Category</label>
                  <input className="input-dark" value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-white/70">Description</label>
                  <input className="input-dark" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-white/70">Price (₹)</label>
                  <input type="number" className="input-dark" value={price} onChange={(e) => setPrice(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#E8C67D]">6-Day Care Schedule</p>
                {schedule.map((st, idx) => (
                  <div key={idx} className="grid gap-2 rounded-xl bg-black/30 p-3 sm:grid-cols-3">
                    <input
                      className="input-dark text-xs"
                      value={st.title}
                      placeholder={`${st.day} Title`}
                      onChange={(e) => {
                        const copy = [...schedule];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setSchedule(copy);
                      }}
                    />
                    <input
                      className="input-dark text-xs sm:col-span-2"
                      value={st.steps}
                      placeholder="Care instructions"
                      onChange={(e) => {
                        const copy = [...schedule];
                        copy[idx] = { ...copy[idx], steps: e.target.value };
                        setSchedule(copy);
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/75">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary rounded-xl px-5 py-2 text-xs">
                  {saving ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
