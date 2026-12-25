begin;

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
  telegram_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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
  add column if not exists telegram_id text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists fix_profiles_telegram_id_unique
  on public.profiles (telegram_id)
  where telegram_id is not null and telegram_id <> '';

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  category text not null default '',
  name text not null default '',
  title text,
  description text not null default '',
  phone text not null default '',
  address text not null default '',
  city text not null default '',
  location jsonb not null default '{}'::jsonb,
  latitude double precision not null default 0,
  longitude double precision not null default 0,
  lat double precision,
  lng double precision,
  place_id text,
  map_url text not null default '',
  price_uzs bigint not null default 0,
  price_per_unit bigint,
  price_per_hour bigint,
  unit text not null default '',
  unit_type text,
  image_url text not null default '',
  images jsonb not null default '[]'::jsonb,
  amenities jsonb not null default '[]'::jsonb,
  working_hours jsonb not null default '{}'::jsonb,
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
  is_active boolean not null default true,
  is_verified boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade,
  add column if not exists category text not null default '',
  add column if not exists name text not null default '',
  add column if not exists title text,
  add column if not exists description text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists city text not null default '',
  add column if not exists location jsonb not null default '{}'::jsonb,
  add column if not exists latitude double precision not null default 0,
  add column if not exists longitude double precision not null default 0,
  add column if not exists lat double precision,
  add column if not exists lng double precision,
  add column if not exists place_id text,
  add column if not exists map_url text not null default '',
  add column if not exists price_uzs bigint not null default 0,
  add column if not exists price_per_unit bigint,
  add column if not exists price_per_hour bigint,
  add column if not exists unit text not null default '',
  add column if not exists unit_type text,
  add column if not exists image_url text not null default '',
  add column if not exists images jsonb not null default '[]'::jsonb,
  add column if not exists amenities jsonb not null default '[]'::jsonb,
  add column if not exists working_hours jsonb not null default '{}'::jsonb,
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
  add column if not exists is_active boolean not null default true,
  add column if not exists is_verified boolean not null default false,
  add column if not exists is_featured boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.spots (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null default '',
  description text not null default '',
  price_per_hour bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.spots
  add column if not exists business_id uuid references public.businesses (id) on delete cascade,
  add column if not exists name text not null default '',
  add column if not exists description text not null default '',
  add column if not exists price_per_hour bigint not null default 0,
  add column if not exists is_active boolean not null default true,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  spot_id uuid references public.spots (id) on delete set null,
  user_id uuid references public.profiles (id) on delete cascade,
  customer_id uuid references public.profiles (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  customer_name text not null default '',
  customer_phone text not null default '',
  summary text not null default '',
  summary_lines jsonb not null default '[]'::jsonb,
  booking_date date not null default current_date,
  booking_time time not null default localtime,
  start_time time,
  duration_or_days numeric not null default 1,
  guests_count integer not null default 1,
  selected_options jsonb not null default '[]'::jsonb,
  notes text not null default '',
  amount_uzs bigint not null default 0,
  total_price bigint,
  payment_method text not null default 'cash',
  payment_receipt_url text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings
  add column if not exists spot_id uuid references public.spots (id) on delete set null,
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists customer_id uuid references public.profiles (id) on delete cascade,
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade,
  add column if not exists customer_name text not null default '',
  add column if not exists customer_phone text not null default '',
  add column if not exists summary text not null default '',
  add column if not exists summary_lines jsonb not null default '[]'::jsonb,
  add column if not exists booking_date date default current_date,
  add column if not exists booking_time time default localtime,
  add column if not exists start_time time,
  add column if not exists duration_or_days numeric not null default 1,
  add column if not exists guests_count integer not null default 1,
  add column if not exists selected_options jsonb not null default '[]'::jsonb,
  add column if not exists notes text not null default '',
  add column if not exists amount_uzs bigint not null default 0,
  add column if not exists total_price bigint,
  add column if not exists payment_method text not null default 'cash',
  add column if not exists payment_receipt_url text,
  add column if not exists status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  venue_id uuid references public.businesses (id) on delete set null,
  message_type text not null default 'text',
  content text not null default '',
  media_url text,
  audio_duration integer,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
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

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.reviews
  add column if not exists business_id uuid references public.businesses (id) on delete cascade,
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists rating integer,
  add column if not exists comment text not null default '',
  add column if not exists status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.ad_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null default '',
  subtitle text not null default '',
  image_url text not null default '',
  target_url text not null default '',
  tier text not null default 'hero_banner',
  duration_days integer not null default 7,
  price_uzs bigint not null default 0,
  contact_phone text not null default '',
  status text not null default 'pending',
  is_active boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.ad_requests
  add column if not exists user_id uuid references public.profiles (id) on delete cascade,
  add column if not exists business_id uuid references public.businesses (id) on delete cascade,
  add column if not exists title text not null default '',
  add column if not exists subtitle text not null default '',
  add column if not exists image_url text not null default '',
  add column if not exists target_url text not null default '',
  add column if not exists tier text not null default 'hero_banner',
  add column if not exists duration_days integer not null default 7,
  add column if not exists price_uzs bigint not null default 0,
  add column if not exists contact_phone text not null default '',
  add column if not exists status text not null default 'pending',
  add column if not exists is_active boolean not null default false,
  add column if not exists expires_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.telegram_login_sessions (
  token text primary key,
  telegram_id text,
  full_name text not null default '',
  username text not null default '',
  avatar_url text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  processing_at timestamptz,
  auth_token_hash text,
  auth_email text
);

alter table public.telegram_login_sessions
  add column if not exists telegram_id text,
  add column if not exists full_name text not null default '',
  add column if not exists username text not null default '',
  add column if not exists avatar_url text not null default '',
  add column if not exists status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists expires_at timestamptz not null default (now() + interval '5 minutes'),
  add column if not exists processing_at timestamptz,
  add column if not exists auth_token_hash text,
  add column if not exists auth_email text;

create table if not exists public.business_payment_details (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  payment_card text not null default '',
  card_number text not null default '',
  card_holder text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.business_payment_details
  add column if not exists payment_card text not null default '',
  add column if not exists card_number text not null default '',
  add column if not exists card_holder text not null default '',
  add column if not exists updated_at timestamptz not null default now();

create or replace view public.public_profiles
with (security_barrier = true)
as
select id, first_name, last_name, full_name, phone, avatar_url
from public.profiles
where (select auth.uid()) is not null;

revoke all on public.public_profiles from anon, public;
grant select on public.public_profiles to authenticated;

create or replace function public.fix_all_permissions_account_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and not p.is_banned
  );
$$;

create or replace function public.fix_all_permissions_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'super_admin'
  );
$$;

revoke all on function public.fix_all_permissions_account_active() from public;
revoke all on function public.fix_all_permissions_is_admin() from public;
grant execute on function public.fix_all_permissions_account_active() to authenticated;
grant execute on function public.fix_all_permissions_is_admin() to authenticated;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles', 'businesses', 'spots', 'bookings', 'messages',
        'reviews', 'ad_requests', 'telegram_login_sessions',
        'business_payment_details'
      )
  loop
    execute format('drop policy if exists %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.spots enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.ad_requests enable row level security;
alter table public.telegram_login_sessions enable row level security;
alter table public.business_payment_details enable row level security;

create policy fix_profiles_select_self_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()));
create policy fix_profiles_insert_self on public.profiles
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and role = 'customer'
    and not is_banned
  );
create policy fix_profiles_update_self_or_admin on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()))
  with check (id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()));

create policy fix_businesses_read_public_or_owner on public.businesses
  for select to anon, authenticated
  using (
    (is_active and business_listing)
    or owner_id = (select auth.uid())
    or (select public.fix_all_permissions_is_admin())
  );
create policy fix_businesses_insert_owner on public.businesses
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select public.fix_all_permissions_account_active())
  );
create policy fix_businesses_update_owner_or_admin on public.businesses
  for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()))
  with check (owner_id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()));
create policy fix_businesses_delete_owner_or_admin on public.businesses
  for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()));

create policy fix_spots_read_public_or_owner on public.spots
  for select to anon, authenticated
  using (
    is_active and exists (
      select 1 from public.businesses b
      where b.id = spots.business_id and b.is_active and b.business_listing
    )
    or exists (
      select 1 from public.businesses b
      where b.id = spots.business_id and b.owner_id = (select auth.uid())
    )
    or (select public.fix_all_permissions_is_admin())
  );
create policy fix_spots_owner_manage on public.spots
  for all to authenticated
  using (
    exists (select 1 from public.businesses b where b.id = spots.business_id and b.owner_id = (select auth.uid()))
    or (select public.fix_all_permissions_is_admin())
  )
  with check (
    exists (select 1 from public.businesses b where b.id = spots.business_id and b.owner_id = (select auth.uid()))
    or (select public.fix_all_permissions_is_admin())
  );

create policy fix_bookings_read_participants on public.bookings
  for select to authenticated
  using (
    coalesce(user_id, customer_id) = (select auth.uid())
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.businesses b
      where b.id = bookings.business_id and b.owner_id = (select auth.uid())
    )
    or (select public.fix_all_permissions_is_admin())
  );
create policy fix_bookings_insert_customer on public.bookings
  for insert to authenticated
  with check (
    coalesce(user_id, customer_id) = (select auth.uid())
    and status = 'pending'
    and (select public.fix_all_permissions_account_active())
    and exists (
      select 1 from public.businesses b
      where b.id = bookings.business_id
        and b.owner_id = bookings.owner_id
        and b.is_active and b.business_listing
    )
  );
create policy fix_bookings_update_owner_or_admin on public.bookings
  for update to authenticated
  using (
    (
      owner_id = (select auth.uid())
      or exists (
        select 1 from public.businesses b
        where b.id = bookings.business_id and b.owner_id = (select auth.uid())
      )
      or (select public.fix_all_permissions_is_admin())
    )
    and status = 'pending'
  )
  with check (
    (
      owner_id = (select auth.uid())
      or exists (
        select 1 from public.businesses b
        where b.id = bookings.business_id and b.owner_id = (select auth.uid())
      )
      or (select public.fix_all_permissions_is_admin())
    )
    and status in ('accepted', 'confirmed', 'rejected', 'cancelled')
  );
create policy fix_bookings_cancel_own on public.bookings
  for update to authenticated
  using (coalesce(user_id, customer_id) = (select auth.uid()) and status = 'pending')
  with check (coalesce(user_id, customer_id) = (select auth.uid()) and status = 'cancelled');

create policy fix_messages_read_participants on public.messages
  for select to authenticated
  using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));
create policy fix_messages_insert_sender on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and receiver_id <> (select auth.uid())
    and (select public.fix_all_permissions_account_active())
  );
create policy fix_messages_receiver_read on public.messages
  for update to authenticated
  using (receiver_id = (select auth.uid()) and not is_read)
  with check (receiver_id = (select auth.uid()) and is_read);

create policy fix_reviews_read_approved on public.reviews
  for select to anon, authenticated
  using (
    status = 'approved'
    or user_id = (select auth.uid())
    or (select public.fix_all_permissions_is_admin())
  );
create policy fix_reviews_insert_self on public.reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and rating between 1 and 5
    and (select public.fix_all_permissions_account_active())
  );
create policy fix_reviews_admin_update on public.reviews
  for update to authenticated
  using ((select public.fix_all_permissions_is_admin()))
  with check ((select public.fix_all_permissions_is_admin()));

create policy fix_ad_requests_read_owner_or_admin on public.ad_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.fix_all_permissions_is_admin()));
create policy fix_ad_requests_insert_self on public.ad_requests
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and not is_active
    and (select public.fix_all_permissions_account_active())
  );
create policy fix_ad_requests_admin_update on public.ad_requests
  for update to authenticated
  using ((select public.fix_all_permissions_is_admin()))
  with check ((select public.fix_all_permissions_is_admin()));

create policy fix_payment_details_owner_or_admin on public.business_payment_details
  for all to authenticated
  using (
    (select public.fix_all_permissions_is_admin())
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
  )
  with check (
    (select public.fix_all_permissions_is_admin())
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = (select auth.uid())
    )
  );

grant usage on schema public to anon, authenticated;

revoke all on public.profiles, public.businesses, public.spots, public.bookings,
  public.messages, public.reviews, public.ad_requests,
  public.telegram_login_sessions, public.business_payment_details
  from anon, authenticated;

grant select on public.businesses, public.spots, public.reviews to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.businesses, public.spots to authenticated;
grant select, insert on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;
grant select, insert on public.messages to authenticated;
grant update (is_read) on public.messages to authenticated;
grant select, insert, update on public.reviews to authenticated;
grant select, insert, update on public.ad_requests to authenticated;
grant all on public.telegram_login_sessions to service_role;
grant select, insert, update, delete on public.business_payment_details to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('businesses', 'businesses', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('business-images', 'business-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('chat-media', 'chat-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        coalesce(qual, '') || coalesce(with_check, '')
      ) ~ '(businesses|business-images|avatars|receipts)'
  loop
    execute format('drop policy if exists %I on storage.objects', policy_row.policyname);
  end loop;
end;
$$;

create policy fix_booknow_public_image_read on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('businesses', 'business-images', 'avatars', 'chat-media'));
create policy fix_booknow_owner_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('businesses', 'business-images', 'avatars', 'receipts', 'chat-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.fix_all_permissions_account_active())
  );
create policy fix_booknow_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('businesses', 'business-images', 'avatars', 'receipts', 'chat-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('businesses', 'business-images', 'avatars', 'receipts', 'chat-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy fix_booknow_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('businesses', 'business-images', 'avatars', 'receipts', 'chat-media')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy fix_booknow_receipt_read_owner on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
