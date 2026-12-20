# ParlourDesk — Multi-Salon Beauty Parlour & Spa SaaS

A responsive, installable PWA SaaS platform for Indian beauty parlours and spas — crafted with **Angels Beauty Parlour & Spa (Uran, Navi Mumbai)** as the flagship launch partner.

## Features
- **Public SaaS Landing Page:** Hero, live dashboard preview, flagship local showcase, features, 3-step onboarding, ₹499 Basic / ₹999 Pro pricing, testimonials, FAQ accordion, and PWA Install App button.
- **Database Setup Screen:** Automatically detects missing Supabase tables and guides you through pasting `supabase-setup.sql` once.
- **Salon Owner Panel (mobile bottom nav + desktop sidebar):**
  - Dashboard with animated counters, 6-month income chart, today's appointments, expiring queue, and recent check-ins.
  - Clients CRM with photo upload (`salon-media`), skin type, beauty notes, auto-expiry, profile modal, edit, and permanent delete.
  - Appointments booking book with multi-service pricing, stylists, time slots, status controls, and WhatsApp confirmations.
  - Fees & Renewals with one-tap WhatsApp reminders and printable/WhatsApp receipts.
  - Full-screen Check-in Desk kiosk keypad with emerald welcome / rose expired alerts.
  - Service Menu catalog (one-click "Load Angels Signature Menu"), Stylists, 6-day Care Plans, Reports + CSV export.
  - Subscription tab with Razorpay payment links + "I have paid" requests.
  - Settings with logo upload, editable plan prices, Load Demo Data (15 realistic Indian clients), and Clear Demo Data.
- **Zero-Login Client App:** Enter 6-character Salon Code + 10-digit phone to view circular days-left ring, care ritual, stylist, appointments, monthly visits calendar, payments, and WhatsApp renewal CTA.
- **Super Admin Panel:** Manage all salons, KPI MRR, approve/reject payment requests, activate (+30d), extend trial (+7d), **suspend with lockout screen**, **permanently delete salons** (typed confirmation), configure Razorpay links, and manage admin emails.

## Quick Start
1. Run `supabase-setup.sql` once in your Supabase SQL Editor.
2. Disable **Confirm email** in Supabase → Authentication → Providers → Email.
3. Add your admin email to `salon_platform_admins` (or sign up with `admin@parlourdesk.in`).
4. Run locally:
   ```bash
   cd parlourdesk
   npm install
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```
6. Deploy to Vercel by setting Root Directory to `parlourdesk`.

See [`AGENTS.md`](./AGENTS.md) for architecture and AI-friendly codebase context.
