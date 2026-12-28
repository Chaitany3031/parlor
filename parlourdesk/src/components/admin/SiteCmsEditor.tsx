import { useMemo, useState } from 'react';
import {
  Palette,
  Image as ImageIcon,
  Instagram,
  Star,
  LayoutTemplate,
  Eye,
  Save,
  Upload,
  Loader2,
  Plus,
  Trash2,
  ExternalLink,
  RotateCcw,
  Globe,
  ArrowUp,
  ArrowDown,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  CmsFeatureIcon,
  CmsFeatureItem,
  CmsGalleryItem,
  CmsInstagramPost,
  CmsReviewItem,
  SiteCms,
} from '../../types/cms';
import { DEFAULT_SITE_CMS, getInstagramEmbedUrl } from '../../lib/defaultCms';
import { getErrorMessage, supabase, uploadMediaFile } from '../../lib/supabase';
import { logAdminAction } from '../../lib/auditLog';
import { applySiteMeta } from '../../lib/applySiteMeta';

interface SiteCmsEditorProps {
  initialCms: SiteCms;
  onCmsSaved: (cms: SiteCms) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type CmsTab = 'brand' | 'hero' | 'gallery' | 'instagram' | 'reviews' | 'saas' | 'visibility';

const DEFAULT_GALLERY_CATS = ['Bridal', 'Makeup', 'Hair', 'Facial', 'Nails', 'Spa'];
const FEATURE_ICONS: Array<{ value: CmsFeatureIcon; label: string }> = [
  { value: 'users', label: 'Clients / Users' },
  { value: 'calendar', label: 'Calendar / Bookings' },
  { value: 'message', label: 'WhatsApp / Message' },
  { value: 'qr', label: 'QR / Check-in' },
  { value: 'smartphone', label: 'Mobile App' },
  { value: 'chart', label: 'Analytics Chart' },
  { value: 'scissors', label: 'Scissors / Stylist' },
  { value: 'shield', label: 'Security / Admin' },
  { value: 'sparkles', label: 'Sparkles / Beauty' },
];

const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB cap to protect Supabase free-tier storage & mobile speed

function detectMediaType(fileOrUrl: File | string): 'image' | 'video' {
  if (typeof fileOrUrl === 'string') {
    return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(fileOrUrl.trim()) ? 'video' : 'image';
  }
  return fileOrUrl.type.startsWith('video/') ? 'video' : 'image';
}

function moveItem<T>(arr: T[], idx: number, dir: -1 | 1): T[] {
  const nextIdx = idx + dir;
  if (nextIdx < 0 || nextIdx >= arr.length) return arr;
  const copy = [...arr];
  [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
  return copy;
}

export function SiteCmsEditor({ initialCms, onCmsSaved, onToast }: SiteCmsEditorProps) {
  const [cms, setCms] = useState<SiteCms>(initialCms);
  const [lastSavedJson, setLastSavedJson] = useState(() => JSON.stringify(initialCms));
  const [tab, setTab] = useState<CmsTab>('brand');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Gallery Create state
  const [newCap, setNewCap] = useState('');
  const [newCat, setNewCat] = useState(
    initialCms.gallery_categories?.[0] || DEFAULT_GALLERY_CATS[0]
  );
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');

  const galleryCategories =
    cms.gallery_categories && cms.gallery_categories.length > 0
      ? cms.gallery_categories
      : DEFAULT_GALLERY_CATS;

  function handleAddCategory() {
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (galleryCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      onToast('error', `Category "${clean}" already exists.`);
      return;
    }
    setCms((prev) => ({
      ...prev,
      gallery_categories: [...galleryCategories, clean],
    }));
    setNewCat(clean);
    setNewCategoryName('');
    onToast('success', `Category "${clean}" added! Click Save & Publish Live.`);
  }

  function handleDeleteCategory(cat: string) {
    if (galleryCategories.length <= 1) {
      onToast('error', 'Keep at least one gallery category.');
      return;
    }
    const nextCats = galleryCategories.filter((c) => c !== cat);
    const fallback = nextCats[0];
    setCms((prev) => ({
      ...prev,
      gallery_categories: nextCats,
      gallery: prev.gallery.map((g) => (g.category === cat ? { ...g, category: fallback } : g)),
    }));
    if (newCat === cat) setNewCat(fallback);
    onToast('info', `Removed "${cat}" (moved any photos to "${fallback}").`);
  }

  // Instagram Create state
  const [newIgUrl, setNewIgUrl] = useState('');
  const [newIgCap, setNewIgCap] = useState('');
  const [previewIgId, setPreviewIgId] = useState<string | null>(null);

  // Feature Create state
  const [newFeatTitle, setNewFeatTitle] = useState('');
  const [newFeatDesc, setNewFeatDesc] = useState('');
  const [newFeatIcon, setNewFeatIcon] = useState<CmsFeatureIcon>('sparkles');

  // FAQ Create state
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const hasUnsaved = useMemo(() => JSON.stringify(cms) !== lastSavedJson, [cms, lastSavedJson]);

  async function saveCms() {
    setSaving(true);
    try {
      // Ensure auth session is fresh before saving
      const { error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr) throw sessionErr;

      let saveErr: { code?: string; message?: string; details?: string; hint?: string } | null = null;
      const rpcRes = await supabase.rpc('update_site_cms', { p_cms: cms });
      saveErr = rpcRes.error;

      // Fallback to direct RLS-protected update if PostgREST RPC schema cache is stale
      if (saveErr) {
        const directRes = await supabase
          .from('salon_platform_settings')
          .update({
            site_cms: cms,
            updated_at: new Date().toISOString(),
          })
          .eq('id', 1);
        if (!directRes.error) {
          saveErr = null;
        } else {
          // If row id=1 somehow missing, try upsert
          const upsertRes = await supabase
            .from('salon_platform_settings')
            .upsert({
              id: 1,
              site_cms: cms,
              updated_at: new Date().toISOString(),
            });
          if (!upsertRes.error) {
            saveErr = null;
          } else {
            saveErr = rpcRes.error || directRes.error || upsertRes.error;
          }
        }
      }

      if (saveErr) throw saveErr;

      applySiteMeta(cms);
      setLastSavedJson(JSON.stringify(cms));
      onCmsSaved(cms);
      void logAdminAction({
        action: 'update_cms',
        targetType: 'cms',
        targetId: '1',
        targetLabel: cms.brand_name || 'Website CMS',
        details: {
          gallery_count: cms.gallery.length,
          instagram_count: cms.instagram_posts.length,
          review_count: cms.reviews.length,
        },
      });
      onToast('success', 'Website CMS published live! Changes are now visible to all visitors.');
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Failed to save CMS. Please check your connection and try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function uploadAsset(file: File | undefined, folder: string, key: string, onUrl: (url: string) => void) {
    if (!file) return;
    if (file.type.startsWith('video/') && file.size > MAX_VIDEO_BYTES) {
      onToast(
        'error',
        'Video is over 20 MB. Please compress it under 20 MB or add it under the Instagram tab as a Reel embed (saves bandwidth & loads faster).'
      );
      return;
    }
    setUploadingKey(key);
    try {
      const url = await uploadMediaFile(file, folder);
      onUrl(url);
      onToast('success', `${file.type.startsWith('video/') ? 'Video' : 'Image'} uploaded! Click Save & Publish Live to apply.`);
    } catch (err) {
      onToast('error', getErrorMessage(err, 'Upload failed.'));
    } finally {
      setUploadingKey(null);
    }
  }

  // GALLERY CRUD
  async function handleAddGalleryPhoto(file: File | undefined) {
    if (!file) return;
    const mediaType = detectMediaType(file);
    await uploadAsset(file, 'cms/gallery', 'new-gallery', (url) => {
      const item: CmsGalleryItem = {
        id: `g-${Date.now()}`,
        image_url: url,
        caption: newCap.trim() || `${newCat} ${mediaType === 'video' ? 'Video' : 'Makeover'}`,
        category: newCat,
        media_type: mediaType,
      };
      setCms((prev) => ({ ...prev, gallery: [item, ...prev.gallery] }));
      setNewCap('');
    });
  }

  function handleAddGalleryByUrl() {
    const trimmed = newGalleryUrl.trim();
    if (!trimmed) {
      onToast('error', 'Paste a valid image or MP4/WebM video URL, or upload a file.');
      return;
    }
    const mediaType = detectMediaType(trimmed);
    const item: CmsGalleryItem = {
      id: `g-${Date.now()}`,
      image_url: trimmed,
      caption: newCap.trim() || `${newCat} ${mediaType === 'video' ? 'Video' : 'Makeover'}`,
      category: newCat,
      media_type: mediaType,
    };
    setCms((prev) => ({ ...prev, gallery: [item, ...prev.gallery] }));
    setNewGalleryUrl('');
    setNewCap('');
    onToast('success', `Gallery ${mediaType} added! Click Save & Publish Live.`);
  }

  function updateGalleryItem(idx: number, patch: Partial<CmsGalleryItem>) {
    setCms((prev) => {
      const copy = [...prev.gallery];
      copy[idx] = { ...copy[idx], ...patch };
      return { ...prev, gallery: copy };
    });
  }

  // INSTAGRAM CRUD
  function handleAddInstagramPost() {
    const embed = getInstagramEmbedUrl(newIgUrl);
    if (!embed) {
      onToast(
        'error',
        'Paste an individual Instagram Post or Reel URL like https://www.instagram.com/reel/DNILL_Os9PA/'
      );
      return;
    }
    const item: CmsInstagramPost = {
      id: `ig-${Date.now()}`,
      url: newIgUrl.trim(),
      caption: newIgCap.trim(),
    };
    setCms((prev) => ({ ...prev, instagram_posts: [item, ...prev.instagram_posts] }));
    setNewIgUrl('');
    setNewIgCap('');
    onToast('success', 'Instagram post added! Click Save & Publish Live.');
  }

  function updateInstagramPost(idx: number, patch: Partial<CmsInstagramPost>) {
    setCms((prev) => {
      const copy = [...prev.instagram_posts];
      copy[idx] = { ...copy[idx], ...patch };
      return { ...prev, instagram_posts: copy };
    });
  }

  // REVIEWS CRUD
  function updateReview(idx: number, patch: Partial<CmsReviewItem>) {
    setCms((prev) => {
      const next = [...prev.reviews];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, reviews: next };
    });
  }

  function addReviewSlot() {
    setCms((prev) => ({
      ...prev,
      reviews: [
        {
          id: `gr-${Date.now()}`,
          reviewer_name: '',
          rating: 5,
          date_label: '',
          review_text: '',
          source: 'Google',
          active: true,
        },
        ...prev.reviews,
      ],
    }));
  }

  // FEATURES CRUD
  function handleAddFeature() {
    if (!newFeatTitle.trim()) {
      onToast('error', 'Enter a feature title.');
      return;
    }
    const item: CmsFeatureItem = {
      id: `f-${Date.now()}`,
      icon: newFeatIcon,
      title: newFeatTitle.trim(),
      desc: newFeatDesc.trim(),
    };
    setCms((prev) => ({ ...prev, features: [...prev.features, item] }));
    setNewFeatTitle('');
    setNewFeatDesc('');
    onToast('success', 'Feature card added! Click Save & Publish Live.');
  }

  function updateFeature(idx: number, patch: Partial<CmsFeatureItem>) {
    setCms((prev) => {
      const copy = [...prev.features];
      copy[idx] = { ...copy[idx], ...patch };
      return { ...prev, features: copy };
    });
  }

  // FAQ CRUD
  function handleAddFaq() {
    if (!newFaqQ.trim() || !newFaqA.trim()) {
      onToast('error', 'Enter both question and answer.');
      return;
    }
    setCms((prev) => ({ ...prev, faqs: [...prev.faqs, { q: newFaqQ.trim(), a: newFaqA.trim() }] }));
    setNewFaqQ('');
    setNewFaqA('');
    onToast('success', 'FAQ added! Click Save & Publish Live.');
  }

  const tabs: Array<{ id: CmsTab; label: string; icon: typeof Palette }> = [
    { id: 'brand', label: 'Brand & Icon', icon: Palette },
    { id: 'hero', label: 'Hero & Links', icon: Globe },
    { id: 'gallery', label: `Gallery (${cms.gallery.length})`, icon: ImageIcon },
    { id: 'instagram', label: `Instagram (${cms.instagram_posts.length})`, icon: Instagram },
    {
      id: 'reviews',
      label: `Reviews (${cms.reviews.filter((r) => r.active && r.review_text.trim()).length}/${cms.reviews.length})`,
      icon: Star,
    },
    { id: 'saas', label: `Features (${cms.features.length}) & FAQ (${cms.faqs.length})`, icon: LayoutTemplate },
    { id: 'visibility', label: 'Visibility', icon: Eye },
  ];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Sticky Save Bar */}
      <div className="glass-card-strong sticky top-4 z-20 flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between border-[#F2A7C3]/30">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold text-white">Website CMS Studio</h2>
            {hasUnsaved ? (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                Unsaved changes
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Published
              </span>
            )}
          </div>
          <p className="text-xs text-white/55">Full Create, Read, Update, Reorder &amp; Delete controls across every section</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCms(DEFAULT_SITE_CMS);
              onToast('info', 'Reset draft to Angels defaults. Click Save & Publish Live to apply.');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/75 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/10"
          >
            Preview Site <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={saveCms}
            disabled={saving}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? 'Publishing...' : 'Save & Publish Live'}
          </button>
        </div>
      </div>

      {/* CMS Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active ? 'bg-gradient-to-r from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]' : 'glass-card text-white/75 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
        {/* BRAND & ICON */}
        {tab === 'brand' && (
          <div className="space-y-5">
            {/* Live Navbar Preview */}
            <div className="rounded-2xl border border-white/10 bg-[#0B090C] p-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-white/45">Live Header Preview</p>
              <div className="flex items-center gap-3">
                {cms.logo_url ? (
                  <img src={cms.logo_url} alt="Preview" className="h-10 w-10 rounded-xl border border-[#E8C67D]/35 object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F2A7C3] to-[#E8C67D] text-[#0B090C]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <p className="font-display text-base font-bold text-white">{cms.brand_name || 'Your Salon Name'}</p>
                  <p className="text-[11px] text-[#E8C67D]">{cms.brand_tagline}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F2A7C3]">App Logo</p>
                <div className="flex items-center gap-4">
                  {cms.logo_url ? (
                    <img src={cms.logo_url} alt="App Logo" className="h-16 w-16 rounded-2xl object-cover border border-white/20" />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-[10px] text-white/40">Default</div>
                  )}
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/10">
                      {uploadingKey === 'logo' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadAsset(e.target.files?.[0], 'cms/brand', 'logo', (url) => setCms((p) => ({ ...p, logo_url: url })))}
                      />
                    </label>
                    {cms.logo_url && (
                      <button
                        type="button"
                        onClick={() => setCms((p) => ({ ...p, logo_url: '' }))}
                        className="block text-[11px] text-rose-300 hover:underline"
                      >
                        Remove logo
                      </button>
                    )}
                  </div>
                </div>
                <input
                  className="input-dark text-xs"
                  placeholder="Or paste Logo image URL"
                  value={cms.logo_url}
                  onChange={(e) => setCms((p) => ({ ...p, logo_url: e.target.value }))}
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#E8C67D]">Browser Tab Favicon</p>
                <div className="flex items-center gap-4">
                  {cms.favicon_url ? (
                    <img src={cms.favicon_url} alt="Favicon" className="h-14 w-14 rounded-xl object-contain bg-white/10 p-1 border border-white/20" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/5 text-[10px] text-white/40">Default</div>
                  )}
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E8C67D]/35 bg-[#E8C67D]/10 px-3 py-2 text-xs font-bold text-[#E8C67D] hover:bg-[#E8C67D]/20">
                      {uploadingKey === 'favicon' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Upload Favicon
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/x-icon,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => uploadAsset(e.target.files?.[0], 'cms/brand', 'favicon', (url) => setCms((p) => ({ ...p, favicon_url: url })))}
                      />
                    </label>
                    {cms.favicon_url && (
                      <button
                        type="button"
                        onClick={() => setCms((p) => ({ ...p, favicon_url: '' }))}
                        className="block text-[11px] text-rose-300 hover:underline"
                      >
                        Reset favicon
                      </button>
                    )}
                  </div>
                </div>
                <input
                  className="input-dark text-xs"
                  placeholder="Or paste Favicon URL (.png/.svg/.ico)"
                  value={cms.favicon_url}
                  onChange={(e) => setCms((p) => ({ ...p, favicon_url: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Brand Name</label>
                <input className="input-dark" value={cms.brand_name} onChange={(e) => setCms((p) => ({ ...p, brand_name: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/70">Tagline</label>
                <input className="input-dark" value={cms.brand_tagline} onChange={(e) => setCms((p) => ({ ...p, brand_tagline: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-white/70">Browser Tab Title (SEO)</label>
                <input className="input-dark" value={cms.page_title} onChange={(e) => setCms((p) => ({ ...p, page_title: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-white/70">Footer Copyright / Note</label>
                <input className="input-dark" value={cms.footer_note} onChange={(e) => setCms((p) => ({ ...p, footer_note: e.target.value }))} />
              </div>
            </div>
          </div>
        )}

        {/* HERO & LINKS */}
        {tab === 'hero' && (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Hero Top Badge</label>
              <input className="input-dark" value={cms.hero_badge} onChange={(e) => setCms((p) => ({ ...p, hero_badge: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Headline Line 1</label>
              <input className="input-dark" value={cms.hero_headline} onChange={(e) => setCms((p) => ({ ...p, hero_headline: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Headline Gradient Highlight</label>
              <input className="input-dark" value={cms.hero_highlight} onChange={(e) => setCms((p) => ({ ...p, hero_highlight: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Hero Subheading</label>
              <textarea className="input-dark min-h-[76px]" value={cms.hero_subheading} onChange={(e) => setCms((p) => ({ ...p, hero_subheading: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Store Address</label>
              <input className="input-dark" value={cms.store_address} onChange={(e) => setCms((p) => ({ ...p, store_address: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">WhatsApp Number (10 digits)</label>
              <input className="input-dark" value={cms.store_phone} onChange={(e) => setCms((p) => ({ ...p, store_phone: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Display Phone</label>
              <input className="input-dark" value={cms.store_display_phone} onChange={(e) => setCms((p) => ({ ...p, store_display_phone: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Store Timings</label>
              <input className="input-dark" value={cms.store_hours} onChange={(e) => setCms((p) => ({ ...p, store_hours: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Google Maps Link</label>
              <input className="input-dark text-xs" value={cms.maps_url} onChange={(e) => setCms((p) => ({ ...p, maps_url: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Google Reviews Direct Link</label>
              <input className="input-dark text-xs" value={cms.google_reviews_url} onChange={(e) => setCms((p) => ({ ...p, google_reviews_url: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-white/70">Justdial Listing URL</label>
              <input className="input-dark text-xs" value={cms.justdial_url} onChange={(e) => setCms((p) => ({ ...p, justdial_url: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Justdial Rating</label>
              <input className="input-dark" value={cms.justdial_rating} onChange={(e) => setCms((p) => ({ ...p, justdial_rating: e.target.value }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/70">Justdial Ratings Count</label>
              <input type="number" className="input-dark" value={cms.justdial_reviews_count} onChange={(e) => setCms((p) => ({ ...p, justdial_reviews_count: Number(e.target.value) || 0 }))} />
            </div>
          </div>
        )}

        {/* GALLERY FULL CRUD */}
        {tab === 'gallery' && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Gallery Section Title</label>
                <input className="input-dark" value={cms.gallery_title} onChange={(e) => setCms((p) => ({ ...p, gallery_title: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Gallery Subtitle</label>
                <input className="input-dark" value={cms.gallery_subtitle} onChange={(e) => setCms((p) => ({ ...p, gallery_subtitle: e.target.value }))} />
              </div>
            </div>

            {/* Manage Gallery Categories */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-3">
              <p className="text-xs font-bold text-[#E8C67D]">Gallery Categories ({galleryCategories.length})</p>
              <div className="flex flex-wrap gap-2">
                {galleryCategories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F2A7C3]/35 bg-[#F2A7C3]/10 px-3 py-1 text-xs font-bold text-white"
                  >
                    {cat}
                    {galleryCategories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="rounded-full text-white/55 hover:text-rose-300 transition"
                        title={`Delete ${cat} category`}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-12">
                <input
                  className="input-dark text-xs sm:col-span-9"
                  placeholder="Add new category (e.g. Mehendi, Pre-Bridal, Hair Color, Saree Draping)"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCategory();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs sm:col-span-3"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Category
                </button>
              </div>
            </div>

            {/* Create New Photo */}
            <div className="rounded-2xl border border-dashed border-[#F2A7C3]/35 bg-[#F2A7C3]/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#F2A7C3]">Add New Work Photo or Short Video (≤ 20 MB)</p>
                {cms.gallery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCms((p) => ({ ...p, gallery: [] }))}
                    className="text-[11px] font-semibold text-rose-300 hover:underline"
                  >
                    Clear All Media
                  </button>
                )}
              </div>
              <p className="text-[11px] text-white/55">
                Tip: Upload short clips (MP4/WebM/MOV under 20 MB) directly here, or use the <strong>Instagram</strong> tab for long Reels to save storage &amp; load faster on mobile.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-12">
                <input className="input-dark text-xs sm:col-span-5" placeholder="Caption (e.g. Bridal HD Glam - Uran)" value={newCap} onChange={(e) => setNewCap(e.target.value)} />
                <select className="input-dark text-xs sm:col-span-3" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
                  {galleryCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <label className="btn-primary inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:col-span-4">
                  {uploadingKey === 'new-gallery' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Upload Photo / Video
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleAddGalleryPhoto(e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-12">
                <input className="input-dark text-xs sm:col-span-9" placeholder="Or paste direct Image / MP4 / WebM URL (https://...)" value={newGalleryUrl} onChange={(e) => setNewGalleryUrl(e.target.value)} />
                <button type="button" onClick={handleAddGalleryByUrl} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 sm:col-span-3">
                  + Add by URL
                </button>
              </div>
            </div>

            {cms.gallery.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/45">Gallery is empty. Upload photos or paste URLs above.</p>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {cms.gallery.map((g, idx) => {
                  const isVideo = g.media_type === 'video' || detectMediaType(g.image_url) === 'video';
                  return (
                  <div key={g.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/35 flex flex-col">
                    <div className="relative h-36 bg-black/50">
                      {isVideo ? (
                        <video src={g.image_url} controls muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      ) : (
                        <img src={g.image_url} alt={g.caption} className="h-full w-full object-cover" />
                      )}
                      {isVideo && (
                        <span className="absolute left-2 top-2 rounded bg-[#0B090C]/85 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F2A7C3]">
                          Video
                        </span>
                      )}
                      <label className="absolute bottom-2 right-2 cursor-pointer rounded-lg bg-[#0B090C]/85 px-2.5 py-1 text-[10px] font-bold text-[#E8C67D] border border-white/15 hover:bg-black">
                        {uploadingKey === g.id ? 'Uploading...' : 'Replace'}
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/webm,video/quicktime"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            void uploadAsset(f, 'cms/gallery', g.id, (url) =>
                              updateGalleryItem(idx, { image_url: url, media_type: detectMediaType(f) })
                            );
                          }}
                        />
                      </label>
                    </div>
                    <div className="p-3 space-y-2">
                      <input
                        className="input-dark py-1.5 text-xs"
                        placeholder="Caption"
                        value={g.caption}
                        onChange={(e) => updateGalleryItem(idx, { caption: e.target.value })}
                      />
                      <input
                        className="input-dark py-1 text-[10px] font-mono text-white/70"
                        placeholder="Media URL"
                        value={g.image_url}
                        onChange={(e) =>
                          updateGalleryItem(idx, { image_url: e.target.value, media_type: detectMediaType(e.target.value) })
                        }
                      />
                      <div className="flex items-center justify-between gap-2">
                        <select
                          className="input-dark py-1 text-[11px] w-28"
                          value={g.category}
                          onChange={(e) => updateGalleryItem(idx, { category: e.target.value })}
                        >
                          {galleryCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => setCms((p) => ({ ...p, gallery: moveItem(p.gallery, idx, -1) }))}
                            className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                            title="Move left/up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === cms.gallery.length - 1}
                            onClick={() => setCms((p) => ({ ...p, gallery: moveItem(p.gallery, idx, 1) }))}
                            className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                            title="Move right/down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCms((p) => ({ ...p, gallery: p.gallery.filter((x) => x.id !== g.id) }))}
                            className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                            title="Delete media"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* INSTAGRAM FULL CRUD */}
        {tab === 'instagram' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Handle (without @)</label>
                <input className="input-dark" value={cms.instagram_handle} onChange={(e) => setCms((p) => ({ ...p, instagram_handle: e.target.value.replace(/^@/, '') }))} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Instagram Profile URL</label>
                <input className="input-dark" value={cms.instagram_url} onChange={(e) => setCms((p) => ({ ...p, instagram_url: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Short Bio Line</label>
                <input className="input-dark" value={cms.instagram_bio} onChange={(e) => setCms((p) => ({ ...p, instagram_bio: e.target.value }))} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#F2A7C3]/25 bg-black/35 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#F2A7C3]">Embed Individual Instagram Posts / Reels</p>
                {cms.instagram_posts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCms((p) => ({ ...p, instagram_posts: [] }))}
                    className="text-[11px] font-semibold text-rose-300 hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>
              <p className="text-[11px] text-white/55">
                Paste any Reel or Post URL (e.g. <span className="font-mono text-white/80">https://www.instagram.com/reel/DNILL_Os9PA/</span>).
              </p>
              <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-white/70">Instagram Post / Reel URL *</label>
                  <input
                    className="input-dark text-xs"
                    placeholder="https://www.instagram.com/reel/DNILL_Os9PA/"
                    value={newIgUrl}
                    onChange={(e) => setNewIgUrl(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-white/70">Caption (optional)</label>
                  <input
                    className="input-dark text-xs"
                    placeholder="e.g. Bridal HD Glam Look"
                    value={newIgCap}
                    onChange={(e) => setNewIgCap(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddInstagramPost}
                    className="btn-primary inline-flex w-full items-center justify-center gap-1 rounded-xl px-4 py-2.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>

            {cms.instagram_posts.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/45">No post/reel embeds added yet.</p>
            ) : (
              <div className="space-y-3">
                {cms.instagram_posts.map((post, idx) => {
                  const embedUrl = getInstagramEmbedUrl(post.url);
                  const isPreviewOpen = previewIgId === post.id;
                  return (
                    <div key={post.id} className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
                      <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                        <div className="sm:col-span-6">
                          <label className="mb-1 block text-[10px] font-semibold text-white/50">Post / Reel URL</label>
                          <input
                            className="input-dark py-2 font-mono text-xs text-[#F2A7C3]"
                            value={post.url}
                            onChange={(e) => updateInstagramPost(idx, { url: e.target.value })}
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-[10px] font-semibold text-white/50">Caption</label>
                          <input
                            className="input-dark py-2 text-xs"
                            placeholder="Caption"
                            value={post.caption}
                            onChange={(e) => updateInstagramPost(idx, { caption: e.target.value })}
                          />
                        </div>
                        <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                          <button
                            type="button"
                            onClick={() => setPreviewIgId(isPreviewOpen ? null : post.id)}
                            className="rounded-lg bg-white/8 px-2.5 py-2 text-[11px] font-bold text-white/80 hover:bg-white/15"
                          >
                            {isPreviewOpen ? 'Hide' : 'Preview'}
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => setCms((p) => ({ ...p, instagram_posts: moveItem(p.instagram_posts, idx, -1) }))}
                            className="rounded-lg bg-white/8 p-2 text-white/70 hover:bg-white/15 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === cms.instagram_posts.length - 1}
                            onClick={() => setCms((p) => ({ ...p, instagram_posts: moveItem(p.instagram_posts, idx, 1) }))}
                            className="rounded-lg bg-white/8 p-2 text-white/70 hover:bg-white/15 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCms((p) => ({ ...p, instagram_posts: p.instagram_posts.filter((x) => x.id !== post.id) }))}
                            className="rounded-lg bg-rose-500/15 p-2 text-rose-300 hover:bg-rose-500/25"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {isPreviewOpen && embedUrl && (
                        <iframe
                          src={embedUrl}
                          title={post.caption || 'Instagram Preview'}
                          className="h-[420px] w-full max-w-md rounded-2xl bg-white"
                        />
                      )}
                      {!embedUrl && (
                        <p className="text-[11px] text-amber-300">Invalid Instagram Post/Reel URL — fix it above.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* REVIEWS FULL CRUD */}
        {tab === 'reviews' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8C67D]/30 bg-[#E8C67D]/10 p-4 text-xs">
              <div>
                <p className="font-bold text-[#E8C67D]">Manage Google &amp; Justdial Customer Reviews</p>
                <p className="text-white/75 mt-0.5">
                  Add, edit, reorder, show/hide, or delete any review. Empty/inactive slots stay hidden on the live website.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={cms.google_reviews_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0B090C]"
                >
                  Open Google Reviews <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button type="button" onClick={addReviewSlot} className="btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Add Review
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Section Title</label>
                <input className="input-dark text-xs" value={cms.reviews_title} onChange={(e) => setCms((p) => ({ ...p, reviews_title: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Google Reviews Count</label>
                <input type="number" className="input-dark text-xs" value={cms.google_reviews_count} onChange={(e) => setCms((p) => ({ ...p, google_reviews_count: Number(e.target.value) || 0 }))} />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-semibold text-white/65">Section Subtitle</label>
                <input className="input-dark text-xs" value={cms.reviews_subtitle} onChange={(e) => setCms((p) => ({ ...p, reviews_subtitle: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-3">
              {cms.reviews.length === 0 ? (
                <p className="py-6 text-center text-xs text-white/45">No review slots. Click "+ Add Review" above.</p>
              ) : (
                cms.reviews.map((rev, idx) => (
                  <div key={rev.id} className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F2A7C3]">Review #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-white mr-1">
                          <input
                            type="checkbox"
                            checked={rev.active}
                            onChange={(e) => updateReview(idx, { active: e.target.checked })}
                            className="accent-emerald-400 h-4 w-4"
                          />
                          Show Live
                        </label>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setCms((p) => ({ ...p, reviews: moveItem(p.reviews, idx, -1) }))}
                          className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cms.reviews.length - 1}
                          onClick={() => setCms((p) => ({ ...p, reviews: moveItem(p.reviews, idx, 1) }))}
                          className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCms((p) => ({ ...p, reviews: p.reviews.filter((x) => x.id !== rev.id) }))}
                          className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-4">
                      <input className="input-dark text-xs sm:col-span-2" placeholder="Customer name (exact from Google)" value={rev.reviewer_name} onChange={(e) => updateReview(idx, { reviewer_name: e.target.value })} />
                      <select className="input-dark text-xs" value={rev.rating} onChange={(e) => updateReview(idx, { rating: Number(e.target.value) })}>
                        {[5, 4.5, 4, 3.5, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                      </select>
                      <select className="input-dark text-xs" value={rev.source} onChange={(e) => updateReview(idx, { source: e.target.value as 'Google' | 'Justdial' })}>
                        <option value="Google">Google</option>
                        <option value="Justdial">Justdial</option>
                      </select>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-4">
                      <input className="input-dark text-xs" placeholder="Date label (e.g. 2 months ago)" value={rev.date_label} onChange={(e) => updateReview(idx, { date_label: e.target.value })} />
                      <textarea
                        className="input-dark min-h-[64px] text-xs sm:col-span-3"
                        placeholder="Paste exact customer review text here..."
                        value={rev.review_text}
                        onChange={(e) => updateReview(idx, { review_text: e.target.value })}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SAAS FEATURES + FAQ FULL CRUD */}
        {tab === 'saas' && (
          <div className="space-y-6">
            <div className="grid gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">SaaS Section Badge</label>
                <input className="input-dark" value={cms.saas_badge} onChange={(e) => setCms((p) => ({ ...p, saas_badge: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">SaaS Section Heading</label>
                <input className="input-dark" value={cms.saas_heading} onChange={(e) => setCms((p) => ({ ...p, saas_heading: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-white/65">SaaS Subheading</label>
                <textarea className="input-dark min-h-[68px]" value={cms.saas_subheading} onChange={(e) => setCms((p) => ({ ...p, saas_subheading: e.target.value }))} />
              </div>
            </div>

            {/* Feature Cards CRUD */}
            <div className="space-y-3 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F2A7C3]">
                  SaaS Feature Cards ({cms.features.length})
                </p>
              </div>
              <div className="grid gap-2.5 rounded-2xl border border-dashed border-[#F2A7C3]/35 bg-[#F2A7C3]/5 p-4 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[10px] font-semibold text-white/65">Icon</label>
                  <select className="input-dark text-xs" value={newFeatIcon} onChange={(e) => setNewFeatIcon(e.target.value as CmsFeatureIcon)}>
                    {FEATURE_ICONS.map((ic) => <option key={ic.value} value={ic.value}>{ic.label}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[10px] font-semibold text-white/65">Title *</label>
                  <input className="input-dark text-xs" placeholder="e.g. GST Billing" value={newFeatTitle} onChange={(e) => setNewFeatTitle(e.target.value)} />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[10px] font-semibold text-white/65">Description</label>
                  <input className="input-dark text-xs" placeholder="Short description..." value={newFeatDesc} onChange={(e) => setNewFeatDesc(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <button type="button" onClick={handleAddFeature} className="btn-primary inline-flex w-full items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {cms.features.map((feat, idx) => (
                  <div key={feat.id} className="rounded-2xl border border-white/10 bg-black/35 p-3.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <select
                        className="input-dark py-1.5 text-[11px] w-36"
                        value={feat.icon}
                        onChange={(e) => updateFeature(idx, { icon: e.target.value as CmsFeatureIcon })}
                      >
                        {FEATURE_ICONS.map((ic) => <option key={ic.value} value={ic.value}>{ic.label}</option>)}
                      </select>
                      <input
                        className="input-dark py-1.5 text-xs flex-1 font-semibold"
                        value={feat.title}
                        onChange={(e) => updateFeature(idx, { title: e.target.value })}
                      />
                    </div>
                    <textarea
                      className="input-dark min-h-[54px] text-xs"
                      value={feat.desc}
                      onChange={(e) => updateFeature(idx, { desc: e.target.value })}
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setCms((p) => ({ ...p, features: moveItem(p.features, idx, -1) }))}
                        className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === cms.features.length - 1}
                        onClick={() => setCms((p) => ({ ...p, features: moveItem(p.features, idx, 1) }))}
                        className="rounded-lg bg-white/8 p-1.5 text-white/70 hover:bg-white/15 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCms((p) => ({ ...p, features: p.features.filter((x) => x.id !== feat.id) }))}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* FAQ CRUD */}
            <div className="space-y-3 border-t border-white/10 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E8C67D]">FAQ Items ({cms.faqs.length})</p>
              <div className="rounded-2xl border border-dashed border-[#E8C67D]/35 bg-[#E8C67D]/5 p-4 space-y-2.5">
                <input className="input-dark text-xs" placeholder="New FAQ Question *" value={newFaqQ} onChange={(e) => setNewFaqQ(e.target.value)} />
                <textarea className="input-dark min-h-[54px] text-xs" placeholder="New FAQ Answer *" value={newFaqA} onChange={(e) => setNewFaqA(e.target.value)} />
                <button type="button" onClick={handleAddFaq} className="btn-primary inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Add FAQ
                </button>
              </div>
              {cms.faqs.map((f, idx) => (
                <div key={idx} className="rounded-2xl bg-black/35 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      className="input-dark text-xs flex-1 font-semibold"
                      value={f.q}
                      onChange={(e) => {
                        const copy = [...cms.faqs];
                        copy[idx] = { ...copy[idx], q: e.target.value };
                        setCms((p) => ({ ...p, faqs: copy }));
                      }}
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => setCms((p) => ({ ...p, faqs: moveItem(p.faqs, idx, -1) }))}
                      className="rounded-lg bg-white/8 p-2 text-white/70 hover:bg-white/15 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cms.faqs.length - 1}
                      onClick={() => setCms((p) => ({ ...p, faqs: moveItem(p.faqs, idx, 1) }))}
                      className="rounded-lg bg-white/8 p-2 text-white/70 hover:bg-white/15 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCms((p) => ({ ...p, faqs: p.faqs.filter((_, i) => i !== idx) }))}
                      className="rounded-lg bg-rose-500/15 p-2 text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    className="input-dark min-h-[54px] text-xs"
                    value={f.a}
                    onChange={(e) => {
                      const copy = [...cms.faqs];
                      copy[idx] = { ...copy[idx], a: e.target.value };
                      setCms((p) => ({ ...p, faqs: copy }));
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VISIBILITY */}
        {tab === 'visibility' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ['gallery', 'Client Work Photo Gallery'],
                ['instagram', 'Instagram @priyathakur__makeover Showcase'],
                ['reviews', 'Customer Google & Justdial Reviews'],
                ['saas_features', 'Multi-Salon SaaS Features Section'],
                ['saas_pricing', 'SaaS Pricing Cards (₹499 / ₹999)'],
                ['faq', 'FAQ Accordion Section'],
              ] as Array<[keyof SiteCms['sections'], string]>
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3.5 text-sm font-semibold text-white"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={cms.sections[key]}
                  onChange={(e) =>
                    setCms((p) => ({ ...p, sections: { ...p.sections, [key]: e.target.checked } }))
                  }
                  className="h-4 w-4 accent-[#F2A7C3]"
                />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
