import { CareStep } from '../types';
import { addDaysISO, todayISO } from './format';

export const DEFAULT_CARE_PACKAGES: Array<{
  name: string;
  category: string;
  description: string;
  duration_label: string;
  price: number;
  schedule: CareStep[];
}> = [
  {
    name: 'Monthly Glow Routine',
    category: 'Skin & Facial',
    description: 'Consistent monthly skin maintenance plan for radiant, clear, hydrated skin.',
    duration_label: '6-Day Care Split',
    price: 1499,
    schedule: [
      { day: 'Day 1', title: 'Gentle Cleanse & Hydration', steps: 'Use mild sulfate-free cleanser, rose toner, and light gel moisturizer AM & PM.' },
      { day: 'Day 2', title: 'Exfoliation & Glow Check', steps: 'Gentle lactic wipe in the evening; apply SPF 50 every 3 hours outdoors.' },
      { day: 'Day 3', title: 'Soothing Mask Evening', steps: 'Aloe + niacinamide calming sheet mask for 15 minutes before sleep.' },
      { day: 'Day 4', title: 'Under-Eye & Lip Care', steps: 'Hydrating eye cream tap massage + vitamin E lip balm overnight.' },
      { day: 'Day 5', title: 'Salon Touch-Up Prep', steps: 'Skip heavy actives 24 hrs before your ParlourDesk facial or cleanup appointment.' },
      { day: 'Day 6', title: 'Post-Facial Recovery', steps: 'No direct steam or sun for 24 hrs. Keep skin cool and deeply moisturized.' },
    ],
  },
  {
    name: 'Bridal Radiance Prep',
    category: 'Bridal & Makeover',
    description: 'Guided 6-stage pre-bridal countdown for luminous wedding-day skin, hair, and nails.',
    duration_label: '6-Stage Bridal Prep',
    price: 7499,
    schedule: [
      { day: 'Day 1', title: 'Consultation & Skin Patch Test', steps: 'Skin tone mapping, HD makeup trial, and allergy patch tests with lead artist.' },
      { day: 'Day 2', title: 'Deep Hair Spa & Trim', steps: 'Argan oil scalp steam, split-end dusting, and glossy keratin mask.' },
      { day: 'Day 3', title: 'Full Body Polish & Rica Wax', steps: 'Gentle walnut polish followed by colophony-free Italian Rica wax.' },
      { day: 'Day 4', title: '24K Gold Hydra Facial', steps: 'Oxygen infusion, hyaluronic serum massage, and cooling collagen mask.' },
      { day: 'Day 5', title: 'Spa Manicure & Pedicure', steps: 'Cuticle sculpting, gel nail art match, and relaxing foot reflexology.' },
      { day: 'Day 6', title: 'Bridal Draping & Final Glam', steps: 'Airbrush base, precision eye artistry, lashes, and saree/lehenga draping.' },
    ],
  },
  {
    name: 'Hair & Scalp Ritual',
    category: 'Hair Styling & Care',
    description: 'Repair dry, frizzy, or color-treated hair with weekly salon + home nourishment.',
    duration_label: '6-Day Hair Cycle',
    price: 3999,
    schedule: [
      { day: 'Day 1', title: 'Warm Oil Scalp Massage', steps: 'Apply lukewarm rosemary & argan blend for 45 mins before gentle wash.' },
      { day: 'Day 2', title: 'Heat-Free Styling', steps: 'Microfiber towel dry and silk scrunchie; avoid high-heat straighteners.' },
      { day: 'Day 3', title: 'Leave-In Serum Shield', steps: '2 drops of shine serum from mid-length to ends before stepping out.' },
      { day: 'Day 4', title: 'Clarifying Rinse', steps: 'Cool water rinse to seal cuticles and clear coastal humidity buildup.' },
      { day: 'Day 5', title: 'Deep Protein Mask', steps: 'Salon keratin mask or rich conditioner wrap for 20 minutes.' },
      { day: 'Day 6', title: 'Detangle & Silk Rest', steps: 'Wide-tooth comb from ends up; sleep on a satin pillowcase.' },
    ],
  },
];

// Authentic service catalog carried directly from the existing parlor project (Angels Beauty Parlour & Spa)
export const SIGNATURE_SERVICES = [
  {
    name: 'Signature Designer Haircut & Styling',
    category: 'Hair Styling & Care',
    description: 'Consultation, scalp massage shampoo, precision cut, blow-dry and glossy finish.',
    price: 799,
    duration_min: 45,
    image_url: 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'Keratin Deep Infusion & Hair Spa',
    category: 'Hair Styling & Care',
    description: 'Intense moisture restoration, argan oil scalp steam, split-end repair and shine sealing.',
    price: 1899,
    duration_min: 60,
    image_url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'French Balayage & Toning',
    category: 'Hair Styling & Care',
    description: 'Hand-painted dimensional highlights customized to skin undertones with bond repair.',
    price: 3499,
    duration_min: 120,
    image_url: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=600&q=80',
    popular: false,
  },
  {
    name: 'Hydra-Luxe 24K Gold Facial',
    category: 'Facials & Skin Glow',
    description: 'Deep pore extraction, hyaluronic oxygen infusion, gold leaf massage & collagen mask.',
    price: 2199,
    duration_min: 75,
    image_url: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'Vitamin C Brightening & Glow Peel',
    category: 'Facials & Skin Glow',
    description: 'Gentle lactic exfoliation, antioxidant serum cocktail, jade contouring & SPF shield.',
    price: 1499,
    duration_min: 50,
    image_url: 'https://images.unsplash.com/photo-1512290900672-1f48658a0b06?auto=format&fit=crop&w=600&q=80',
    popular: false,
  },
  {
    name: 'Gel Luxury Spa Manicure',
    category: 'Nails & Manicure',
    description: 'Aromatherapy soak, cuticle sculpting, scrub, extended hand massage & gel polish.',
    price: 899,
    duration_min: 45,
    image_url: 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'Elysian Pedicure & Foot Reflexology',
    category: 'Nails & Manicure',
    description: 'Mineral bath, heel smoothing, mint mask wrap & 20-min acupressure foot massage.',
    price: 1099,
    duration_min: 55,
    image_url: 'https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?auto=format&fit=crop&w=600&q=80',
    popular: false,
  },
  {
    name: 'Swedish Aromatherapy Full Body Massage',
    category: 'Body Spa & Massage',
    description: 'Full body relaxation therapy with warm lavender & jojoba botanical oils.',
    price: 2499,
    duration_min: 60,
    image_url: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'HD Party Glam Makeup & Draping',
    category: 'Bridal & Makeover',
    description: 'Airbrush foundation, cut-crease eye artistry, mink lashes & precision saree draping.',
    price: 3200,
    duration_min: 90,
    image_url: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=600&q=80',
    popular: true,
  },
  {
    name: 'Rica Chocolate Full Body Waxing',
    category: 'Waxing & Threading',
    description: 'Colophony-free Italian Rica wax with pre-wax gel and calming chamomile lotion.',
    price: 1650,
    duration_min: 60,
    image_url: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80',
    popular: false,
  },
];

export const DEMO_STYLISTS = [
  {
    name: 'Meera Joshi',
    phone: '9820112233',
    speciality: 'Bridal Makeup & Hair Artistry',
    shift: '10:00 AM - 08:30 PM',
    photo_url: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?auto=format&fit=crop&w=300&q=80',
  },
  {
    name: 'Kavita Sawant',
    phone: '9833445566',
    speciality: 'Facials, Hydra Skin & Spa Therapy',
    shift: '10:30 AM - 09:00 PM',
    photo_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
  },
];

export function buildDemoClients() {
  const t = todayISO();
  return [
    { name: 'Ananya Sharma', phone: '9820411001', gender: 'Female', age: 27, skin_type: 'Combination', beauty_notes: 'Prefers rose gold undertone makeup; sensitive around brows.', plan: '3 Months', fee: 3999, start_date: addDaysISO(t, -25), expiry_date: addDaysISO(t, 65), photo_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80' },
    { name: 'Pooja Varma', phone: '9820411002', gender: 'Female', age: 31, skin_type: 'Dry', beauty_notes: 'Regular Hydra-Luxe Gold Facial client. Likes lavender oil.', plan: '6 Months', fee: 7499, start_date: addDaysISO(t, -40), expiry_date: addDaysISO(t, 140), photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80' },
    { name: 'Neha Patil', phone: '9820411003', gender: 'Female', age: 25, skin_type: 'Oily', beauty_notes: 'Bridal package enquiry for next month.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -28), expiry_date: addDaysISO(t, 2), photo_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80' },
    { name: 'Sneha Deshmukh', phone: '9820411004', gender: 'Female', age: 29, skin_type: 'Normal', beauty_notes: 'Keratin refill every 3 months.', plan: '3 Months', fee: 3999, start_date: addDaysISO(t, -95), expiry_date: addDaysISO(t, -5), photo_url: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=300&q=80' },
    { name: 'Priya Nair', phone: '9820411005', gender: 'Female', age: 34, skin_type: 'Sensitive', beauty_notes: 'Use fragrance-free soothing lotion after waxing.', plan: '12 Months', fee: 13999, start_date: addDaysISO(t, -60), expiry_date: addDaysISO(t, 305), photo_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80' },
    { name: 'Ritu Kulkarni', phone: '9820411006', gender: 'Female', age: 24, skin_type: 'Normal', beauty_notes: 'Gel nail extensions fan; pastel shades.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -29), expiry_date: addDaysISO(t, 1), photo_url: null },
    { name: 'Shruti Mhatre', phone: '9820411007', gender: 'Female', age: 28, skin_type: 'Combination', beauty_notes: 'Uran local regular; prefers evening slots after 6 PM.', plan: '3 Months', fee: 3999, start_date: addDaysISO(t, -15), expiry_date: addDaysISO(t, 75), photo_url: null },
    { name: 'Aarti Gaikwad', phone: '9820411008', gender: 'Female', age: 36, skin_type: 'Dry', beauty_notes: 'Likes warm towel head massage with hair spa.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -42), expiry_date: addDaysISO(t, -12), photo_url: null },
    { name: 'Tanvi Thakur', phone: '9820411009', gender: 'Female', age: 22, skin_type: 'Oily', beauty_notes: 'Vitamin C cleanup monthly.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -10), expiry_date: addDaysISO(t, 20), photo_url: null },
    { name: 'Komal Jadhav', phone: '9820411010', gender: 'Female', age: 30, skin_type: 'Normal', beauty_notes: 'Prefers Rica chocolate wax.', plan: '6 Months', fee: 7499, start_date: addDaysISO(t, -30), expiry_date: addDaysISO(t, 150), photo_url: null },
    { name: 'Divya Shetty', phone: '9820411011', gender: 'Female', age: 26, skin_type: 'Combination', beauty_notes: 'Pre-wedding glow facial due this week.', plan: '3 Months', fee: 3999, start_date: addDaysISO(t, -87), expiry_date: addDaysISO(t, 3), photo_url: null },
    { name: 'Pallavi More', phone: '9820411012', gender: 'Female', age: 33, skin_type: 'Sensitive', beauty_notes: 'No bleach; herbal cleanup only.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -37), expiry_date: addDaysISO(t, -7), photo_url: null },
    { name: 'Manasi Koli', phone: '9820411013', gender: 'Female', age: 23, skin_type: 'Normal', beauty_notes: 'Layered haircut & global brown touchup.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -5), expiry_date: addDaysISO(t, 25), photo_url: null },
    { name: 'Swati Rane', phone: '9820411014', gender: 'Female', age: 38, skin_type: 'Dry', beauty_notes: 'Prefers Saturday morning aromatherapy massage.', plan: '3 Months', fee: 3999, start_date: addDaysISO(t, -55), expiry_date: addDaysISO(t, 35), photo_url: null },
    { name: 'Bhavna Chavan', phone: '9820411015', gender: 'Female', age: 29, skin_type: 'Combination', beauty_notes: 'Monthly eyebrows, upper lip & spa pedicure.', plan: '1 Month', fee: 1499, start_date: addDaysISO(t, -18), expiry_date: addDaysISO(t, 12), photo_url: null },
  ];
}
