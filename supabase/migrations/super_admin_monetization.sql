create extension if not exists pgcrypto;

alter table public.businesses
  add column if not exists is_verified boolean not null default false,
  add column if not exists is_featured boolean not null default false;

alter table public.profiles
  add column if not exists is_banned boolean not null default false;

create table if not exists public.ad_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  subtitle text not null default '',
  image_url text not null,
  target_url text not null default '',
  tier text not null check (tier in ('hero_banner', 'vip_top')),
  price_uzs bigint not null check (price_uzs >= 0),
  duration_days integer not null check (duration_days between 1 and 365),
  payment_status text not null default 'pending_telegram'
    check (payment_status in ('pending_telegram', 'paid', 'rejected')),
  telegram_invoice_id text,
  created_at timestamptz not null default now()
);

create index if not exists ad_orders_owner_created_idx
  on public.ad_orders (owner_id, created_at desc);
create index if not exists ad_orders_status_created_idx
  on public.ad_orders (payment_status, created_at desc);

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  ad_order_id uuid unique references public.ad_orders (id) on delete set null,
  business_id uuid references public.businesses (id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  target_url text not null default '',
  tier text not null check (tier in ('hero_banner', 'vip_top')),
  price_uzs bigint not null default 0 check (price_uzs >= 0),
  duration_days integer not null default 7 check (duration_days between 1 and 365),
  payment_status text not null default 'paid'
    check (payment_status in ('pending_telegram', 'paid', 'rejected')),
  telegram_invoice_id text,
  is_active boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ads_active_tier_expiry_idx
  on public.ads (tier, expires_at)
  where is_active and payment_status = 'paid';

create table if not exists public.category_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_name text not null check (length(trim(business_name)) between 1 and 120),
  requested_category_name text not null
    check (length(trim(requested_category_name)) between 1 and 80),
  description text not null default '',
  phone text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists category_requests_status_created_idx
  on public.category_requests (status, created_at desc);
create index if not exists category_requests_user_created_idx
  on public.category_requests (user_id, created_at desc);

create table if not exists public.platform_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  image_url text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ad-media',
  'ad-media',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into public.platform_categories (name, image_url)
values
  ('Football Fields', 'https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1000&q=85'),
  ('Tea Houses', 'https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=1000&q=85'),
  ('Restaurants', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1000&q=85'),
  ('Cafes', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1000&q=85'),
  ('Auto Services', 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1000&q=85'),
  ('Barbershops', 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1000&q=85'),
  ('Hotels', 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85'),
  ('Cinemas', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1000&q=85'),
  ('SPA & Wellness', 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=85'),
  ('Tennis Courts', 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1000&q=85'),
  ('Swimming Pools', 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1000&q=85'),
  ('Conference Rooms', 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85'),
  ('Gaming Rooms', 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=1000&q=85')
on conflict (name) do nothing;

create or replace function public.is_account_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and not is_banned
  );
$$;

create or replace function public.get_super_admin_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_super_admin()) then
    raise exception 'Super admin access required';
  end if;

  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'businesses', (select count(*) from public.businesses),
    'bookings', (select count(*) from public.bookings),
    'revenue', (select coalesce(sum(amount_uzs), 0) from public.bookings where status = 'accepted'),
    'pendingAds', (select count(*) from public.ad_orders where payment_status = 'pending_telegram'),
    'pendingCategories', (select count(*) from public.category_requests where status = 'pending')
  );
end;
$$;

create or replace function public.promote_super_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Run this function from the Supabase SQL editor';
  end if;
  if coalesce(trim(target_email), '') = '' then
    raise exception 'An administrator email is required';
  end if;

  perform set_config('request.jwt.claim.role', 'supabase_admin', true);
  update public.profiles
  set role = 'super_admin'
  where lower(email) = lower(trim(target_email));

  if not found then
    raise exception 'No profile found for that email; sign in once before promoting the account';
  end if;
end;
$$;

create or replace function public.create_ad_order(
  requested_business_id uuid,
  ad_title text,
  ad_subtitle text,
  ad_image_url text,
  ad_target_url text,
  ad_tier text,
  ad_duration_days integer
)
returns public.ad_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_order public.ad_orders;
  trusted_price bigint;
begin
  if (select auth.uid()) is null or not (select public.is_account_active()) then
    raise exception 'Sign in with an active account to create an advertisement order';
  end if;
  if ad_tier not in ('hero_banner', 'vip_top') then
    raise exception 'Invalid advertisement tier';
  end if;

  trusted_price := case ad_duration_days
    when 7 then 10000
    when 30 then 40000
    when 365 then 520000
    else null
  end;
  if trusted_price is null then
    raise exception 'Invalid advertisement duration';
  end if;
  if not exists (
    select 1
    from public.businesses b
    where b.id = requested_business_id
      and b.owner_id = (select auth.uid())
  ) then
    raise exception 'Business ownership could not be verified';
  end if;
  if length(trim(ad_title)) not between 1 and 120
    or length(trim(ad_image_url)) < 1
    or length(trim(coalesce(ad_subtitle, ''))) > 300
  then
    raise exception 'Invalid advertisement details';
  end if;

  insert into public.ad_orders (
    business_id, owner_id, title, subtitle, image_url, target_url,
    tier, price_uzs, duration_days, payment_status
  )
  values (
    requested_business_id, (select auth.uid()), trim(ad_title),
    coalesce(trim(ad_subtitle), ''), trim(ad_image_url),
    coalesce(trim(ad_target_url), ''), ad_tier, trusted_price,
    ad_duration_days, 'pending_telegram'
  )
  returning * into created_order;

  return created_order;
end;
$$;

drop policy if exists "Public can view advertisement images" on storage.objects;
create policy "Public can view advertisement images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'ad-media');
drop policy if exists "Business owners upload advertisement images" on storage.objects;
create policy "Business owners upload advertisement images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ad-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_account_active())
    and exists (
      select 1
      from public.businesses b
      where b.id::text = (storage.foldername(name))[2]
        and b.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Business owners delete advertisement images" on storage.objects;
create policy "Business owners delete advertisement images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'ad-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_account_active())
  );

create or replace function public.guard_profile_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_banned is distinct from old.is_banned
    and not (select public.is_super_admin())
    and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin')
  then
    raise exception 'Only a super admin can change account access';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_admin_fields_guard on public.profiles;
create trigger profiles_admin_fields_guard
  before update on public.profiles
  for each row execute function public.guard_profile_admin_fields();

-- Promote the configured production super administrator.
-- This runs automatically when this migration is applied after the account
-- has signed in at least once and a public.profiles row exists.
do $$
begin
  perform set_config('request.jwt.claim.role', 'supabase_admin', true);
  update public.profiles
  set role = 'super_admin'
  where lower(email) = lower('davronovbobur431@gmail.com');
end;
$$;

create or replace function public.set_profile_banned(target_user_id uuid, should_ban boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_super_admin()) then
    raise exception 'Only a super admin can change account access';
  end if;
  if target_user_id = (select auth.uid()) then
    raise exception 'The super administrator cannot ban this account';
  end if;
  if not exists (select 1 from public.profiles where id = target_user_id) then
    raise exception 'User not found';
  end if;

  update public.profiles
  set is_banned = coalesce(should_ban, false)
  where id = target_user_id;
end;
$$;

revoke all on function public.set_profile_banned(uuid, boolean) from public;
grant execute on function public.set_profile_banned(uuid, boolean) to authenticated;

drop trigger if exists ads_updated_at on public.ads;
create trigger ads_updated_at
  before update on public.ads
  for each row execute function public.set_updated_at();

create or replace function public.approve_ad_order(order_id uuid)
returns public.ads
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.ad_orders;
  ad_row public.ads;
begin
  if coalesce(auth.role(), '') not in ('service_role', 'supabase_admin')
    and not (select public.is_super_admin())
  then
    raise exception 'Super admin access required';
  end if;

  select * into order_row
  from public.ad_orders
  where id = order_id
  for update;

  if not found then
    raise exception 'Advertisement order not found';
  end if;
  if order_row.payment_status = 'rejected' then
    raise exception 'Rejected advertisement orders cannot be activated';
  end if;
  if order_row.payment_status = 'paid' then
    select * into ad_row
    from public.ads
    where ad_order_id = order_row.id;
    if found then
      return ad_row;
    end if;
  end if;

  update public.ad_orders
  set payment_status = 'paid'
  where id = order_row.id;

  insert into public.ads (
    ad_order_id, business_id, title, subtitle, image_url, target_url,
    tier, price_uzs, duration_days, payment_status, telegram_invoice_id,
    is_active, expires_at
  )
  values (
    order_row.id, order_row.business_id, order_row.title, order_row.subtitle,
    order_row.image_url, order_row.target_url, order_row.tier,
    order_row.price_uzs, order_row.duration_days, 'paid',
    order_row.telegram_invoice_id, true,
    now() + make_interval(days => order_row.duration_days)
  )
  on conflict (ad_order_id) do update
  set payment_status = 'paid',
      is_active = true,
      expires_at = now() + make_interval(days => excluded.duration_days),
      updated_at = now()
  returning * into ad_row;

  return ad_row;
end;
$$;

create or replace function public.review_category_request(
  request_id uuid,
  decision text,
  note text default ''
)
returns public.category_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.category_requests;
begin
  if not (select public.is_super_admin()) then
    raise exception 'Super admin access required';
  end if;
  if decision not in ('approved', 'rejected') then
    raise exception 'Invalid category request decision';
  end if;

  select * into request_row
  from public.category_requests
  where id = request_id
  for update;
  if not found then
    raise exception 'Category request not found';
  end if;

  if decision = 'approved' then
    insert into public.platform_categories (name, image_url)
    values (
      trim(request_row.requested_category_name),
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=85'
    )
    on conflict (name) do update set is_active = true;
  end if;

  update public.category_requests
  set status = decision,
      admin_note = coalesce(note, ''),
      reviewed_at = now()
  where id = request_row.id
  returning * into request_row;

  return request_row;
end;
$$;

alter table public.ads enable row level security;
alter table public.ad_orders enable row level security;
alter table public.category_requests enable row level security;
alter table public.platform_categories enable row level security;

drop policy if exists "Public can read active paid ads" on public.ads;
create policy "Public can read active paid ads"
  on public.ads for select to anon, authenticated
  using (
    is_active
    and payment_status = 'paid'
    and (expires_at is null or expires_at > now())
  );
drop policy if exists "Super admins manage ads" on public.ads;
create policy "Super admins manage ads"
  on public.ads for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Owners read their ad orders" on public.ad_orders;
create policy "Owners read their ad orders"
  on public.ad_orders for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()));
drop policy if exists "Owners create pending ad orders" on public.ad_orders;
create policy "Owners create pending ad orders"
  on public.ad_orders for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and payment_status = 'pending_telegram'
    and exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Super admins review ad orders" on public.ad_orders;
create policy "Super admins review ad orders"
  on public.ad_orders for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Users read own category requests" on public.category_requests;
create policy "Users read own category requests"
  on public.category_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));
drop policy if exists "Business owners submit category requests" on public.category_requests;
create policy "Business owners submit category requests"
  on public.category_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.businesses b where b.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Super admins review category requests" on public.category_requests;
create policy "Super admins review category requests"
  on public.category_requests for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Public can read active platform categories" on public.platform_categories;
create policy "Public can read active platform categories"
  on public.platform_categories for select to anon, authenticated
  using (is_active);
drop policy if exists "Super admins manage platform categories" on public.platform_categories;
create policy "Super admins manage platform categories"
  on public.platform_categories for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Owners can create their businesses" on public.businesses;
create policy "Owners can create their businesses"
  on public.businesses for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
    and exists (
      select 1
      from public.platform_categories c
      where c.name = businesses.category
        and c.is_active
    )
  );

grant select on public.ads, public.platform_categories to anon, authenticated;
grant select, insert, update, delete on public.ads, public.platform_categories to authenticated;
grant select, insert, update on public.ad_orders, public.category_requests to authenticated;
revoke insert on public.ad_orders from authenticated;
revoke execute on function public.create_ad_order(uuid, text, text, text, text, text, integer) from public, anon;
revoke execute on function public.approve_ad_order(uuid) from public, anon;
revoke execute on function public.review_category_request(uuid, text, text) from public, anon;
revoke execute on function public.get_super_admin_metrics() from public, anon;
revoke execute on function public.promote_super_admin(text) from public, anon, authenticated;
grant execute on function public.create_ad_order(uuid, text, text, text, text, text, integer) to authenticated;
grant execute on function public.approve_ad_order(uuid) to authenticated;
grant execute on function public.approve_ad_order(uuid) to service_role;
grant execute on function public.review_category_request(uuid, text, text) to authenticated;
grant execute on function public.get_super_admin_metrics() to authenticated;
grant execute on function public.promote_super_admin(text) to postgres, supabase_admin;

drop policy if exists "Active accounts only" on public.profiles;
create policy "Active accounts only"
  on public.profiles as restrictive for all to authenticated
  using (
    (select public.is_account_active())
    or id = (select auth.uid())
  )
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.businesses;
create policy "Active accounts only"
  on public.businesses as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.bookings;
create policy "Active accounts only"
  on public.bookings as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.section_requests;
create policy "Active accounts only"
  on public.section_requests as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.ads;
create policy "Active accounts only"
  on public.ads as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.ad_orders;
create policy "Active accounts only"
  on public.ad_orders as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.category_requests;
create policy "Active accounts only"
  on public.category_requests as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));
drop policy if exists "Active accounts only" on public.platform_categories;
create policy "Active accounts only"
  on public.platform_categories as restrictive for all to authenticated
  using ((select public.is_account_active()))
  with check ((select public.is_account_active()));

do $$
begin
  if to_regclass('public.messages') is not null then
    execute 'drop policy if exists "Active accounts only" on public.messages';
    execute 'create policy "Active accounts only" on public.messages as restrictive for all to authenticated using ((select public.is_account_active())) with check ((select public.is_account_active()))';
  end if;
end;
$$;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['ads', 'ad_orders', 'category_requests', 'platform_categories', 'businesses', 'bookings', 'profiles']
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;

-- After setting VITE_SUPER_ADMIN_EMAIL in the app environment, promote that account
-- once in the Supabase SQL editor:
-- select public.promote_super_admin('SIZNING_GMAIL@gmail.com');
