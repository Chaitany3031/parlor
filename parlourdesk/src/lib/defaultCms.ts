import { SiteCms } from '../types/cms';

export const DEFAULT_SITE_CMS: SiteCms = {
  brand_name: 'Angels Beauty Parlour & Spa',
  brand_tagline: 'Uran, Navi Mumbai · Powered by ParlourDesk',
  page_title: 'Angels Beauty Parlour & Spa — Uran, Navi Mumbai | ParlourDesk',
  logo_url: '',
  favicon_url: '',
  hero_badge: 'Premier Beauty Parlour & Bridal Studio · Uran, Navi Mumbai',
  hero_headline: 'Radiant Beauty & Luxury Spa,',
  hero_highlight: 'Crafted Just for You',
  hero_subheading:
    'Signature bridal makeovers, Hydra 24K Gold facials, keratin hair rituals, gel nails & relaxing body spa at Angels Beauty Parlour & Spa — now with online booking & smart salon management for salons across Navi Mumbai.',
  store_address: 'Shop No. 2, Nilkantha Society, Kamtha Road, Uran, Navi Mumbai, Maharashtra 400702',
  store_phone: '9029378234',
  store_display_phone: '+91 90293 78234',
  store_hours: '09:30 AM – 09:30 PM (All Days)',
  maps_url: 'https://maps.app.goo.gl/jz5SQRPghkkeqPkq7',
  google_reviews_url:
    'https://www.google.com/maps/place/Angels+beauty+parlour+and+spa/@18.8768009,72.936416,225m/data=!3m1!1e3!4m8!3m7!1s0x3be7dbfce0d1800f:0xcd2a6b0a3efbd764!8m2!3d18.8774299!4d72.9360071!9m1!1b1!16s%2Fg%2F11ghxt2nmj',
  google_reviews_count: 6,
  justdial_url:
    'https://www.justdial.com/Navi-Mumbai/Angels-Beauty-Parlour-And-Spa-Uran/022PXX22-XX22-180831124838-Z1M8_BZDET',
  justdial_rating: '3.9',
  justdial_reviews_count: 11,
  instagram_handle: 'priyathakur__makeover',
  instagram_url: 'https://www.instagram.com/priyathakur__makeover/',
  instagram_bio: 'Bridal Makeovers · HD & Airbrush Makeup · Hair Artistry · Uran, Navi Mumbai',
  gallery_title: 'Real Client Work & Makeovers',
  gallery_subtitle: 'Replace or upload your actual bridal, hair, facial & nail transformation photos anytime from Admin CMS.',
  gallery_categories: ['Bridal', 'Makeup', 'Hair', 'Facial', 'Nails', 'Spa'],
  gallery: [
    {
      id: 'g-1',
      image_url: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80',
      caption: 'HD Bridal Glam & Saree Draping',
      category: 'Bridal',
    },
    {
      id: 'g-2',
      image_url: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=900&q=80',
      caption: 'Signature Designer Haircut & Blowout',
      category: 'Hair',
    },
    {
      id: 'g-3',
      image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80',
      caption: 'Hydra-Luxe 24K Gold Glow Facial',
      category: 'Facial',
    },
    {
      id: 'g-4',
      image_url: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=900&q=80',
      caption: 'Gel Luxury Spa Manicure',
      category: 'Nails',
    },
    {
      id: 'g-5',
      image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80',
      caption: 'Keratin Deep Infusion & Hair Spa',
      category: 'Hair',
    },
    {
      id: 'g-6',
      image_url: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80',
      caption: 'Swedish Aromatherapy Body Spa',
      category: 'Spa',
    },
  ],
  instagram_posts: [],
  reviews_title: 'Loved by Our Store Guests',
  reviews_subtitle: 'Genuine ratings & reviews from guests who visited Angels Beauty Parlour & Spa in Uran.',
  // 6 empty real-review slots ready for Super Admin to paste the exact verbatim Google Maps reviews!
  // Inactive or blank slots are automatically hidden on the live website (zero fake reviews!).
  reviews: Array.from({ length: 6 }).map((_, i) => ({
    id: `gr-${i + 1}`,
    reviewer_name: '',
    rating: 5,
    date_label: '',
    review_text: '',
    source: 'Google' as const,
    active: false,
  })),
  saas_badge: 'For Salon & Parlour Owners in Navi Mumbai',
  saas_heading: 'Run Your Own Beauty Parlour on Autopilot',
  saas_subheading:
    'The exact management software powering Angels Beauty Parlour & Spa — now available to every salon in Uran, Panvel, Kharghar & across India.',
  footer_note: 'Angels Beauty Parlour & Spa · Uran, Navi Mumbai · Powered by ParlourDesk SaaS',
  sections: {
    gallery: true,
    instagram: true,
    reviews: true,
    saas_features: true,
    saas_pricing: true,
    faq: true,
  },
  features: [
    { id: 'f-1', icon: 'users', title: 'Client Memberships & Notes', desc: 'Photos, skin type, beauty preferences, active packages & auto-calculated expiry dates.' },
    { id: 'f-2', icon: 'calendar', title: 'Online Slot Bookings', desc: 'Shareable salon booking page with multi-service pricing, stylists & conflict protection.' },
    { id: 'f-3', icon: 'message', title: 'WhatsApp Reminders & Receipts', desc: 'One-tap renewal reminders and printable glossy receipts sent straight to WhatsApp.' },
    { id: 'f-4', icon: 'qr', title: 'Check-in Desk Kiosk', desc: 'Big phone keypad at reception: green welcome for active clients, red alert if expired.' },
    { id: 'f-5', icon: 'smartphone', title: 'Passwordless Client App', desc: 'Clients enter Salon Code + Phone for days left ring, visits calendar & care routine.' },
    { id: 'f-6', icon: 'chart', title: 'Income & Mode Analytics', desc: '6-month revenue charts, Cash/UPI/Card split, new clients growth & CSV export.' },
    { id: 'f-7', icon: 'scissors', title: 'Stylists & Care Packages', desc: 'Assign staff and share 6-day Bridal, Glow & Hair Care rituals with clients.' },
    { id: 'f-8', icon: 'shield', title: 'Multi-Salon SaaS & CMS', desc: 'Super Admin controls Free Access, optional UPI/QR scanners, suspensions & live CMS.' },
  ],
  faqs: [
    {
      q: 'How do I book an appointment at Angels Beauty Parlour & Spa?',
      a: 'Tap "Book on WhatsApp" or "Explore & Book Salons" to pick your preferred service, stylist, date, and time slot in seconds.',
    },
    {
      q: 'Can other salon owners use this platform for their own parlour?',
      a: 'Yes! Click "Start 14-Day Free Trial" to get your own private Salon Dashboard, unique Salon Code, client CRM, WhatsApp fee reminders, receipts, and Check-in Desk.',
    },
    {
      q: 'Do clients need to create an account or remember a password?',
      a: 'No. Regular clients simply open the Client App, enter the 6-character Salon Code and their mobile number to view their package, visits, and care steps.',
    },
    {
      q: 'Can I edit the website logo, favicon, photos, and reviews myself?',
      a: 'Yes! Super Admins can edit every section live inside /admin → Website CMS — including logo, favicon, client work gallery, Instagram posts, and the 6 Google Reviews.',
    },
  ],
};

export function mergeSiteCms(partial: Partial<SiteCms> | null | undefined): SiteCms {
  if (!partial || typeof partial !== 'object') return DEFAULT_SITE_CMS;
  return {
    ...DEFAULT_SITE_CMS,
    ...partial,
    sections: {
      ...DEFAULT_SITE_CMS.sections,
      ...(partial.sections || {}),
    },
    gallery_categories:
      Array.isArray(partial.gallery_categories) && partial.gallery_categories.length > 0
        ? partial.gallery_categories
        : DEFAULT_SITE_CMS.gallery_categories,
    gallery: Array.isArray(partial.gallery) ? partial.gallery : DEFAULT_SITE_CMS.gallery,
    instagram_posts: Array.isArray(partial.instagram_posts)
      ? partial.instagram_posts
      : DEFAULT_SITE_CMS.instagram_posts,
    reviews: Array.isArray(partial.reviews) ? partial.reviews : DEFAULT_SITE_CMS.reviews,
    features: Array.isArray(partial.features) ? partial.features : DEFAULT_SITE_CMS.features,
    faqs: Array.isArray(partial.faqs) ? partial.faqs : DEFAULT_SITE_CMS.faqs,
  };
}

export function getInstagramEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const cleaned = rawUrl.trim();
  const match = cleaned.match(/instagram\.com\/(?:[^/"'\s]+\/)?(p|reels?|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const type = rawType === 'reels' ? 'reel' : rawType === 'tv' ? 'tv' : rawType;
  const code = match[2];
  return `https://www.instagram.com/${type}/${code}/embed/`;
}
