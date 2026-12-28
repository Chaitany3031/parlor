// Single source of truth for Supabase & platform configuration.
// Optional Vite env vars (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) override these defaults.

export const SUPABASE_URL: string =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  'https://mfdndppbbuedpsegmhfb.supabase.co';

export const SUPABASE_ANON_KEY: string =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  'sb_publishable_7Q8_tR5YY046Xr_oz-0uxw_d6ayEwJG';

export const STORAGE_BUCKET = 'salon-media';

export const DEFAULT_ADMIN_HINT_EMAIL = 'admin@parlourdesk.in';

export const FLAGSHIP_SALON = {
  name: 'Angels Beauty Parlour & Spa',
  address: 'Shop No. 2, Nilkantha Society, Kamtha Road, Uran, Navi Mumbai, Maharashtra',
  city: 'Uran, Navi Mumbai',
  phone: '9029378234',
  displayPhone: '+91 90293 78234',
  mapsUrl:
    'https://www.google.com/maps/place/Angels+beauty+parlour+and+spa/@18.8768009,72.936416,225m/data=!3m1!1e3!4m6!3m5!1s0x3be7dbfce0d1800f:0xcd2a6b0a3efbd764!8m2!3d18.8774299!4d72.9360071!16s%2Fg%2F11ghxt2nmj',
};

export const SAAS_PLANS = {
  basic: {
    id: 'basic' as const,
    name: 'Basic',
    price: 499,
    clientLimit: 100,
    features: [
      'Up to 100 active clients',
      'Client profiles & beauty notes',
      'Appointment scheduling book',
      'WhatsApp fee reminders & receipts',
      'Check-in Desk kiosk mode',
      'Client App (no password needed)',
    ],
  },
  pro: {
    id: 'pro' as const,
    name: 'Pro',
    price: 999,
    clientLimit: null,
    popular: true,
    features: [
      'Unlimited clients & appointments',
      'Stylists & staff assignment',
      'Service catalog & care packages',
      'Income & payment mode analytics',
      'Export CSV reports & printable receipts',
      'Priority WhatsApp support',
    ],
  },
};

export const DEFAULT_PLAN_PRICES: Record<string, number> = {
  '1 Month': 1499,
  '3 Months': 3999,
  '6 Months': 7499,
  '12 Months': 13999,
};

export const PLAN_DURATION_DAYS: Record<string, number> = {
  '1 Month': 30,
  '3 Months': 90,
  '6 Months': 180,
  '12 Months': 365,
};

export const SERVICE_CATEGORIES = [
  'Hair Styling & Care',
  'Facials & Skin Glow',
  'Nails & Manicure',
  'Body Spa & Massage',
  'Bridal & Makeover',
  'Waxing & Threading',
];

export const APPOINTMENT_TIME_SLOTS = [
  '09:30 AM',
  '10:30 AM',
  '11:30 AM',
  '12:30 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:30 PM',
  '07:30 PM',
  '08:30 PM',
];

export const SKIN_TYPES = ['Normal', 'Oily', 'Dry', 'Combination', 'Sensitive'];

export const NO_PACKAGE_PLAN = 'Walk-in (No Package)';

export const CUSTOM_SKIN_TYPE_OPTION = 'Other (Custom)';
