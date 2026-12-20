# ParlourDesk — AI & Developer Context (`AGENTS.md`)

> Read this file first before modifying `parlourdesk/` so you preserve security invariants, database contracts, and design conventions without hallucinating.

## Overview
- **Product:** ParlourDesk — **Unified** Customer Salon Marketplace + Multi-Salon SaaS web app & installable PWA for Indian beauty parlours and spas.
- **Integrates both apps in one codebase:**
  - *From original `frontend/` Parlor Marketplace:* Public salon discovery by city/service (`/explore`), shareable salon booking pages (`/salon/:code`), server-priced multi-service slot booking with conflict detection, customer ratings & reviews, and real-time booking/review notifications (via Supabase Realtime instead of SockJS/STOMP).
  - *From GymDesk-style SaaS:* 14-day trial onboarding, client CRM with auto-expiry & photos, WhatsApp reminders & printable receipts, Check-in Desk kiosk, passwordless Client App (`Salon Code + Phone`), Super Admin panel with Suspended Lockout Screen & Permanent Delete.
- **Flagship Reference Business:** Angels Beauty Parlour & Spa, Shop No. 2, Nilkantha Society, Kamtha Road, Uran, Navi Mumbai, Maharashtra (`+91 90293 78234`).
- **Stack:** React 19 + TypeScript (strict) + Vite 6 + Tailwind CSS v4 + Recharts + Lucide icons + Supabase v2 (`Auth`, `Postgres`, `Storage`, `Realtime`).
- **Localization:** Indian Rupees (`₹`), `DD/MM/YYYY` dates, `+91` 10-digit phone numbers, English UI.

## Source of Truth Files
- **Config:** `src/lib/config.ts` (centralizes `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `STORAGE_BUCKET = 'salon-media'`, SaaS plans ₹499/₹999, service categories, time slots, flagship salon details).
- **Database Schema & RLS:** `supabase-setup.sql` (imported directly via `?raw` by `src/lib/setupSql.ts` for the "Connect your database" screen — NEVER duplicate SQL in two places).
- **Domain Types:** `src/types/index.ts`.
- **Formatters & WhatsApp URL Builders:** `src/lib/format.ts`.
- **Seed / Demo Data:** `src/lib/seedData.ts` (3 care packages, Angels signature service menu, 2 demo stylists, 15 realistic Indian salon clients).

## Database Tables (salon-prefixed to avoid collisions)
All tables have RLS enabled (`user_owns_salon(salon_id)` or `is_salon_super_admin()`):
1. `salon_platform_admins` — email allowlist controlling Super Admin access (seeded with `admin@parlourdesk.in` and `admin@gymdesk.in`).
2. `salons` — tenant root (`owner_id`, `salon_code` unique 6-char, `plan` basic/pro, `status` trial/active/expired/suspended, `suspended_reason`, `trial_ends_at`, `plan_ends_at`, `plan_prices jsonb`).
3. `stylists` — salon staff.
4. `service_packages` — 6-day care routine templates displayed in Client App.
5. `salon_services` — individual bookable services (Hair, Facials, Nails, Spa, Bridal, Waxing).
6. `clients` — salon members/clients with package expiry, skin type, beauty notes, photo.
7. `salon_appointments` — date/slot bookings linked to services & stylists.
8. `salon_payments` — payment receipts (`receipt_no`, `plan`, `amount`, `mode`, `valid_till`).
9. `salon_visits` — check-in desk kiosk logs.
10. `salon_payment_requests` — SaaS renewal requests awaiting Super Admin approval.
11. `salon_platform_settings` — singleton row (`id = 1`) holding Razorpay ₹499/₹999 links & support contact.
12. `salon_reviews` — public customer 1–5★ salon reviews (public read for non-suspended salons, owner/admin delete).
13. `salon_notifications` — real-time owner alerts for new online bookings & reviews (Supabase Realtime enabled).

## SECURITY DEFINER RPCs
- `public_list_salons(p_city, p_query)` — safe public directory projection for `/explore`.
- `public_get_salon_detail(p_salon_code)` — public salon menu, stylists (no private phones), reviews, and booked future slots.
- `public_book_appointment(...)` — **server-side price & duration calculation** (never trusts client totals), double-booking conflict check, and inserts real-time `salon_notifications`.
- `public_add_review(...)` — validates rating 1–5, saves review, and notifies salon owner.
- `check_is_salon_admin()` — authoritative admin check used on sign-in (never trust client-side email strings for authz).
- `client_portal(p_salon_code, p_phone)` — passwordless Client App login returning JSON.
- `activate_salon_plan(p_salon_id, p_days)` — Super Admin only.
- `extend_salon_trial(p_salon_id, p_days)` — Super Admin only.
- `set_salon_suspension(p_salon_id, p_suspended, p_reason)` — Super Admin only (triggers full lockout screen for owner + pauses Client App).
- `approve_payment_request(p_request_id)` — Super Admin only.
- `delete_salon_permanently(p_salon_id)` — Super Admin only (cascades all tenant records; UI requires typing `salon_code`).
- `admin_get_salon_stats()` — Super Admin only KPI counts.

## Design System
- Theme: Obsidian velvet dark `#0B090C` with glass cards, Champagne Rose `#F2A7C3` + Warm Gold `#E8C67D` gradient accents, `Playfair Display` display headings, `Plus Jakarta Sans` UI text.
- Semantic status: Emerald (active/paid), Amber (due soon/trial/pending), Rose (expired/suspended/danger).

## Key Rules for Future Edits
- Never add mock/fake fallback logins when Supabase fails; surface real error messages or the Setup Screen.
- Never commit a Supabase `service_role` key; only `SUPABASE_ANON_KEY` (publishable key) belongs in client code.
- Keep `supabase-setup.sql` idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, `CREATE OR REPLACE`).
- Always run `npm run build` (`tsc -b && vite build`) to verify changes.
