-- BOOKNOW complete backend schema and policies.
-- Apply once from Supabase SQL Editor. Re-running is safe.
-- RLS stays enabled; access is scoped to the signed-in user, business owner,
-- or the configured super administrator.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  avatar_url text not null default '',
  role text not null default 'customer',
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_check check (role in ('customer', 'venue_owner', 'super_admin'))
);

alter table public.profiles
  add column if not exists first_name text not null default '',
  add column if not exists last_name text not null default '',
  add column if not exists full_name text not null default '',
  add column if not exists email text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists avatar_url text not null default '',
  add column if not exists role text not null default 'customer',
  add column if not exists is_banned boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists profiles_phone_unique
  on public.profiles (phone) where phone <> '';

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  category text not null,
  name text not null default '',
  description text not null default '',
  phone text not null default '',
  address text not null default '',
  location jsonb not null default '{}'::jsonb,
  latitude double precision not null default 0,
  longitude double precision not null default 0,
  place_id text,
  map_url text not null default '',
  price_uzs bigint not null default 0 check (price_uzs >= 0),
  unit text not null default '',
  image_url text not null default '',
  rating numeric(2, 1) not null default 0,
  distance numeric(8, 2) not null default 0,
  outdoor boolean not null default false,
  available_today boolean not null default true,
  configuration jsonb not null default '{}'::jsonb,
  pricing jsonb not null default '{}'::jsonb,
  additional_services jsonb not null default '[]'::jsonb,
  primary_offers jsonb not null default '[]'::jsonb,
  open_time time not null default '09:00',
  close_time time not null default '18:00',
  business_listing boolean not null default true,
  status text not null default 'approved',
  is_verified boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade,
  add column if not exists category text not null default '',
  add column if not exists name text not null default '',
  add column if not exists description text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists location jsonb not null default '{}'::jsonb,
  add column if not exists latitude double precision not null default 0,
  add column if not exists longitude double precision not null default 0,
  add column if not exists place_id text,
  add column if not exists map_url text not null default '',
  add column if not exists price_uzs bigint not null default 0,
  add column if not exists unit text not null default '',
  add column if not exists image_url text not null default '',
  add column if not exists rating numeric(2, 1) not null default 0,
  add column if not exists distance numeric(8, 2) not null default 0,
  add column if not exists outdoor boolean not null default false,
  add column if not exists available_today boolean not null default true,
  add column if not exists configuration jsonb not null default '{}'::jsonb,
  add column if not exists pricing jsonb not null default '{}'::jsonb,
  add column if not exists additional_services jsonb not null default '[]'::jsonb,
  add column if not exists primary_offers jsonb not null default '[]'::jsonb,
  add column if not exists open_time time not null default '09:00',
  add column if not exists close_time time not null default '18:00',
  add column if not exists business_listing boolean not null default true,
  add column if not exists status text not null default 'approved',
  add column if not exists is_verified boolean not null default false,
  add column if not exists is_featured boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Keep requested legacy/API naming usable without exposing payment credentials.
alter table public.businesses
  add column if not exists title text,
  add column if not exists city text not null default '',
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists price_per_unit bigint,
  add column if not exists unit_type text,
  add column if not exists working_hours jsonb not null default '{}'::jsonb,
  add column if not exists images jsonb not null default '[]'::jsonb,
  add column if not exists amenities jsonb not null default '[]'::jsonb,
  add column if not exists is_active boolean;

update public.businesses set is_active = business_listing where is_active is null;
alter table public.businesses alter column is_active set default true;
alter table public.businesses alter column is_active set not null;
alter table public.businesses alter column is_active set default null;
alter table public.businesses alter column business_listing set default null;

create index if not exists businesses_public_category_idx
  on public.businesses (category, created_at desc)
  where business_listing and image_url <> '';
create index if not exists businesses_owner_idx on public.businesses (owner_id);

create or replace function public.sync_business_aliases()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.name is distinct from old.name then
    new.title := new.name;
  elsif tg_op = 'UPDATE' and new.title is distinct from old.title then
    new.name := new.title;
  else
    new.title := coalesce(nullif(new.title, ''), new.name);
    new.name := coalesce(nullif(new.name, ''), new.title, '');
  end if;
  if tg_op = 'UPDATE' and new.latitude is distinct from old.latitude then
    new.lat := new.latitude;
  elsif tg_op = 'UPDATE' and new.lat is distinct from old.lat then
    new.latitude := new.lat;
  else
    new.lat := coalesce(new.lat, new.latitude);
    new.latitude := coalesce(new.latitude, new.lat, 0);
  end if;
  if tg_op = 'UPDATE' and new.longitude is distinct from old.longitude then
    new.lng := new.longitude;
  elsif tg_op = 'UPDATE' and new.lng is distinct from old.lng then
    new.longitude := new.lng;
  else
    new.lng := coalesce(new.lng, new.longitude);
    new.longitude := coalesce(new.longitude, new.lng, 0);
  end if;
  if tg_op = 'UPDATE' and new.price_uzs is distinct from old.price_uzs then
    new.price_per_unit := new.price_uzs;
  elsif tg_op = 'UPDATE' and new.price_per_unit is distinct from old.price_per_unit then
    new.price_uzs := new.price_per_unit;
  else
    new.price_per_unit := coalesce(new.price_per_unit, new.price_uzs);
    new.price_uzs := coalesce(new.price_uzs, new.price_per_unit, 0);
  end if;
  if tg_op = 'UPDATE' and new.unit is distinct from old.unit then
    new.unit_type := new.unit;
  elsif tg_op = 'UPDATE' and new.unit_type is distinct from old.unit_type then
    new.unit := new.unit_type;
  else
    new.unit_type := coalesce(nullif(new.unit_type, ''), new.unit);
    new.unit := coalesce(nullif(new.unit, ''), new.unit_type, '');
  end if;
  if tg_op = 'UPDATE' and new.business_listing is distinct from old.business_listing then
    new.is_active := new.business_listing;
  elsif tg_op = 'UPDATE' and new.is_active is distinct from old.is_active then
    new.business_listing := new.is_active;
  elsif tg_op = 'INSERT' then
    if new.is_active is null and new.business_listing is null then
      new.is_active := true;
      new.business_listing := true;
    elsif new.is_active is null then
      new.is_active := new.business_listing;
    elsif new.business_listing is null then
      new.business_listing := new.is_active;
    elsif new.business_listing is distinct from new.is_active then
      raise exception 'Business active flags must match';
    end if;
  end if;
  if new.working_hours = '{}'::jsonb then
    new.working_hours := jsonb_build_object('open', new.open_time, 'close', new.close_time);
  end if;
  if new.images = '[]'::jsonb and coalesce(new.image_url, '') <> '' then
    new.images := jsonb_build_array(new.image_url);
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_sync_aliases on public.businesses;
create trigger businesses_sync_aliases before insert or update on public.businesses
  for each row execute function public.sync_business_aliases();

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid references public.profiles (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  customer_name text not null default '',
  customer_phone text not null default '',
  summary text not null default '',
  summary_lines jsonb not null default '[]'::jsonb,
  booking_date date not null,
  booking_time time not null,
  notes text not null default '',
  amount_uzs bigint not null default 0 check (amount_uzs >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'confirmed', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings
  add column if not exists customer_id uuid references public.profiles (id) on delete cascade,
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade,
  add column if not exists customer_name text not null default '',
  add column if not exists customer_phone text not null default '',
  add column if not exists summary text not null default '',
  add column if not exists summary_lines jsonb not null default '[]'::jsonb,
  add column if not exists booking_date date,
  add column if not exists booking_time time,
  add column if not exists notes text not null default '',
  add column if not exists amount_uzs bigint not null default 0,
  add column if not exists status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists duration_or_days numeric not null default 1,
  add column if not exists guests_count integer not null default 1,
  add column if not exists selected_options jsonb not null default '[]'::jsonb,
  add column if not exists total_price bigint,
  add column if not exists payment_method text not null default 'cash',
  add column if not exists payment_receipt_url text,
  add column if not exists start_time time;

do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.bookings'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.bookings drop constraint %I', constraint_row.conname);
  end loop;
end;
$$;
alter table public.bookings
  add constraint bookings_status_check
  check (status in ('pending', 'accepted', 'confirmed', 'rejected', 'cancelled'));

update public.bookings b
set user_id = coalesce(b.user_id, b.customer_id),
    customer_id = coalesce(b.customer_id, b.user_id),
    owner_id = coalesce(b.owner_id, business.owner_id),
    start_time = coalesce(b.start_time, b.booking_time),
    total_price = coalesce(b.total_price, b.amount_uzs),
    payment_method = coalesce(nullif(b.payment_method, ''), 'cash')
from public.businesses business
where business.id = b.business_id;

create index if not exists bookings_customer_idx
  on public.bookings (coalesce(user_id, customer_id), created_at desc);
create index if not exists bookings_owner_idx on public.bookings (owner_id, created_at desc);
create index if not exists bookings_business_status_idx
  on public.bookings (business_id, status, booking_date, booking_time);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  venue_id uuid references public.businesses (id) on delete set null,
  message_type text not null default 'text'
    check (message_type in ('text', 'image', 'voice')),
  content text not null default '',
  media_url text,
  audio_duration integer,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_no_self_chat check (sender_id <> receiver_id)
);

alter table public.messages
  add column if not exists business_id uuid references public.businesses (id) on delete set null,
  add column if not exists venue_id uuid references public.businesses (id) on delete set null,
  add column if not exists message_type text not null default 'text',
  add column if not exists content text not null default '',
  add column if not exists media_url text,
  add column if not exists audio_duration integer,
  add column if not exists is_read boolean not null default false,
  add column if not exists created_at timestamptz not null default now();

update public.messages
set business_id = coalesce(business_id, venue_id),
    venue_id = coalesce(venue_id, business_id)
where business_id is null or venue_id is null;

create index if not exists messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index if not exists messages_receiver_created_idx on public.messages (receiver_id, created_at desc);

create table if not exists public.telegram_identities (
  telegram_user_id text primary key,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  username text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.telegram_login_challenges (
  auth_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists telegram_login_challenges_expiry_idx
  on public.telegram_login_challenges (expires_at);

create table if not exists public.ad_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  target_url text not null default '',
  tier text not null check (tier in ('hero_banner', 'vip_top')),
  price_uzs bigint not null default 0 check (price_uzs >= 0),
  duration_days integer not null default 7 check (duration_days between 1 and 365),
  payment_status text not null default 'pending_telegram'
    check (payment_status in ('pending_telegram', 'paid', 'rejected')),
  telegram_invoice_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  ad_request_id uuid unique,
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

alter table public.ads
  add column if not exists ad_request_id uuid,
  add column if not exists updated_at timestamptz not null default now();
create unique index if not exists ads_ad_request_id_unique
  on public.ads (ad_request_id);
create index if not exists ads_active_tier_expiry_idx
  on public.ads (tier, expires_at) where is_active and payment_status = 'paid';

create table if not exists public.ad_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  target_url text not null default '',
  tier text not null check (tier in ('hero_banner', 'vip_top')),
  duration_days integer not null check (duration_days in (7, 30, 365)),
  price_uzs bigint not null default 0 check (price_uzs >= 0),
  contact_phone text not null default '',
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  is_active boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.ad_requests
  drop constraint if exists ad_requests_duration_days_check;
alter table public.ad_requests
  add constraint ad_requests_duration_days_check
  check (duration_days in (3, 7, 15, 30, 365));

create index if not exists ad_requests_status_created_idx
  on public.ad_requests (status, created_at desc);

create table if not exists public.category_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_name text not null,
  requested_category_name text not null,
  description text not null default '',
  phone text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.platform_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  image_url text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.business_payment_details (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  card_number text not null default '',
  card_holder text not null default '',
  updated_at timestamptz not null default now()
);

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'super_admin'
      and exists (
        select 1 from auth.users u
        where u.id = p.id and u.email = 'davronovbobur431@gmail.com'
      )
  );
$$;

drop function if exists public.get_support_admin_id(text);

create function public.get_support_admin_id(p_email text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'first_name', p.first_name,
    'last_name', p.last_name,
    'full_name', p.full_name,
    'phone', p.phone,
    'avatar_url', p.avatar_url,
    'role', p.role
  )
  from public.profiles p
  where p.role = 'super_admin'
  order by case
    when p_email is not null and lower(p.email) = lower(p_email) then 0
    else 1
  end, p.created_at
  limit 1;
$$;

create or replace function public.is_super_admin_user(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = target_user_id
      and p.role = 'super_admin'
      and u.email = 'davronovbobur431@gmail.com'
  );
$$;

create or replace function public.is_account_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (
        not p.is_banned
        or (
          p.role = 'super_admin'
          and exists (
            select 1 from auth.users u
            where u.id = p.id and u.email = 'davronovbobur431@gmail.com'
          )
        )
      )
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.sync_message_business_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.business_id := coalesce(new.business_id, new.venue_id);
  new.venue_id := coalesce(new.venue_id, new.business_id);
  return new;
end;
$$;

drop trigger if exists messages_sync_business_id on public.messages;
create trigger messages_sync_business_id before insert or update on public.messages
  for each row execute function public.sync_message_business_id();

drop function if exists public.create_ad_request(uuid, text, text, text, text, text, integer, text);

create or replace function public.create_ad_request(
  requested_business_id uuid,
  ad_title text,
  ad_subtitle text,
  ad_image_url text,
  ad_target_url text,
  ad_tier text,
  ad_duration_days integer,
  contact_phone text,
  support_admin_user_id uuid
)
returns public.ad_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.ad_requests;
  trusted_price bigint;
  selected_business_name text;
begin
  if (select auth.uid()) is null or not (select public.is_account_active()) then
    raise exception 'Sign in with an active account to request an advertisement';
  end if;
  if ad_tier not in ('hero_banner', 'vip_top') then raise exception 'Invalid advertisement tier'; end if;
  trusted_price := case ad_duration_days
    when 3 then 5000
    when 7 then 10000
    when 15 then 20000
    when 30 then 40000
    when 365 then 520000
    else null
  end;
  if trusted_price is null then raise exception 'Invalid advertisement duration'; end if;
  if not exists (
    select 1 from public.businesses b
    where b.id = requested_business_id and b.owner_id = (select auth.uid())
  ) then raise exception 'Business ownership could not be verified'; end if;
  if support_admin_user_id is null
    or support_admin_user_id = (select auth.uid())
    or not (select public.is_super_admin_user(support_admin_user_id))
  then raise exception 'A valid Super Admin support account is required'; end if;
  if length(trim(ad_title)) not between 1 and 120
    or length(trim(ad_subtitle)) > 300
    or length(trim(ad_image_url)) not between 1 and 2048
    or length(trim(coalesce(ad_target_url, ''))) > 2048
    or length(trim(coalesce(contact_phone, ''))) not between 7 and 32
  then raise exception 'Invalid advertisement details'; end if;
  select coalesce(nullif(b.name, ''), nullif(b.title, ''), 'Biznes')
    into selected_business_name
    from public.businesses b
    where b.id = requested_business_id;
  insert into public.ad_requests (
    user_id, business_id, title, subtitle, image_url, target_url, tier,
    duration_days, price_uzs, contact_phone
  ) values (
    (select auth.uid()), requested_business_id, trim(ad_title),
    coalesce(trim(ad_subtitle), ''), trim(ad_image_url),
    coalesce(trim(ad_target_url), ''), ad_tier, ad_duration_days,
    trusted_price, trim(contact_phone)
  ) returning * into request_row;
  insert into public.messages (
    sender_id, receiver_id, business_id, message_type, content
  ) values (
    (select auth.uid()),
    support_admin_user_id,
    requested_business_id,
    'text',
    concat_ws(E'\n',
     'Yangi reklama arizasi',
     'Ariza ID: ' || request_row.id::text,
     'Joy: ' || selected_business_name,
     'Sarlavha: ' || trim(ad_title),
     'Tavsif: ' || coalesce(nullif(trim(ad_subtitle), ''), 'Kiritilmagan'),
     'Reklama turi: ' || case ad_tier when 'hero_banner' then 'Bosh sahifa Banner' else 'VIP Top joy' end,
     'Muddati: ' || ad_duration_days || ' kun',
     'Banner rasmi: ' || trim(ad_image_url),
     'Maqsad manzili: ' || coalesce(nullif(trim(ad_target_url), ''), '/booking/' || requested_business_id::text),
     'Aloqa telefoni: ' || trim(contact_phone)
    )
  );
  return request_row;
end;
$$;

create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_banned is distinct from old.is_banned
    and not (select public.is_super_admin())
    and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin', 'postgres')
  then
    raise exception 'Only a super admin can change account ban status';
  end if;
  if new.role is distinct from old.role
    and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin', 'postgres')
    and not (
      new.role = 'venue_owner'
      and exists (select 1 from public.businesses b where b.owner_id = old.id)
    )
    and not (
      new.role = 'super_admin'
      and exists (
        select 1 from auth.users u
        where u.id = old.id and u.email = 'davronovbobur431@gmail.com'
      )
    )
    and not (
      old.role = 'super_admin'
      and new.role = 'customer'
      and exists (
        select 1 from auth.users u
        where u.id = old.id and u.email <> 'davronovbobur431@gmail.com'
      )
    )
  then
    raise exception 'Profile role cannot be changed by this account';
  end if;
  return new;
end;
$$;

create or replace function public.on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  resolved_name text := coalesce(metadata ->> 'full_name', '');
begin
  insert into public.profiles as existing_profile (
    id, first_name, last_name, full_name, email, phone, avatar_url, role
  )
  values (
    new.id,
    coalesce(metadata ->> 'first_name', ''),
    coalesce(metadata ->> 'last_name', ''),
    resolved_name,
    coalesce(new.email, ''),
    coalesce(new.phone, metadata ->> 'phone', ''),
    coalesce(metadata ->> 'avatar_url', ''),
    case when coalesce(new.email, '') = 'davronovbobur431@gmail.com'
      then 'super_admin' else 'customer' end
  )
  on conflict (id) do update set
    email = excluded.email,
    role = case
      when coalesce(new.email, '') = 'davronovbobur431@gmail.com' then 'super_admin'
      when existing_profile.role = 'super_admin' then 'customer'
      else existing_profile.role
    end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.on_auth_user_created();

drop trigger if exists auth_user_profile_created on auth.users;
drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.on_auth_user_created();

drop trigger if exists profiles_role_guard on public.profiles;
create trigger profiles_role_guard before update on public.profiles
  for each row execute function public.guard_profile_role();
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
drop trigger if exists businesses_updated_at on public.businesses;
create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();
drop trigger if exists bookings_updated_at on public.bookings;
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();
drop trigger if exists ads_updated_at on public.ads;
create trigger ads_updated_at before update on public.ads
  for each row execute function public.set_updated_at();

create or replace function public.guard_business_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (new.is_verified or new.is_featured)
      and not (select public.is_super_admin())
      and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin', 'postgres')
    then
      raise exception 'Only a super admin can verify or feature a business';
    end if;
    return new;
  end if;
  if (new.is_verified is distinct from old.is_verified
      or new.is_featured is distinct from old.is_featured
      or new.is_active is distinct from old.is_active
      or new.business_listing is distinct from old.business_listing)
    and not (select public.is_super_admin())
    and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin', 'postgres')
  then
    raise exception 'Only a super admin can change business approval or activation';
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_admin_fields_guard on public.businesses;
create trigger businesses_admin_fields_guard before insert or update on public.businesses
  for each row execute function public.guard_business_admin_fields();

create or replace function public.sync_booking_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.start_time := coalesce(new.start_time, new.booking_time);
  new.booking_time := coalesce(new.booking_time, new.start_time);
  new.user_id := coalesce(new.user_id, new.customer_id, (select auth.uid()));
  new.customer_id := coalesce(new.customer_id, new.user_id);
  if new.owner_id is null then
    select b.owner_id into new.owner_id from public.businesses b where b.id = new.business_id;
  end if;
  new.total_price := coalesce(new.total_price, new.amount_uzs, 0);
  new.amount_uzs := coalesce(new.amount_uzs, new.total_price, 0);
  new.payment_method := coalesce(nullif(new.payment_method, ''), 'cash');
  return new;
end;
$$;

drop trigger if exists bookings_sync_identity on public.bookings;
create trigger bookings_sync_identity before insert or update on public.bookings
  for each row execute function public.sync_booking_identity();

create or replace function public.prevent_duplicate_booking_slot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('pending', 'accepted', 'confirmed') then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(new.business_id::text),
      pg_catalog.hashtext(new.booking_date::text || ' ' || new.booking_time::text)
    );
    if exists (
      select 1 from public.bookings existing
      where existing.business_id = new.business_id
        and existing.booking_date = new.booking_date
        and existing.booking_time = new.booking_time
        and existing.status in ('pending', 'accepted', 'confirmed')
        and existing.id is distinct from new.id
    ) then
      raise exception using errcode = '23505', message = 'BOOKING_SLOT_UNAVAILABLE';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_prevent_duplicate_slot on public.bookings;
create trigger bookings_prevent_duplicate_slot
  before insert or update of business_id, booking_date, booking_time, status
  on public.bookings for each row execute function public.prevent_duplicate_booking_slot();

create or replace function public.get_booked_slots(p_business_id uuid, p_date date)
returns table (booking_time time)
language sql
stable
security definer
set search_path = ''
as $$
  select b.booking_time
  from public.bookings b
  join public.businesses v on v.id = b.business_id
  where b.business_id = p_business_id
    and b.booking_date = p_date
    and b.status in ('pending', 'accepted', 'confirmed')
    and (v.business_listing or v.owner_id = (select auth.uid()))
  order by b.booking_time;
$$;

create or replace function public.ensure_user_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_id uuid := (select auth.uid());
  auth_row auth.users;
  metadata jsonb;
begin
  if current_id is null then raise exception 'Authentication is required'; end if;
  select * into auth_row from auth.users where id = current_id;
  if not found then raise exception 'Authenticated user was not found'; end if;
  metadata := coalesce(auth_row.raw_user_meta_data, '{}'::jsonb);
  insert into public.profiles as existing_profile (id, first_name, last_name, full_name, email, phone, avatar_url, role)
  values (
    auth_row.id,
    coalesce(metadata ->> 'first_name', ''),
    coalesce(metadata ->> 'last_name', ''),
    coalesce(metadata ->> 'full_name', ''),
    coalesce(auth_row.email, ''),
    coalesce(auth_row.phone, metadata ->> 'phone', ''),
    coalesce(metadata ->> 'avatar_url', ''),
    case when coalesce(auth_row.email, '') = 'davronovbobur431@gmail.com'
      then 'super_admin' else 'customer' end
  )
  on conflict (id) do update set
    email = excluded.email,
    role = case
      when coalesce(auth_row.email, '') = 'davronovbobur431@gmail.com' then 'super_admin'
      when existing_profile.role = 'super_admin' then 'customer'
      else existing_profile.role
    end;
end;
$$;

update public.profiles p
set role = 'super_admin'
from auth.users u
where u.id = p.id and u.email = 'davronovbobur431@gmail.com';

create or replace function public.set_profile_banned(target_user_id uuid, should_ban boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_super_admin()) then raise exception 'Super admin access required'; end if;
  if target_user_id = (select auth.uid()) then raise exception 'Cannot ban the active administrator'; end if;
  update public.profiles set is_banned = coalesce(should_ban, false) where id = target_user_id;
  if not found then raise exception 'User not found'; end if;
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
  if ad_tier not in ('hero_banner', 'vip_top') then raise exception 'Invalid advertisement tier'; end if;
  trusted_price := case ad_duration_days when 7 then 10000 when 30 then 40000 when 365 then 520000 else null end;
  if trusted_price is null then raise exception 'Invalid advertisement duration'; end if;
  if not exists (
    select 1 from public.businesses b
    where b.id = requested_business_id and b.owner_id = (select auth.uid())
  ) then raise exception 'Business ownership could not be verified'; end if;
  if length(trim(ad_title)) not between 1 and 120 or length(trim(ad_image_url)) < 1 then
    raise exception 'Invalid advertisement details';
  end if;
  insert into public.ad_orders (
    business_id, owner_id, title, subtitle, image_url, target_url, tier,
    price_uzs, duration_days, payment_status
  ) values (
    requested_business_id, (select auth.uid()), trim(ad_title),
    coalesce(trim(ad_subtitle), ''), trim(ad_image_url), coalesce(trim(ad_target_url), ''),
    ad_tier, trusted_price, ad_duration_days, 'pending_telegram'
  ) returning * into created_order;
  return created_order;
end;
$$;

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
  if not (select public.is_super_admin()) then raise exception 'Super admin access required'; end if;
  select * into order_row from public.ad_orders where id = order_id for update;
  if not found then raise exception 'Advertisement order not found'; end if;
  update public.ad_orders set payment_status = 'paid' where id = order_id;
  insert into public.ads (
    ad_order_id, business_id, title, subtitle, image_url, target_url, tier,
    price_uzs, duration_days, payment_status, telegram_invoice_id, is_active, expires_at
  ) values (
    order_row.id, order_row.business_id, order_row.title, order_row.subtitle,
    order_row.image_url, order_row.target_url, order_row.tier, order_row.price_uzs,
    order_row.duration_days, 'paid', order_row.telegram_invoice_id, true,
    now() + make_interval(days => order_row.duration_days)
  )
  on conflict (ad_order_id) do update set
    payment_status = 'paid', is_active = true,
    expires_at = now() + make_interval(days => excluded.duration_days)
  returning * into ad_row;
  return ad_row;
end;
$$;

create or replace function public.review_ad_request(request_id uuid, decision text)
returns public.ad_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.ad_requests;
begin
  if not (select public.is_super_admin()) then raise exception 'Super admin access required'; end if;
  if decision not in ('active', 'rejected', 'deleted') then raise exception 'Invalid advertisement decision'; end if;
  select * into request_row from public.ad_requests where id = request_id for update;
  if not found then raise exception 'Advertisement request not found'; end if;
  if decision = 'deleted' then
    delete from public.ads where ad_request_id = request_row.id;
    delete from public.ad_requests where id = request_row.id;
    return request_row;
  end if;
  update public.ad_requests
  set status = decision, is_active = decision = 'active',
      reviewed_at = now(),
      expires_at = case when decision = 'active' then now() + make_interval(days => duration_days) else null end
  where id = request_id returning * into request_row;
  if decision = 'active' then
    insert into public.ads (
        ad_request_id, business_id, title, subtitle, image_url, target_url, tier,
      price_uzs, duration_days, payment_status, is_active, expires_at
    ) values (
        request_row.id, request_row.business_id, request_row.title, request_row.subtitle,
      request_row.image_url, request_row.target_url, request_row.tier,
      request_row.price_uzs, request_row.duration_days, 'paid', true, request_row.expires_at
      )
      on conflict (ad_request_id) do update set
        title = excluded.title,
        subtitle = excluded.subtitle,
        image_url = excluded.image_url,
        target_url = excluded.target_url,
        tier = excluded.tier,
        price_uzs = excluded.price_uzs,
        duration_days = excluded.duration_days,
        payment_status = 'paid',
        is_active = true,
        expires_at = excluded.expires_at;
  else
    update public.ads set is_active = false where ad_request_id = request_row.id;
  end if;
  return request_row;
end;
$$;

create or replace function public.get_super_admin_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_super_admin()) then raise exception 'Super admin access required'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'businesses', (select count(*) from public.businesses),
    'bookings', (select count(*) from public.bookings),
    'revenue', (select coalesce(sum(amount_uzs), 0) from public.bookings where status in ('accepted', 'confirmed')),
    'pendingAds', (select count(*) from public.ad_orders where payment_status = 'pending_telegram')
      + (select count(*) from public.ad_requests where status = 'pending'),
    'pendingCategories', (select count(*) from public.category_requests where status = 'pending')
  );
end;
$$;

create or replace function public.review_category_request(request_id uuid, decision text, note text default '')
returns public.category_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.category_requests;
begin
  if not (select public.is_super_admin()) then raise exception 'Super admin access required'; end if;
  if decision not in ('approved', 'rejected') then raise exception 'Invalid category decision'; end if;
  update public.category_requests
  set status = decision, admin_note = coalesce(note, ''), reviewed_at = now()
  where id = request_id returning * into request_row;
  if not found then raise exception 'Category request not found'; end if;
  if decision = 'approved' then
    insert into public.platform_categories (name)
    values (request_row.requested_category_name)
    on conflict (name) do update set is_active = true;
  end if;
  return request_row;
end;
$$;

create or replace view public.public_profiles
with (security_barrier = true)
as
select id, first_name, last_name, full_name, phone, avatar_url
from public.profiles
where (select auth.uid()) is not null;

-- Remove existing permissive policies on the app tables before defining the
-- intended least-privilege policy set below.
do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles', 'businesses', 'bookings', 'messages', 'ads',
        'ad_orders', 'ad_requests', 'category_requests', 'platform_categories',
        'business_payment_details', 'telegram_identities', 'telegram_login_challenges'
      )
  loop
    execute format('drop policy if exists %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.ads enable row level security;
alter table public.ad_orders enable row level security;
alter table public.ad_requests enable row level security;
alter table public.category_requests enable row level security;
alter table public.platform_categories enable row level security;
alter table public.business_payment_details enable row level security;
alter table public.telegram_identities enable row level security;
alter table public.telegram_login_challenges enable row level security;

create policy profile_read_self_or_admin on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()));
create policy profile_insert_self on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');
create policy profile_update_self_or_admin on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()))
  with check (id = (select auth.uid()) or (select public.is_super_admin()));

create policy businesses_public_or_owner_read on public.businesses for select to anon, authenticated
  using (
    (business_listing and is_active)
    or owner_id = (select auth.uid())
    or (select public.is_super_admin())
  );
create policy businesses_insert_self on public.businesses for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.is_account_active()));
create policy businesses_update_owner_or_admin on public.businesses for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_super_admin()));
create policy businesses_delete_owner_or_admin on public.businesses for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()));

create policy bookings_read_participants_or_admin on public.bookings for select to authenticated
  using (
    coalesce(user_id, customer_id) = (select auth.uid())
    or owner_id = (select auth.uid())
    or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid()))
    or (select public.is_super_admin())
  );
create policy bookings_insert_customer on public.bookings for insert to authenticated
  with check (
    coalesce(user_id, customer_id) = (select auth.uid())
    and status = 'pending'
    and (select public.is_account_active())
    and exists (
      select 1 from public.businesses b
      where b.id = bookings.business_id
        and b.owner_id = bookings.owner_id
        and b.business_listing and b.is_active
    )
  );
create policy bookings_update_owner_or_admin on public.bookings for update to authenticated
  using (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and status = 'pending'
  )
  with check (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and status in ('accepted', 'confirmed', 'rejected', 'cancelled')
  );
create policy bookings_cancel_own_pending on public.bookings for update to authenticated
  using (coalesce(user_id, customer_id) = (select auth.uid()) and status = 'pending')
  with check (coalesce(user_id, customer_id) = (select auth.uid()) and status = 'cancelled');

create policy messages_read_participants on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));
create policy messages_insert_sender on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid()) and receiver_id <> (select auth.uid())
    and (select public.is_account_active())
    and (
      business_id is null
      or (select public.is_super_admin())
      or public.is_super_admin_user(sender_id)
      or public.is_super_admin_user(receiver_id)
      or exists (
        select 1 from public.businesses b
        where b.id = business_id and b.business_listing
          and b.owner_id in (sender_id, receiver_id)
      )
    )
  );
create policy messages_receiver_marks_read on public.messages for update to authenticated
  using (receiver_id = (select auth.uid()) and not is_read)
  with check (receiver_id = (select auth.uid()) and is_read);

create policy ads_public_active_read on public.ads for select to anon, authenticated
  using (is_active and payment_status = 'paid' and (expires_at is null or expires_at > now()));
create policy ads_admin_manage on public.ads for all to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy ad_orders_owner_or_admin_read on public.ad_orders for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()));
create policy ad_orders_admin_update on public.ad_orders for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy ad_requests_owner_or_admin_read on public.ad_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));
create policy ad_requests_admin_manage on public.ad_requests for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy category_requests_owner_or_admin_read on public.category_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));
create policy category_requests_insert_self on public.category_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and (select public.is_account_active()));
create policy category_requests_admin_update on public.category_requests for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy categories_public_read on public.platform_categories for select to anon, authenticated
  using (is_active or (select public.is_super_admin()));
create policy categories_admin_manage on public.platform_categories for all to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy payment_details_owner_or_admin on public.business_payment_details for all to authenticated
  using (
    (select public.is_super_admin())
    or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid()))
  )
  with check (
    (select public.is_super_admin())
    or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid()))
  );

grant usage on schema public to anon, authenticated;
grant select on public.businesses, public.ads, public.platform_categories to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.businesses to authenticated;
grant select, insert, update on public.bookings to authenticated;
revoke update on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;
grant select, insert on public.messages to authenticated;
revoke update, delete on public.messages from anon, authenticated;
grant update (is_read) on public.messages to authenticated;
grant select on public.ad_orders to authenticated;
grant update (payment_status) on public.ad_orders to authenticated;
grant select on public.ad_requests, public.category_requests to authenticated;
grant insert on public.category_requests to authenticated;
grant update on public.category_requests to authenticated;
grant select, insert, update, delete on public.platform_categories to authenticated;
grant select, insert, update, delete on public.ads to authenticated;
grant select, insert, update, delete on public.business_payment_details to authenticated;
grant select on public.public_profiles to authenticated;
revoke all on public.telegram_identities, public.telegram_login_challenges from anon, authenticated;
grant all on public.telegram_identities, public.telegram_login_challenges to service_role;

revoke all on function public.ensure_user_profile() from public;
grant execute on function public.ensure_user_profile() to authenticated;
revoke all on function public.get_support_admin_id(text) from public;
grant execute on function public.get_support_admin_id(text) to authenticated;
revoke all on function public.is_super_admin_user(uuid) from public;
grant execute on function public.is_super_admin_user(uuid) to authenticated;
revoke all on function public.get_booked_slots(uuid, date) from public;
grant execute on function public.get_booked_slots(uuid, date) to anon, authenticated;
revoke all on function public.set_profile_banned(uuid, boolean) from public;
grant execute on function public.set_profile_banned(uuid, boolean) to authenticated;
revoke all on function public.create_ad_order(uuid, text, text, text, text, text, integer) from public;
grant execute on function public.create_ad_order(uuid, text, text, text, text, text, integer) to authenticated;
revoke all on function public.create_ad_request(uuid, text, text, text, text, text, integer, text, uuid) from public;
grant execute on function public.create_ad_request(uuid, text, text, text, text, text, integer, text, uuid) to authenticated;
revoke all on function public.approve_ad_order(uuid) from public;
grant execute on function public.approve_ad_order(uuid) to authenticated;
revoke all on function public.review_ad_request(uuid, text) from public;
grant execute on function public.review_ad_request(uuid, text) to authenticated;
revoke all on function public.review_category_request(uuid, text, text) from public;
grant execute on function public.review_category_request(uuid, text, text) to authenticated;
revoke all on function public.get_super_admin_metrics() from public;
grant execute on function public.get_super_admin_metrics() to authenticated;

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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('venue-images', 'venue-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('business-images', 'business-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('chat-media', 'chat-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/webm', 'audio/ogg', 'audio/mp4']),
  ('ad-banners', 'ad-banners', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('ad-media', 'ad-media', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "BookNow public media read" on storage.objects;
create policy "BookNow public media read" on storage.objects for select to anon, authenticated
  using (bucket_id in ('venue-images', 'business-images', 'chat-media', 'ad-banners', 'ad-media'));
drop policy if exists "BookNow venue owner upload" on storage.objects;
create policy "BookNow venue owner upload" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('venue-images', 'business-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_account_active())
  );
drop policy if exists "BookNow venue owner update" on storage.objects;
create policy "BookNow venue owner update" on storage.objects for update to authenticated
  using (
    bucket_id in ('venue-images', 'business-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('venue-images', 'business-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "BookNow venue owner delete" on storage.objects;
create policy "BookNow venue owner delete" on storage.objects for delete to authenticated
  using (
    bucket_id in ('venue-images', 'business-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "BookNow chat upload" on storage.objects;
create policy "BookNow chat upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_account_active())
  );
drop policy if exists "BookNow chat delete" on storage.objects;
create policy "BookNow chat delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "BookNow ad upload" on storage.objects;
create policy "BookNow ad upload" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('ad-banners', 'ad-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_account_active())
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[2] and b.owner_id = (select auth.uid())
    )
  );
drop policy if exists "BookNow ad delete" on storage.objects;
create policy "BookNow ad delete" on storage.objects for delete to authenticated
  using (
    bucket_id in ('ad-banners', 'ad-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['messages', 'bookings', 'businesses', 'ads', 'ad_requests', 'category_requests', 'profiles']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;

notify pgrst, 'reload schema';
