import { FormEvent, useState } from 'react';
import { Plus, Edit3, Trash2, Phone, Users, X, Scissors } from 'lucide-react';
import { Client, Salon, Stylist } from '../../types';
import { cleanIndianPhone } from '../../lib/format';
import { getErrorMessage, supabase } from '../../lib/supabase';
import { ModalPortal } from '../ModalPortal';

interface StylistsViewProps {
  salon: Salon;
  stylists: Stylist[];
  clients: Client[];
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function StylistsView({ salon, stylists, clients, onRefresh, onToast }: StylistsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Stylist | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [speciality, setSpeciality] = useState('Hair & Skin Specialist');
  const [shift, setShift] = useState('10:00 AM - 08:30 PM');

  function openAdd() {
    setEditing(null);
    setName('');
    setPhone('');
    setSpeciality('Bridal Makeup & Hair Artistry');
    setShift('10:00 AM - 08:30 PM');
    setModalOpen(true);
  }

  function openEdit(st: Stylist) {
    setEditing(st);
    setName(st.name);
    setPhone(st.phone);
    setSpeciality(st.speciality);
    setShift(st.shift || '10:00 AM - 08:30 PM');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        phone: cleanIndianPhone(phone),
        speciality: speciality.trim(),
        shift: shift.trim(),
      };
      if (editing) {
        const { error } = await supabase.from('stylists').update(payload).eq('id', editing.id);
        if (error) throw error;
        onToast('success', 'Stylist updated!');
      } else {
        const { error } = await supabase.from('stylists').insert({
          salon_id: salon.id,
          ...payload,
          is_demo: false,
        });
        if (error) throw error;
        onToast('success', 'Stylist added!');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Could not save stylist.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(st: Stylist) {
    const { error } = await supabase.from('stylists').delete().eq('id', st.id);
    if (error) {
      onToast('error', error.message);
      return;
    }
    onToast('success', `${st.name} removed.`);
    await onRefresh();
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Stylists &amp; Staff</h1>
          <p className="text-xs text-white/55">Manage hair artists, makeup pros, skin therapists &amp; assigned clients</p>
        </div>
        <button onClick={openAdd} className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm">
          <Plus className="h-4 w-4" /> Add Stylist
        </button>
      </div>

      {stylists.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <Scissors className="mx-auto h-9 w-9 text-white/30" />
          <p className="mt-3 text-sm text-white/65">No stylists added yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stylists.map((st) => {
            const assigned = clients.filter((c) => c.stylist_id === st.id);
            return (
              <div key={st.id} className="glass-card rounded-2xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {st.photo_url ? (
                      <img src={st.photo_url} alt={st.name} className="h-12 w-12 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F2A7C3]/15 text-[#F2A7C3]">
                        <Scissors className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-white">{st.name}</h3>
                      <p className="text-xs text-[#F2A7C3]">{st.speciality}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(st)} className="rounded-lg bg-white/8 p-1.5 text-white/75 hover:bg-white/15">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => handleDelete(st)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-white/60">
                  {st.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[#E8C67D]" /> +91 {st.phone}
                    </p>
                  )}
                  <p>Shift: {st.shift || 'Flexible'}</p>
                  <p className="flex items-center gap-1.5 font-semibold text-white/85 pt-1">
                    <Users className="h-3.5 w-3.5 text-emerald-400" /> {assigned.length} assigned client{assigned.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <ModalPortal zIndexClass="z-[85]" onBackdropClick={() => setModalOpen(false)}>
          <div className="glass-card-strong animate-fade-up my-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">{editing ? 'Edit Stylist' : 'Add Stylist'}</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-white/50 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Full Name *</label>
                <input className="input-dark" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Mobile (+91)</label>
                <input className="input-dark" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Speciality *</label>
                <input className="input-dark" value={speciality} onChange={(e) => setSpeciality(e.target.value)} required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Working Shift</label>
                <input className="input-dark" value={shift} onChange={(e) => setShift(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/75">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary rounded-xl px-5 py-2 text-xs">
                  {saving ? 'Saving...' : 'Save Stylist'}
                </button>
              </div>
            </form>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
