import { useState } from 'react';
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
} from 'lucide-react';
import { CmsGalleryItem, CmsReviewItem, SiteCms } from '../../types/cms';
import { DEFAULT_SITE_CMS, getInstagramEmbedUrl } from '../../lib/defaultCms';
import { supabase, uploadMediaFile } from '../../lib/supabase';
import { applySiteMeta } from '../../lib/applySiteMeta';

interface SiteCmsEditorProps {
  initialCms: SiteCms;
  onCmsSaved: (cms: SiteCms) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type CmsTab = 'brand' | 'hero' | 'gallery' | 'instagram' | 'reviews' | 'saas' | 'visibility';

const GALLERY_CATS = ['Bridal', 'Makeup', 'Hair', 'Facial', 'Nails', 'Spa'];

export function SiteCmsEditor({ initialCms, onCmsSaved, onToast }: SiteCmsEditorProps) {
  const [cms, setCms] = useState<SiteCms>(initialCms);
  const [tab, setTab] = useState<CmsTab>('brand');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Add gallery item fields
  const [newCap, setNewCap] = useState('');
  const [newCat, setNewCat] = useState('Bridal');

  // Add Instagram URL fields
  const [newIgUrl, setNewIgUrl] = useState('');
  const [newIgCap, setNewIgCap] = useState('');

  async function saveCms() {
    setSaving(true);
    try {
      const { error } = await supabase.rpc('update_site_cms', { p_cms: cms });
      if (error) throw error;
      applySiteMeta(cms);
      onCmsSaved(cms);
      onToast('success', 'Website CMS published live! Changes are now visible to all visitors.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to save CMS. Ensure latest SQL script was run.');
    } finally {
      setSaving(false);
    }
  }

  async function uploadAsset(file: File | undefined, folder: string, key: string, onUrl: (url: string) => void) {
    if (!file) return;
    setUploadingKey(key);
    try {
      const url = await uploadMediaFile(file, folder);
      onUrl(url);
      onToast('success', 'Image uploaded! Click Save & Publish to make it live.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleAddGalleryPhoto(file: File | undefined) {
    if (!file) return;
    await uploadAsset(file, 'cms/gallery', 'new-gallery', (url) => {
      const item: CmsGalleryItem = {
        id: `g-${Date.now()}`,
        image_url: url,
        caption: newCap.trim() || `${newCat} Makeover`,
        category: newCat,
      };
      setCms((prev) => ({ ...prev, gallery: [item, ...prev.gallery] }));
      setNewCap('');
    });
  }

  function handleAddInstagramPost() {
    const embed = getInstagramEmbedUrl(newIgUrl);
    if (!embed) {
      onToast(
        'error',
        'Paste an individual Instagram Post or Reel URL like https://www.instagram.com/reel/CODE/ or /p/CODE/'
      );
      return;
    }
    setCms((prev) => ({
      ...prev,
      instagram_posts: [
        ...prev.instagram_posts,
        { id: `ig-${Date.now()}`, url: newIgUrl.trim(), caption: newIgCap.trim() },
      ],
    }));
    setNewIgUrl('');
    setNewIgCap('');
    onToast('success', 'Instagram post added! Click Save & Publish.');
  }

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
        ...prev.reviews,
        {
          id: `gr-${Date.now()}`,
          reviewer_name: '',
          rating: 5,
          date_label: '',
          review_text: '',
          source: 'Google',
          active: true,
        },
      ],
    }));
  }

  const tabs: Array<{ id: CmsTab; label: string; icon: typeof Palette }> = [
    { id: 'brand', label: 'Brand & Icon', icon: Palette },
    { id: 'hero', label: 'Hero & Links', icon: Globe },
    { id: 'gallery', label: `Gallery (${cms.gallery.length})`, icon: ImageIcon },
    { id: 'instagram', label: `Instagram (${cms.instagram_posts.length})`, icon: Instagram },
    { id: 'reviews', label: `Reviews (${cms.reviews.filter((r) => r.active && r.review_text.trim()).length}/6+)`, icon: Star },
    { id: 'saas', label: 'SaaS & FAQ', icon: LayoutTemplate },
    { id: 'visibility', label: 'Visibility', icon: Eye },
  ];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Sticky Save Bar */}
      <div className="glass-card-strong sticky top-4 z-20 flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between border-[#F2A7C3]/30">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Website CMS Studio</h2>
          <p className="text-xs text-white/55">Edit logo, favicon, gallery, Instagram embeds, Google reviews &amp; all sections live</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setCms(DEFAULT_SITE_CMS);
              onToast('info', 'Reset draft to Angels defaults. Click Save & Publish to apply.');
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
        {tab === 'brand' && (
          <div className="space-y-5">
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

        {tab === 'gallery' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="input-dark" placeholder="Gallery Title" value={cms.gallery_title} onChange={(e) => setCms((p) => ({ ...p, gallery_title: e.target.value }))} />
              <input className="input-dark" placeholder="Gallery Subtitle" value={cms.gallery_subtitle} onChange={(e) => setCms((p) => ({ ...p, gallery_subtitle: e.target.value }))} />
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-[#F2A7C3]/35 bg-[#F2A7C3]/5 p-4">
              <input className="input-dark flex-1 text-xs min-w-[180px]" placeholder="Photo caption (e.g. Bridal HD Glam - Uran)" value={newCap} onChange={(e) => setNewCap(e.target.value)} />
              <select className="input-dark text-xs w-36" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
                {GALLERY_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <label className="btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs shrink-0">
                {uploadingKey === 'new-gallery' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload Work Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleAddGalleryPhoto(e.target.files?.[0])} />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cms.gallery.map((g, idx) => (
                <div key={g.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/35">
                  <img src={g.image_url} alt={g.caption} className="h-36 w-full object-cover" />
                  <div className="p-3 space-y-2">
                    <input
                      className="input-dark py-1.5 text-xs"
                      value={g.caption}
                      onChange={(e) => {
                        const copy = [...cms.gallery];
                        copy[idx] = { ...copy[idx], caption: e.target.value };
                        setCms((p) => ({ ...p, gallery: copy }));
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <select
                        className="input-dark py-1 text-[11px] w-28"
                        value={g.category}
                        onChange={(e) => {
                          const copy = [...cms.gallery];
                          copy[idx] = { ...copy[idx], category: e.target.value };
                          setCms((p) => ({ ...p, gallery: copy }));
                        }}
                      >
                        {GALLERY_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => setCms((p) => ({ ...p, gallery: p.gallery.filter((x) => x.id !== g.id) }))}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'instagram' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="input-dark" placeholder="Handle (no @)" value={cms.instagram_handle} onChange={(e) => setCms((p) => ({ ...p, instagram_handle: e.target.value.replace(/^@/, '') }))} />
              <input className="input-dark" placeholder="Instagram Profile URL" value={cms.instagram_url} onChange={(e) => setCms((p) => ({ ...p, instagram_url: e.target.value }))} />
              <div className="sm:col-span-2">
                <input className="input-dark" placeholder="Short Bio line" value={cms.instagram_bio} onChange={(e) => setCms((p) => ({ ...p, instagram_bio: e.target.value }))} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#F2A7C3]/25 bg-black/35 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#F2A7C3]">Embed Individual Instagram Posts / Reels</p>
              <p className="text-[11px] text-white/55">
                Instagram blocks full profile iframes, so paste any individual Reel or Post URL (e.g.{' '}
                <span className="font-mono text-white/80">https://www.instagram.com/reel/CODE/</span>) and we’ll embed it cleanly!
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
                    <Plus className="h-3.5 w-3.5" /> Add Embed
                  </button>
                </div>
              </div>
            </div>

            {cms.instagram_posts.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/45">No post/reel embeds added yet. Your @priyathakur__makeover profile card and gallery photos still showcase beautifully!</p>
            ) : (
              <div className="space-y-2.5">
                {cms.instagram_posts.map((post) => (
                  <div key={post.id} className="flex items-center justify-between gap-3 rounded-2xl bg-black/35 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[#F2A7C3]">{post.url}</p>
                      {post.caption && <p className="text-white/60">{post.caption}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCms((p) => ({ ...p, instagram_posts: p.instagram_posts.filter((x) => x.id !== post.id) }))}
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8C67D]/30 bg-[#E8C67D]/10 p-4 text-xs">
              <div>
                <p className="font-bold text-[#E8C67D]">Paste Your 6 Original Google Reviews</p>
                <p className="text-white/75 mt-0.5">
                  Copy each real customer name &amp; review verbatim from Google Maps, toggle Active ON, and click Save &amp; Publish. Empty/inactive slots are automatically hidden.
                </p>
              </div>
              <a
                href={cms.google_reviews_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0B090C]"
              >
                Open Google Reviews <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input className="input-dark text-xs sm:col-span-2" placeholder="Reviews Section Title" value={cms.reviews_title} onChange={(e) => setCms((p) => ({ ...p, reviews_title: e.target.value }))} />
              <input type="number" className="input-dark text-xs" placeholder="Google Reviews Count (6)" value={cms.google_reviews_count} onChange={(e) => setCms((p) => ({ ...p, google_reviews_count: Number(e.target.value) || 0 }))} />
            </div>

            <div className="space-y-3">
              {cms.reviews.map((rev, idx) => (
                <div key={rev.id} className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F2A7C3]">Review Slot #{idx + 1}</span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-white">
                        <input
                          type="checkbox"
                          checked={rev.active}
                          onChange={(e) => updateReview(idx, { active: e.target.checked })}
                          className="accent-emerald-400 h-4 w-4"
                        />
                        Show on Website
                      </label>
                      {cms.reviews.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setCms((p) => ({ ...p, reviews: p.reviews.filter((x) => x.id !== rev.id) }))}
                          className="rounded-lg bg-rose-500/15 p-1 text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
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
                  <textarea
                    className="input-dark min-h-[64px] text-xs"
                    placeholder="Paste exact customer review text here..."
                    value={rev.review_text}
                    onChange={(e) => updateReview(idx, { review_text: e.target.value })}
                  />
                </div>
              ))}
            </div>

            <button type="button" onClick={addReviewSlot} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/10">
              <Plus className="h-3.5 w-3.5" /> Add Another Review Slot
            </button>
          </div>
        )}

        {tab === 'saas' && (
          <div className="space-y-4">
            <div className="grid gap-3">
              <input className="input-dark" placeholder="SaaS Badge" value={cms.saas_badge} onChange={(e) => setCms((p) => ({ ...p, saas_badge: e.target.value }))} />
              <input className="input-dark" placeholder="SaaS Section Heading" value={cms.saas_heading} onChange={(e) => setCms((p) => ({ ...p, saas_heading: e.target.value }))} />
              <textarea className="input-dark min-h-[68px]" placeholder="SaaS Subheading" value={cms.saas_subheading} onChange={(e) => setCms((p) => ({ ...p, saas_subheading: e.target.value }))} />
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#E8C67D]">FAQ Items</p>
                <button
                  type="button"
                  onClick={() => setCms((p) => ({ ...p, faqs: [...p.faqs, { q: '', a: '' }] }))}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  <Plus className="h-3 w-3" /> Add FAQ
                </button>
              </div>
              {cms.faqs.map((f, idx) => (
                <div key={idx} className="rounded-2xl bg-black/35 p-3 space-y-2">
                  <div className="flex gap-2">
                    <input
                      className="input-dark text-xs flex-1"
                      placeholder="Question"
                      value={f.q}
                      onChange={(e) => {
                        const copy = [...cms.faqs];
                        copy[idx] = { ...copy[idx], q: e.target.value };
                        setCms((p) => ({ ...p, faqs: copy }));
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setCms((p) => ({ ...p, faqs: p.faqs.filter((_, i) => i !== idx) }))}
                      className="rounded-lg bg-rose-500/15 px-2.5 text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    className="input-dark min-h-[54px] text-xs"
                    placeholder="Answer"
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
