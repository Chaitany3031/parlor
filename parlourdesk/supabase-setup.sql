-- ============================================================================
-- ParlourDesk — Multi-Salon & Beauty Parlour SaaS Database Setup (Supabase)
-- ============================================================================
-- Safe to run multiple times (idempotent). Uses salon-specific table names
-- so it never collides with GymDesk or other apps in the same Supabase project.
--
-- IMPORTANT:
-- 1. Paste this entire script into Supabase Dashboard -> SQL Editor -> Run.
-- 2. To grant yourself Super Admin access, sign up with admin@parlourdesk.in
--    OR add your own email below in `salon_platform_admins`:
--      insert into public.salon_platform_admins (email, note)
--      values ('you@yourdomain.com', 'Founder')
--      on conflict (email) do nothing;
-- 3. Make sure Supabase Auth -> Providers -> Email -> "Confirm email" is OFF
--    for instant login after sign-up.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Platform Admins (controls Super Admin access cleanly without hardcoding)
-- ----------------------------------------------------------------------------
create table if not exists public.salon_platform_admins (
  email text primary key,
  note text not null default 'Admin',
  created_at timestamptz not null default now()
);

-- Seed default admin emails (edit or add yours anytime!)
insert into public.salon_platform_admins (email, note)
values
  ('admin@parlourdesk.in', 'ParlourDesk Super Admin'),
  ('admin@gymdesk.in', 'Legacy Founder Admin')
on conflict (email) do nothing;

-- ----------------------------------------------------------------------------
-- 2. Core Tables
-- ----------------------------------------------------------------------------
create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null,
  salon_name text not null,
  city text not null default 'Uran, Navi Mumbai',
  address text not null default '',
  phone text not null,
  email text not null,
  open_time text not null default '09:30',
  close_time text not null default '21:30',
  plan text not null default 'pro' check (plan in ('basic', 'pro')),
  status text not null default 'trial' check (status in ('trial', 'active', 'expired', 'suspended')),
  suspended_reason text,
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  plan_ends_at timestamptz,
  salon_code text unique not null,
  logo_url text,
  plan_prices jsonb not null default '{"1 Month": 1499, "3 Months": 3999, "6 Months": 7499, "12 Months": 13999}'::jsonb,
  created_at timestamptz not null default now()
);

-- Ensure columns exist if upgrading an older schema
alter table public.salons add column if not exists address text not null default '';
alter table public.salons add column if not exists open_time text not null default '09:30';
alter table public.salons add column if not exists close_time text not null default '21:30';
alter table public.salons add column if not exists suspended_reason text;
alter table public.salons add column if not exists plan_prices jsonb not null default '{"1 Month": 1499, "3 Months": 3999, "6 Months": 7499, "12 Months": 13999}'::jsonb;

create index if not exists idx_salons_owner_id on public.salons(owner_id);
create index if not exists idx_salons_code on public.salons(salon_code);

create table if not exists public.stylists (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  phone text not null default '',
  speciality text not null default 'Hair & Skin Specialist',
  shift text not null default '10:00 AM - 08:00 PM',
  photo_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_stylists_salon_id on public.stylists(salon_id);

create table if not exists public.service_packages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  category text not null default 'Glow Plan',
  description text not null default '',
  duration_label text not null default 'Monthly Ritual',
  price numeric(10, 2) not null default 0,
  schedule jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_packages_salon_id on public.service_packages(salon_id);

create table if not exists public.salon_services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  category text not null default 'Hair Styling & Care',
  description text not null default '',
  price numeric(10, 2) not null default 0,
  duration_min int not null default 45,
  image_url text,
  popular boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_salon_services_salon_id on public.salon_services(salon_id);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  name text not null,
  phone text not null,
  gender text not null default 'Female',
  age int,
  skin_type text not null default 'Normal',
  beauty_notes text not null default '',
  plan text not null default '1 Month',
  fee numeric(10, 2) not null default 1499,
  start_date date not null default current_date,
  expiry_date date not null default (current_date + 30),
  stylist_id uuid references public.stylists(id) on delete set null,
  package_id uuid references public.service_packages(id) on delete set null,
  photo_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_clients_salon_id on public.clients(salon_id);
create index if not exists idx_clients_phone on public.clients(phone);
create index if not exists idx_clients_expiry on public.clients(expiry_date);

create table if not exists public.salon_appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  client_name text not null,
  client_phone text not null,
  service_ids jsonb not null default '[]'::jsonb,
  service_names text not null default '',
  stylist_id uuid references public.stylists(id) on delete set null,
  appointment_date date not null default current_date,
  time_slot text not null default '11:00 AM',
  duration_min int not null default 45,
  total_price numeric(10, 2) not null default 0,
  status text not null default 'confirmed' check (status in ('confirmed', 'pending', 'completed', 'cancelled')),
  payment_mode text not null default 'UPI' check (payment_mode in ('Cash', 'UPI', 'Card', 'Pending')),
  notes text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_salon_appointments_salon_id on public.salon_appointments(salon_id);
create index if not exists idx_salon_appointments_date on public.salon_appointments(appointment_date);

create table if not exists public.salon_payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  receipt_no text not null,
  plan text not null,
  amount numeric(10, 2) not null default 0,
  mode text not null default 'UPI' check (mode in ('Cash', 'UPI', 'Card')),
  paid_at timestamptz not null default now(),
  valid_till date,
  is_demo boolean not null default false
);
create index if not exists idx_salon_payments_salon_id on public.salon_payments(salon_id);
create index if not exists idx_salon_payments_paid_at on public.salon_payments(paid_at);

create table if not exists public.salon_visits (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  service_note text not null default 'Salon Visit',
  checked_in_at timestamptz not null default now(),
  is_demo boolean not null default false
);
create index if not exists idx_salon_visits_salon_id on public.salon_visits(salon_id);
create index if not exists idx_salon_visits_checked_in on public.salon_visits(checked_in_at);

create table if not exists public.salon_payment_requests (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  plan text not null check (plan in ('basic', 'pro')),
  amount numeric(10, 2) not null default 999,
  reference_note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists idx_salon_payment_requests_salon_id on public.salon_payment_requests(salon_id);

create table if not exists public.salon_platform_settings (
  id int primary key check (id = 1),
  platform_name text not null default 'ParlourDesk',
  support_phone text not null default '9029378234',
  support_email text not null default 'admin@parlourdesk.in',
  razorpay_link_499 text not null default '',
  razorpay_link_999 text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.salon_platform_settings (id, platform_name, support_phone, support_email)
values (1, 'ParlourDesk', '9029378234', 'admin@parlourdesk.in')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. Security Helper Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
create or replace function public.is_salon_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.salon_platform_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.check_is_salon_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_salon_super_admin();
$$;

create or replace function public.user_owns_salon(p_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.salons s
    where s.id = p_salon_id
      and s.owner_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security on EVERY Table
-- ----------------------------------------------------------------------------
alter table public.salon_platform_admins enable row level security;
alter table public.salons enable row level security;
alter table public.stylists enable row level security;
alter table public.service_packages enable row level security;
alter table public.salon_services enable row level security;
alter table public.clients enable row level security;
alter table public.salon_appointments enable row level security;
alter table public.salon_payments enable row level security;
alter table public.salon_visits enable row level security;
alter table public.salon_payment_requests enable row level security;
alter table public.salon_platform_settings enable row level security;

-- Platform Admins
drop policy if exists "salon_platform_admins_super_admin" on public.salon_platform_admins;
create policy "salon_platform_admins_super_admin"
  on public.salon_platform_admins for all
  using (public.is_salon_super_admin())
  with check (public.is_salon_super_admin());

-- Salons
drop policy if exists "salons_select_own_or_admin" on public.salons;
create policy "salons_select_own_or_admin"
  on public.salons for select
  using (owner_id = auth.uid() or public.is_salon_super_admin());

drop policy if exists "salons_insert_own_or_admin" on public.salons;
create policy "salons_insert_own_or_admin"
  on public.salons for insert
  with check (owner_id = auth.uid() or public.is_salon_super_admin());

drop policy if exists "salons_update_own_or_admin" on public.salons;
create policy "salons_update_own_or_admin"
  on public.salons for update
  using (owner_id = auth.uid() or public.is_salon_super_admin())
  with check (owner_id = auth.uid() or public.is_salon_super_admin());

drop policy if exists "salons_delete_admin" on public.salons;
create policy "salons_delete_admin"
  on public.salons for delete
  using (public.is_salon_super_admin());

-- Helper macro via explicit policies for every child table
drop policy if exists "stylists_owner_or_admin" on public.stylists;
create policy "stylists_owner_or_admin"
  on public.stylists for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "service_packages_owner_or_admin" on public.service_packages;
create policy "service_packages_owner_or_admin"
  on public.service_packages for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_services_owner_or_admin" on public.salon_services;
create policy "salon_services_owner_or_admin"
  on public.salon_services for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "clients_owner_or_admin" on public.clients;
create policy "clients_owner_or_admin"
  on public.clients for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_appointments_owner_or_admin" on public.salon_appointments;
create policy "salon_appointments_owner_or_admin"
  on public.salon_appointments for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_payments_owner_or_admin" on public.salon_payments;
create policy "salon_payments_owner_or_admin"
  on public.salon_payments for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_visits_owner_or_admin" on public.salon_visits;
create policy "salon_visits_owner_or_admin"
  on public.salon_visits for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_payment_requests_owner_select" on public.salon_payment_requests;
create policy "salon_payment_requests_owner_select"
  on public.salon_payment_requests for select
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_payment_requests_owner_insert" on public.salon_payment_requests;
create policy "salon_payment_requests_owner_insert"
  on public.salon_payment_requests for insert
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_payment_requests_admin_modify" on public.salon_payment_requests;
create policy "salon_payment_requests_admin_modify"
  on public.salon_payment_requests for update
  using (public.is_salon_super_admin())
  with check (public.is_salon_super_admin());

drop policy if exists "salon_payment_requests_admin_delete" on public.salon_payment_requests;
create policy "salon_payment_requests_admin_delete"
  on public.salon_payment_requests for delete
  using (public.is_salon_super_admin());

-- Platform Settings: readable by anyone signed in (and public support phone fallback via anon select), writable only by Super Admin
drop policy if exists "salon_platform_settings_read" on public.salon_platform_settings;
create policy "salon_platform_settings_read"
  on public.salon_platform_settings for select
  using (auth.role() in ('authenticated', 'anon'));

drop policy if exists "salon_platform_settings_write" on public.salon_platform_settings;
create policy "salon_platform_settings_write"
  on public.salon_platform_settings for all
  using (public.is_salon_super_admin())
  with check (public.is_salon_super_admin());

-- ----------------------------------------------------------------------------
-- 5. Client Portal RPC (Login without an account using Salon Code + Phone)
-- ----------------------------------------------------------------------------
create or replace function public.client_portal(p_salon_code text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_client record;
  v_clean_phone text;
  v_stylist jsonb;
  v_package jsonb;
  v_payments jsonb;
  v_visits jsonb;
  v_appointments jsonb;
begin
  v_clean_phone := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);

  if length(v_clean_phone) < 10 then
    return jsonb_build_object('error', 'Please enter a valid 10-digit mobile number.');
  end if;

  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon code not found. Check the 6-character code with your parlour.');
  end if;

  if v_salon.status = 'suspended' then
    return jsonb_build_object('error', 'This parlour portal is temporarily paused. Please contact the parlour directly.');
  end if;

  select * into v_client
  from public.clients
  where salon_id = v_salon.id
    and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_clean_phone
  order by created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('error', 'No client profile found for this phone number at ' || v_salon.salon_name || '.');
  end if;

  select to_jsonb(t) into v_stylist
  from (
    select id, name, phone, speciality, shift, photo_url
    from public.stylists
    where id = v_client.stylist_id
  ) t;

  select to_jsonb(t) into v_package
  from (
    select id, name, category, description, duration_label, price, schedule
    from public.service_packages
    where id = v_client.package_id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.paid_at desc), '[]'::jsonb) into v_payments
  from (
    select id, receipt_no, plan, amount, mode, paid_at, valid_till
    from public.salon_payments
    where client_id = v_client.id
    order by paid_at desc
    limit 20
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.checked_in_at desc), '[]'::jsonb) into v_visits
  from (
    select id, service_note, checked_in_at
    from public.salon_visits
    where client_id = v_client.id
      and checked_in_at >= date_trunc('month', now())
    order by checked_in_at desc
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.appointment_date asc), '[]'::jsonb) into v_appointments
  from (
    select id, service_names, appointment_date, time_slot, duration_min, total_price, status
    from public.salon_appointments
    where salon_id = v_salon.id
      and (
        client_id = v_client.id
        or right(regexp_replace(coalesce(client_phone, ''), '\D', '', 'g'), 10) = v_clean_phone
      )
      and appointment_date >= (current_date - 7)
    order by appointment_date asc
    limit 10
  ) t;

  return jsonb_build_object(
    'salon', jsonb_build_object(
      'id', v_salon.id,
      'salon_name', v_salon.salon_name,
      'salon_code', v_salon.salon_code,
      'city', v_salon.city,
      'address', v_salon.address,
      'phone', v_salon.phone,
      'logo_url', v_salon.logo_url,
      'open_time', v_salon.open_time,
      'close_time', v_salon.close_time,
      'plan_prices', v_salon.plan_prices
    ),
    'client', jsonb_build_object(
      'id', v_client.id,
      'name', v_client.name,
      'phone', v_client.phone,
      'gender', v_client.gender,
      'age', v_client.age,
      'skin_type', v_client.skin_type,
      'beauty_notes', v_client.beauty_notes,
      'plan', v_client.plan,
      'fee', v_client.fee,
      'start_date', v_client.start_date,
      'expiry_date', v_client.expiry_date,
      'photo_url', v_client.photo_url
    ),
    'stylist', v_stylist,
    'package', v_package,
    'payments', v_payments,
    'visits', v_visits,
    'appointments', v_appointments
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Super Admin Atomic Action RPCs
-- ----------------------------------------------------------------------------
create or replace function public.activate_salon_plan(p_salon_id uuid, p_days int default 30)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  update public.salons
  set
    status = 'active',
    suspended_reason = null,
    plan_ends_at = greatest(coalesce(plan_ends_at, now()), now()) + make_interval(days => greatest(p_days, 1))
  where id = p_salon_id;
end;
$$;

create or replace function public.extend_salon_trial(p_salon_id uuid, p_days int default 7)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  update public.salons
  set
    status = 'trial',
    suspended_reason = null,
    trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => greatest(p_days, 1))
  where id = p_salon_id;
end;
$$;

create or replace function public.set_salon_suspension(
  p_salon_id uuid,
  p_suspended boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  if p_suspended then
    update public.salons
    set
      status = 'suspended',
      suspended_reason = nullif(trim(coalesce(p_reason, '')), '')
    where id = p_salon_id;
  else
    update public.salons
    set
      status = case
        when plan_ends_at is not null and plan_ends_at > now() then 'active'
        when trial_ends_at > now() then 'trial'
        else 'expired'
      end,
      suspended_reason = null
    where id = p_salon_id;
  end if;
end;
$$;

create or replace function public.approve_payment_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req record;
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  select * into v_req
  from public.salon_payment_requests
  where id = p_request_id
  limit 1;

  if not found then
    raise exception 'Payment request not found.';
  end if;

  update public.salon_payment_requests
  set status = 'approved'
  where id = p_request_id;

  update public.salons
  set
    plan = v_req.plan,
    status = 'active',
    suspended_reason = null,
    plan_ends_at = greatest(coalesce(plan_ends_at, now()), now()) + interval '30 days'
  where id = v_req.salon_id;
end;
$$;

create or replace function public.delete_salon_permanently(p_salon_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  -- ON DELETE CASCADE automatically wipes stylists, clients, services,
  -- appointments, payments, visits, service_packages, and payment_requests.
  delete from public.salons where id = p_salon_id;
end;
$$;

-- Safe RPC for Super Admin dashboard counts (avoids N+1 client-side fetches)
create or replace function public.admin_get_salon_stats()
returns table (
  salon_id uuid,
  client_count bigint,
  appointment_count bigint,
  month_income numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id as salon_id,
    (select count(*) from public.clients c where c.salon_id = s.id) as client_count,
    (select count(*) from public.salon_appointments a where a.salon_id = s.id) as appointment_count,
    coalesce((
      select sum(p.amount)
      from public.salon_payments p
      where p.salon_id = s.id
        and p.paid_at >= date_trunc('month', now())
    ), 0) as month_income
  from public.salons s
  where public.is_salon_super_admin();
$$;

-- Grant RPC execution permissions
grant execute on function public.client_portal(text, text) to anon, authenticated;
grant execute on function public.check_is_salon_admin() to authenticated;
grant execute on function public.is_salon_super_admin() to authenticated;
grant execute on function public.activate_salon_plan(uuid, int) to authenticated;
grant execute on function public.extend_salon_trial(uuid, int) to authenticated;
grant execute on function public.set_salon_suspension(uuid, boolean, text) to authenticated;
grant execute on function public.approve_payment_request(uuid) to authenticated;
grant execute on function public.delete_salon_permanently(uuid) to authenticated;
grant execute on function public.admin_get_salon_stats() to authenticated;

-- ----------------------------------------------------------------------------
-- 7. Supabase Storage Bucket: salon-media (public view, auth upload/delete)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('salon-media', 'salon-media', true)
on conflict (id) do update set public = true;

drop policy if exists "salon_media_public_read" on storage.objects;
create policy "salon_media_public_read"
  on storage.objects for select
  using (bucket_id = 'salon-media');

drop policy if exists "salon_media_auth_upload" on storage.objects;
create policy "salon_media_auth_upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'salon-media');

drop policy if exists "salon_media_auth_update" on storage.objects;
create policy "salon_media_auth_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'salon-media');

drop policy if exists "salon_media_auth_delete" on storage.objects;
create policy "salon_media_auth_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'salon-media');

-- Protect billing & suspension fields from client-side tampering
create or replace function public.protect_salon_billing_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_salon_super_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'trial';
    new.suspended_reason := null;
    new.trial_ends_at := now() + interval '14 days';
    new.plan_ends_at := null;
    new.subscription_required := true;
    new.payment_feature_enabled := false;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    new.owner_id := old.owner_id;
    new.salon_code := old.salon_code;
    new.status := old.status;
    new.plan := old.plan;
    new.suspended_reason := old.suspended_reason;
    new.trial_ends_at := old.trial_ends_at;
    new.plan_ends_at := old.plan_ends_at;
    new.subscription_required := old.subscription_required;
    new.payment_feature_enabled := old.payment_feature_enabled;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_salon_billing on public.salons;
create trigger trg_protect_salon_billing
  before insert or update on public.salons
  for each row
  execute function public.protect_salon_billing_fields();

create table if not exists public.salon_reviews (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  reviewer_name text not null,
  reviewer_phone text not null default '',
  rating numeric(2, 1) not null check (rating >= 1 and rating <= 5),
  review_text text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_salon_reviews_salon_id on public.salon_reviews(salon_id);

create table if not exists public.salon_notifications (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'booking' check (type in ('booking', 'payment', 'review', 'system')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_salon_notifications_salon_id on public.salon_notifications(salon_id);
create index if not exists idx_salon_notifications_unread on public.salon_notifications(salon_id, is_read);

-- Enable RLS on reviews & notifications
alter table public.salon_reviews enable row level security;
alter table public.salon_notifications enable row level security;

drop policy if exists "salon_reviews_public_read" on public.salon_reviews;
create policy "salon_reviews_public_read"
  on public.salon_reviews for select
  using (
    exists (
      select 1 from public.salons s
      where s.id = salon_id and s.status <> 'suspended'
    )
    or public.user_owns_salon(salon_id)
    or public.is_salon_super_admin()
  );

drop policy if exists "salon_reviews_owner_or_admin_delete" on public.salon_reviews;
create policy "salon_reviews_owner_or_admin_delete"
  on public.salon_reviews for delete
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_reviews_owner_or_admin_insert" on public.salon_reviews;
create policy "salon_reviews_owner_or_admin_insert"
  on public.salon_reviews for insert
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

drop policy if exists "salon_notifications_owner_or_admin" on public.salon_notifications;
create policy "salon_notifications_owner_or_admin"
  on public.salon_notifications for all
  using (public.user_owns_salon(salon_id) or public.is_salon_super_admin())
  with check (public.user_owns_salon(salon_id) or public.is_salon_super_admin());

-- ----------------------------------------------------------------------------
-- 8. Unified Marketplace RPCs (Public Salon Directory, Booking & Reviews)
--    Server-side pricing & slot-conflict protection (zero client price trust)
-- ----------------------------------------------------------------------------
create or replace function public.public_list_salons(
  p_city text default null,
  p_query text default null
)
returns table (
  id uuid,
  salon_name text,
  salon_code text,
  city text,
  address text,
  phone text,
  open_time text,
  close_time text,
  logo_url text,
  avg_rating numeric,
  review_count bigint,
  service_count bigint,
  starting_price numeric,
  cover_image text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id,
    s.salon_name,
    s.salon_code,
    s.city,
    s.address,
    s.phone,
    s.open_time,
    s.close_time,
    s.logo_url,
    coalesce((select round(avg(r.rating)::numeric, 1) from public.salon_reviews r where r.salon_id = s.id), 0) as avg_rating,
    (select count(*) from public.salon_reviews r where r.salon_id = s.id) as review_count,
    (select count(*) from public.salon_services sv where sv.salon_id = s.id) as service_count,
    coalesce((select min(sv.price) from public.salon_services sv where sv.salon_id = s.id), 0) as starting_price,
    coalesce(
      (select sv.image_url from public.salon_services sv where sv.salon_id = s.id and sv.image_url is not null and sv.image_url <> '' order by sv.popular desc, sv.created_at desc limit 1),
      s.logo_url
    ) as cover_image
  from public.salons s
  where s.status <> 'suspended'
    and (
      nullif(trim(coalesce(p_city, '')), '') is null
      or lower(s.city) like '%' || lower(trim(p_city)) || '%'
      or lower(s.address) like '%' || lower(trim(p_city)) || '%'
    )
    and (
      nullif(trim(coalesce(p_query, '')), '') is null
      or lower(s.salon_name) like '%' || lower(trim(p_query)) || '%'
      or lower(s.city) like '%' || lower(trim(p_query)) || '%'
      or lower(s.salon_code) like '%' || lower(trim(p_query)) || '%'
      or exists (
        select 1 from public.salon_services sv
        where sv.salon_id = s.id
          and (
            lower(sv.name) like '%' || lower(trim(p_query)) || '%'
            or lower(sv.category) like '%' || lower(trim(p_query)) || '%'
          )
      )
    )
  order by s.created_at desc;
$$;

create or replace function public.public_get_salon_detail(p_salon_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_services jsonb;
  v_stylists jsonb;
  v_reviews jsonb;
  v_booked_slots jsonb;
begin
  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
    and status <> 'suspended'
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon not found or temporarily paused.');
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.popular desc, t.category asc, t.name asc), '[]'::jsonb)
  into v_services
  from (
    select id, name, category, description, price, duration_min, image_url, popular
    from public.salon_services
    where salon_id = v_salon.id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.name asc), '[]'::jsonb)
  into v_stylists
  from (
    select id, name, speciality, shift, photo_url
    from public.stylists
    where salon_id = v_salon.id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
  into v_reviews
  from (
    select id, reviewer_name, rating, review_text, created_at
    from public.salon_reviews
    where salon_id = v_salon.id
    order by created_at desc
    limit 50
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
  into v_booked_slots
  from (
    select appointment_date, time_slot, stylist_id
    from public.salon_appointments
    where salon_id = v_salon.id
      and appointment_date >= current_date
      and status in ('confirmed', 'pending')
  ) t;

  return jsonb_build_object(
    'salon', jsonb_build_object(
      'id', v_salon.id,
      'salon_name', v_salon.salon_name,
      'salon_code', v_salon.salon_code,
      'city', v_salon.city,
      'address', v_salon.address,
      'phone', v_salon.phone,
      'open_time', v_salon.open_time,
      'close_time', v_salon.close_time,
      'logo_url', v_salon.logo_url
    ),
    'services', v_services,
    'stylists', v_stylists,
    'reviews', v_reviews,
    'booked_slots', v_booked_slots
  );
end;
$$;

create or replace function public.public_book_appointment(
  p_salon_code text,
  p_client_name text,
  p_client_phone text,
  p_service_ids uuid[],
  p_stylist_id uuid default null,
  p_date date default current_date,
  p_time_slot text default '11:30 AM',
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_clean_phone text;
  v_total_price numeric(10, 2);
  v_total_duration int;
  v_service_names text;
  v_service_count int;
  v_apt_id uuid;
  v_matched_client_id uuid;
  v_slot_taken boolean;
begin
  v_clean_phone := right(regexp_replace(coalesce(p_client_phone, ''), '\D', '', 'g'), 10);
  if length(trim(coalesce(p_client_name, ''))) < 2 then
    return jsonb_build_object('error', 'Please enter your full name.');
  end if;
  if length(v_clean_phone) < 10 then
    return jsonb_build_object('error', 'Please enter a valid 10-digit mobile number.');
  end if;
  if p_date < current_date then
    return jsonb_build_object('error', 'Please choose today or a future date.');
  end if;
  if p_service_ids is null or array_length(p_service_ids, 1) is null then
    return jsonb_build_object('error', 'Please select at least one service.');
  end if;

  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
    and status <> 'suspended'
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon not found or temporarily unavailable.');
  end if;

  -- Authoritative server-side price & duration calculation scoped to this salon
  select
    count(*),
    coalesce(sum(price), 0),
    coalesce(sum(duration_min), 45),
    string_agg(name, ', ' order by name)
  into v_service_count, v_total_price, v_total_duration, v_service_names
  from public.salon_services
  where salon_id = v_salon.id
    and id = any(p_service_ids);

  if v_service_count = 0 then
    return jsonb_build_object('error', 'Selected services do not belong to this salon.');
  end if;

  -- Prevent double-booking exact stylist+date+slot (or salon slot if stylist omitted)
  select exists (
    select 1 from public.salon_appointments a
    where a.salon_id = v_salon.id
      and a.appointment_date = p_date
      and a.time_slot = p_time_slot
      and a.status in ('confirmed', 'pending')
      and (
        (p_stylist_id is not null and a.stylist_id = p_stylist_id)
        or (p_stylist_id is null and a.stylist_id is null)
      )
  ) into v_slot_taken;

  if v_slot_taken then
    return jsonb_build_object('error', 'That time slot is already booked. Please choose another slot.');
  end if;

  select id into v_matched_client_id
  from public.clients
  where salon_id = v_salon.id
    and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_clean_phone
  limit 1;

  insert into public.salon_appointments (
    salon_id,
    client_id,
    client_name,
    client_phone,
    service_ids,
    service_names,
    stylist_id,
    appointment_date,
    time_slot,
    duration_min,
    total_price,
    status,
    payment_mode,
    notes,
    is_demo
  ) values (
    v_salon.id,
    v_matched_client_id,
    trim(p_client_name),
    v_clean_phone,
    to_jsonb(p_service_ids),
    v_service_names,
    p_stylist_id,
    p_date,
    p_time_slot,
    v_total_duration,
    v_total_price,
    'pending',
    'Pending',
    trim(coalesce(p_notes, '')),
    false
  )
  returning id into v_apt_id;

  -- Create real-time notification for the salon owner
  insert into public.salon_notifications (salon_id, title, message, type)
  values (
    v_salon.id,
    'New Online Booking',
    trim(p_client_name) || ' booked ' || v_service_names || ' for ' || to_char(p_date, 'DD/MM/YYYY') || ' at ' || p_time_slot || ' (₹' || round(v_total_price)::text || ').',
    'booking'
  );

  return jsonb_build_object(
    'booking_id', v_apt_id,
    'salon_name', v_salon.salon_name,
    'salon_phone', v_salon.phone,
    'service_names', v_service_names,
    'total_price', v_total_price,
    'duration_min', v_total_duration,
    'appointment_date', p_date,
    'time_slot', p_time_slot
  );
end;
$$;

create or replace function public.public_add_review(
  p_salon_code text,
  p_reviewer_name text,
  p_rating numeric,
  p_review_text text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_clamped_rating numeric(2, 1);
  v_review_id uuid;
begin
  if length(trim(coalesce(p_reviewer_name, ''))) < 2 then
    return jsonb_build_object('error', 'Please enter your name.');
  end if;
  if length(trim(coalesce(p_review_text, ''))) < 4 then
    return jsonb_build_object('error', 'Please write a short review.');
  end if;

  v_clamped_rating := least(5.0, greatest(1.0, round(coalesce(p_rating, 5)::numeric * 2) / 2));

  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
    and status <> 'suspended'
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon not found.');
  end if;

  insert into public.salon_reviews (salon_id, reviewer_name, rating, review_text, is_demo)
  values (v_salon.id, trim(p_reviewer_name), v_clamped_rating, trim(p_review_text), false)
  returning id into v_review_id;

  insert into public.salon_notifications (salon_id, title, message, type)
  values (
    v_salon.id,
    'New Customer Review (' || v_clamped_rating::text || '★)',
    trim(p_reviewer_name) || ' left a review: "' || left(trim(p_review_text), 100) || '"',
    'review'
  );

  return jsonb_build_object('review_id', v_review_id, 'rating', v_clamped_rating);
end;
$$;

grant execute on function public.public_list_salons(text, text) to anon, authenticated;
grant execute on function public.public_get_salon_detail(text) to anon, authenticated;
grant execute on function public.public_book_appointment(text, text, text, uuid[], uuid, date, text, text) to anon, authenticated;
grant execute on function public.public_add_review(text, text, numeric, text) to anon, authenticated;

-- Enable Realtime on notifications safely (ignore if already enabled)
do $$
begin
  alter publication supabase_realtime add table public.salon_notifications;
exception when duplicate_object or undefined_object then
  null;
end $$;

-- ----------------------------------------------------------------------------
-- 9. Experimental / Optional Feature Columns:
--    - Free Complimentary Access (subscription_required toggle)
--    - Per-Salon Customer UPI / QR Scanner Payments (global + per-salon flag)
-- ----------------------------------------------------------------------------
alter table public.salon_platform_settings
  add column if not exists feature_salon_payments boolean not null default true;

alter table public.salons
  add column if not exists subscription_required boolean not null default true;

alter table public.salons
  add column if not exists payment_feature_enabled boolean not null default false;

alter table public.salons
  add column if not exists payment_method_enabled boolean not null default false;

alter table public.salons
  add column if not exists upi_id text not null default '';

alter table public.salons
  add column if not exists payment_qr_url text;

alter table public.salons
  add column if not exists payment_note text not null default '';

-- Admin RPC: Toggle whether a salon requires a paid subscription (Free Access <-> Paid Sub)
create or replace function public.set_salon_subscription_required(
  p_salon_id uuid,
  p_required boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  update public.salons
  set
    subscription_required = p_required,
    status = case
      when not p_required and status <> 'suspended' then 'active'
      when p_required and status = 'active' and (plan_ends_at is null or plan_ends_at <= now()) then
        case when trial_ends_at > now() then 'trial' else 'expired' end
      else status
    end
  where id = p_salon_id;
end;
$$;

-- Admin RPC: Enable/disable optional customer UPI/QR payment feature for a specific salon
create or replace function public.set_salon_payment_feature(
  p_salon_id uuid,
  p_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  update public.salons
  set payment_feature_enabled = p_enabled
  where id = p_salon_id;
end;
$$;

-- Admin RPC: Global kill-switch for the experimental UPI/QR payments feature
create or replace function public.set_global_payment_feature(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  update public.salon_platform_settings
  set
    feature_salon_payments = p_enabled,
    updated_at = now()
  where id = 1;
end;
$$;

-- Update client_portal to return payment_info ONLY when global flag + admin flag + owner flag are ON
create or replace function public.client_portal(p_salon_code text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_client record;
  v_clean_phone text;
  v_stylist jsonb;
  v_package jsonb;
  v_payments jsonb;
  v_visits jsonb;
  v_appointments jsonb;
  v_global_pay boolean := false;
  v_payment_info jsonb := null;
begin
  v_clean_phone := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);

  if length(v_clean_phone) < 10 then
    return jsonb_build_object('error', 'Please enter a valid 10-digit mobile number.');
  end if;

  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon code not found. Check the 6-character code with your parlour.');
  end if;

  if v_salon.status = 'suspended' then
    return jsonb_build_object('error', 'This parlour portal is temporarily paused. Please contact the parlour directly.');
  end if;

  select * into v_client
  from public.clients
  where salon_id = v_salon.id
    and right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) = v_clean_phone
  order by created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('error', 'No client profile found for this phone number at ' || v_salon.salon_name || '.');
  end if;

  select coalesce(feature_salon_payments, false) into v_global_pay
  from public.salon_platform_settings where id = 1;

  if v_global_pay
     and coalesce(v_salon.payment_feature_enabled, false)
     and coalesce(v_salon.payment_method_enabled, false)
     and (nullif(trim(coalesce(v_salon.upi_id, '')), '') is not null or nullif(trim(coalesce(v_salon.payment_qr_url, '')), '') is not null) then
    v_payment_info := jsonb_build_object(
      'upi_id', trim(coalesce(v_salon.upi_id, '')),
      'qr_url', v_salon.payment_qr_url,
      'note', trim(coalesce(v_salon.payment_note, ''))
    );
  end if;

  select to_jsonb(t) into v_stylist
  from (
    select id, name, phone, speciality, shift, photo_url
    from public.stylists
    where id = v_client.stylist_id
  ) t;

  select to_jsonb(t) into v_package
  from (
    select id, name, category, description, duration_label, price, schedule
    from public.service_packages
    where id = v_client.package_id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.paid_at desc), '[]'::jsonb) into v_payments
  from (
    select id, receipt_no, plan, amount, mode, paid_at, valid_till
    from public.salon_payments
    where client_id = v_client.id
    order by paid_at desc
    limit 20
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.checked_in_at desc), '[]'::jsonb) into v_visits
  from (
    select id, service_note, checked_in_at
    from public.salon_visits
    where client_id = v_client.id
      and checked_in_at >= date_trunc('month', now())
    order by checked_in_at desc
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.appointment_date asc), '[]'::jsonb) into v_appointments
  from (
    select id, service_names, appointment_date, time_slot, duration_min, total_price, status
    from public.salon_appointments
    where salon_id = v_salon.id
      and (
        client_id = v_client.id
        or right(regexp_replace(coalesce(client_phone, ''), '\D', '', 'g'), 10) = v_clean_phone
      )
      and appointment_date >= (current_date - 7)
    order by appointment_date asc
    limit 10
  ) t;

  return jsonb_build_object(
    'salon', jsonb_build_object(
      'id', v_salon.id,
      'salon_name', v_salon.salon_name,
      'salon_code', v_salon.salon_code,
      'city', v_salon.city,
      'address', v_salon.address,
      'phone', v_salon.phone,
      'logo_url', v_salon.logo_url,
      'open_time', v_salon.open_time,
      'close_time', v_salon.close_time,
      'plan_prices', v_salon.plan_prices,
      'payment_info', v_payment_info
    ),
    'client', jsonb_build_object(
      'id', v_client.id,
      'name', v_client.name,
      'phone', v_client.phone,
      'gender', v_client.gender,
      'age', v_client.age,
      'skin_type', v_client.skin_type,
      'beauty_notes', v_client.beauty_notes,
      'plan', v_client.plan,
      'fee', v_client.fee,
      'start_date', v_client.start_date,
      'expiry_date', v_client.expiry_date,
      'photo_url', v_client.photo_url
    ),
    'stylist', v_stylist,
    'package', v_package,
    'payments', v_payments,
    'visits', v_visits,
    'appointments', v_appointments
  );
end;
$$;

-- Update public_get_salon_detail to include payment_info when enabled
create or replace function public.public_get_salon_detail(p_salon_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_salon record;
  v_services jsonb;
  v_stylists jsonb;
  v_reviews jsonb;
  v_booked_slots jsonb;
  v_global_pay boolean := false;
  v_payment_info jsonb := null;
begin
  select * into v_salon
  from public.salons
  where upper(salon_code) = upper(trim(coalesce(p_salon_code, '')))
    and status <> 'suspended'
  limit 1;

  if not found then
    return jsonb_build_object('error', 'Salon not found or temporarily paused.');
  end if;

  select coalesce(feature_salon_payments, false) into v_global_pay
  from public.salon_platform_settings where id = 1;

  if v_global_pay
     and coalesce(v_salon.payment_feature_enabled, false)
     and coalesce(v_salon.payment_method_enabled, false)
     and (nullif(trim(coalesce(v_salon.upi_id, '')), '') is not null or nullif(trim(coalesce(v_salon.payment_qr_url, '')), '') is not null) then
    v_payment_info := jsonb_build_object(
      'upi_id', trim(coalesce(v_salon.upi_id, '')),
      'qr_url', v_salon.payment_qr_url,
      'note', trim(coalesce(v_salon.payment_note, ''))
    );
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.popular desc, t.category asc, t.name asc), '[]'::jsonb)
  into v_services
  from (
    select id, name, category, description, price, duration_min, image_url, popular
    from public.salon_services
    where salon_id = v_salon.id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.name asc), '[]'::jsonb)
  into v_stylists
  from (
    select id, name, speciality, shift, photo_url
    from public.stylists
    where salon_id = v_salon.id
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
  into v_reviews
  from (
    select id, reviewer_name, rating, review_text, created_at
    from public.salon_reviews
    where salon_id = v_salon.id
    order by created_at desc
    limit 50
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
  into v_booked_slots
  from (
    select appointment_date, time_slot, stylist_id
    from public.salon_appointments
    where salon_id = v_salon.id
      and appointment_date >= current_date
      and status in ('confirmed', 'pending')
  ) t;

  return jsonb_build_object(
    'salon', jsonb_build_object(
      'id', v_salon.id,
      'salon_name', v_salon.salon_name,
      'salon_code', v_salon.salon_code,
      'city', v_salon.city,
      'address', v_salon.address,
      'phone', v_salon.phone,
      'open_time', v_salon.open_time,
      'close_time', v_salon.close_time,
      'logo_url', v_salon.logo_url,
      'payment_info', v_payment_info
    ),
    'services', v_services,
    'stylists', v_stylists,
    'reviews', v_reviews,
    'booked_slots', v_booked_slots
  );
end;
$$;

grant execute on function public.set_salon_subscription_required(uuid, boolean) to authenticated;
grant execute on function public.set_salon_payment_feature(uuid, boolean) to authenticated;
grant execute on function public.set_global_payment_feature(boolean) to authenticated;

-- ----------------------------------------------------------------------------
-- 10. Super Admin Website CMS (brand logo, favicon, hero, gallery, Instagram,
--     real Google/Justdial reviews, SaaS pricing copy, section visibility)
-- ----------------------------------------------------------------------------
alter table public.salon_platform_settings
  add column if not exists site_cms jsonb not null default '{}'::jsonb;

create or replace function public.update_site_cms(p_cms jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  insert into public.salon_platform_settings (id, platform_name, support_phone, support_email, site_cms, updated_at)
  values (1, 'ParlourDesk', '9029378234', 'admin@parlourdesk.in', coalesce(p_cms, '{}'::jsonb), now())
  on conflict (id) do update
    set
      site_cms = excluded.site_cms,
      updated_at = now();
end;
$$;

grant execute on function public.update_site_cms(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- 11. Super Admin Audit Log (append-only trail of sensitive admin actions)
-- ----------------------------------------------------------------------------
create table if not exists public.salon_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  target_type text not null default 'system',
  target_id text,
  target_label text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_salon_admin_audit_created_at
  on public.salon_admin_audit_logs (created_at desc);

alter table public.salon_admin_audit_logs enable row level security;

drop policy if exists "audit_logs_admin_select" on public.salon_admin_audit_logs;
create policy "audit_logs_admin_select" on public.salon_admin_audit_logs
  for select using (public.is_salon_super_admin());

drop policy if exists "audit_logs_admin_insert" on public.salon_admin_audit_logs;
create policy "audit_logs_admin_insert" on public.salon_admin_audit_logs
  for insert with check (public.is_salon_super_admin());

-- No UPDATE or DELETE policies: audit logs are strictly append-only.

create or replace function public.log_admin_action(
  p_action text,
  p_target_type text default 'system',
  p_target_id text default null,
  p_target_label text default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if not public.is_salon_super_admin() then
    raise exception 'Unauthorized: Super Admin access required.';
  end if;

  v_email := lower(coalesce(auth.jwt() ->> 'email', 'unknown'));

  insert into public.salon_admin_audit_logs (
    actor_email, action, target_type, target_id, target_label, details
  )
  values (
    v_email,
    coalesce(nullif(trim(p_action), ''), 'unknown'),
    coalesce(nullif(trim(p_target_type), ''), 'system'),
    p_target_id,
    p_target_label,
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

grant execute on function public.log_admin_action(text, text, text, text, jsonb) to authenticated;

-- Done! Reload schema cache so PostgREST sees new tables & RPCs right away.
notify pgrst, 'reload schema';
