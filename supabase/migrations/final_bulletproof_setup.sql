create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  avatar_url text not null default '',
  role text not null default 'customer'
    check (role in ('customer', 'venue_owner', 'super_admin')),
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
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists profiles_phone_unique
  on public.profiles (phone)
  where phone <> '';

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  category text not null,
  name text not null check (length(trim(name)) between 1 and 100),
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
  close_time time not null default '22:00',
  business_listing boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses
  add column if not exists owner_id uuid,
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
  add column if not exists close_time time not null default '22:00',
  add column if not exists business_listing boolean not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists businesses_public_category_idx
  on public.businesses (category, created_at desc)
  where business_listing = true;
create index if not exists businesses_owner_idx on public.businesses (owner_id);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  customer_name text not null default '',
  customer_phone text not null default '',
  summary text not null default '',
  summary_lines jsonb not null default '[]'::jsonb,
  booking_date date not null default current_date,
  booking_time time not null default '09:00',
  notes text not null default '',
  amount_uzs bigint not null default 0 check (amount_uzs >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  payment_method text not null default 'on_site',
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings
  add column if not exists user_id uuid,
  add column if not exists owner_id uuid,
  add column if not exists customer_name text not null default '',
  add column if not exists customer_phone text not null default '',
  add column if not exists summary text not null default '',
  add column if not exists summary_lines jsonb not null default '[]'::jsonb,
  add column if not exists booking_date date not null default current_date,
  add column if not exists booking_time time not null default '09:00',
  add column if not exists notes text not null default '',
  add column if not exists amount_uzs bigint not null default 0,
  add column if not exists status text not null default 'pending',
  add column if not exists payment_method text not null default 'on_site',
  add column if not exists receipt_path text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.bookings b
set user_id = coalesce(b.user_id, b.customer_id),
    owner_id = coalesce(b.owner_id, businesses.owner_id)
from public.businesses
where businesses.id = b.business_id
  and (b.user_id is null or b.owner_id is null);

create index if not exists bookings_customer_idx
  on public.bookings (customer_id, created_at desc);
create index if not exists bookings_user_idx
  on public.bookings (user_id, created_at desc);
create index if not exists bookings_owner_idx
  on public.bookings (owner_id, created_at desc);
create index if not exists bookings_business_status_idx
  on public.bookings (business_id, status, booking_date, booking_time);

create table if not exists public.section_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  section_name text not null,
  description text not null,
  requested_functions text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.section_requests
  add column if not exists user_id uuid,
  add column if not exists section_name text not null default '',
  add column if not exists description text not null default '',
  add column if not exists requested_functions text not null default '',
  add column if not exists status text not null default 'pending',
  add column if not exists admin_note text not null default '',
  add column if not exists reviewed_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create index if not exists section_requests_status_idx
  on public.section_requests (status, created_at desc);
create index if not exists section_requests_user_idx
  on public.section_requests (user_id, created_at desc);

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

create or replace function public.is_super_admin()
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
      and role = 'super_admin'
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

create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
    and coalesce(auth.role(), '') not in ('service_role', 'supabase_admin')
    and not (
      new.role = 'venue_owner'
      and exists (
        select 1
        from public.businesses
        where owner_id = old.id
      )
    )
  then
    raise exception 'Profile role cannot be changed by this account';
  end if;
  return new;
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  name_value text := coalesce(metadata ->> 'full_name', '');
begin
  insert into public.profiles (id, first_name, last_name, full_name, email, phone)
  values (
    new.id,
    coalesce(metadata ->> 'first_name', ''),
    coalesce(metadata ->> 'last_name', ''),
    name_value,
    coalesce(new.email, ''),
    coalesce(new.phone, metadata ->> 'phone', '')
  )
  on conflict (id) do update
  set email = case
        when public.profiles.email = '' then excluded.email
        else public.profiles.email
      end,
      phone = case
        when public.profiles.phone = '' then excluded.phone
        else public.profiles.phone
      end;
  return new;
end;
$$;

create or replace function public.ensure_user_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  metadata jsonb := coalesce(auth.jwt() -> 'user_metadata', '{}'::jsonb);
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create a profile';
  end if;

  insert into public.profiles (id, first_name, last_name, full_name, email, phone)
  values (
    current_user_id,
    coalesce(metadata ->> 'first_name', ''),
    coalesce(metadata ->> 'last_name', ''),
    coalesce(metadata ->> 'full_name', ''),
    coalesce(auth.jwt() ->> 'email', ''),
    coalesce(auth.jwt() ->> 'phone', metadata ->> 'phone', '')
  )
  on conflict (id) do nothing;
end;
$$;

create or replace function public.promote_business_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set role = 'venue_owner'
  where id = new.owner_id
    and role = 'customer';
  return new;
end;
$$;

create or replace function public.sync_booking_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_owner uuid;
begin
  new.user_id := coalesce(new.user_id, new.customer_id);
  new.customer_id := coalesce(new.customer_id, new.user_id);

  select owner_id into expected_owner
  from public.businesses
  where id = new.business_id;

  if expected_owner is null then
    raise exception 'Business does not exist';
  end if;
  if new.owner_id is not null and new.owner_id <> expected_owner then
    raise exception 'Booking owner does not match the business owner';
  end if;
  new.owner_id := expected_owner;

  return new;
end;
$$;

create or replace function public.prevent_duplicate_booking_slot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('pending', 'accepted') then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(new.business_id::text),
      pg_catalog.hashtext(new.booking_date::text || ' ' || new.booking_time::text)
    );

    if exists (
      select 1
      from public.bookings existing
      where existing.business_id = new.business_id
        and existing.booking_date = new.booking_date
        and existing.booking_time = new.booking_time
        and existing.status in ('pending', 'accepted')
        and existing.id is distinct from new.id
    ) then
      raise exception using
        errcode = '23505',
        message = 'BOOKING_SLOT_UNAVAILABLE';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.get_booked_slots(p_business_id uuid, p_date date)
returns table (booking_time time)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct b.booking_time
  from public.bookings b
  join public.businesses v on v.id = b.business_id
  where b.business_id = p_business_id
    and b.booking_date = p_date
    and b.status in ('pending', 'accepted')
    and v.business_listing = true;
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'businesses_owner_id_profiles_fkey'
      and conrelid = 'public.businesses'::regclass
  ) then
    alter table public.businesses
      add constraint businesses_owner_id_profiles_fkey
      foreign key (owner_id) references public.profiles (id)
      on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_business_id_businesses_fkey'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_business_id_businesses_fkey
      foreign key (business_id) references public.businesses (id)
      on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_user_id_profiles_fkey'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_user_id_profiles_fkey
      foreign key (user_id) references public.profiles (id)
      on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_owner_id_profiles_fkey'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_owner_id_profiles_fkey
      foreign key (owner_id) references public.profiles (id)
      on delete cascade not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'section_requests_user_id_profiles_fkey'
      and conrelid = 'public.section_requests'::regclass
  ) then
    alter table public.section_requests
      add constraint section_requests_user_id_profiles_fkey
      foreign key (user_id) references public.profiles (id)
      on delete cascade not valid;
  end if;
end;
$$;

insert into public.profiles (id, first_name, last_name, full_name, email, phone)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'first_name', ''),
  coalesce(u.raw_user_meta_data ->> 'last_name', ''),
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  coalesce(u.email, ''),
  coalesce(u.phone, u.raw_user_meta_data ->> 'phone', '')
from auth.users u
on conflict (id) do nothing;

update public.profiles p
set role = 'venue_owner'
where p.role = 'customer'
  and exists (
    select 1 from public.businesses b
    where b.owner_id = p.id
  );

drop trigger if exists auth_user_profile_created on auth.users;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists profiles_role_guard on public.profiles;
create trigger profiles_role_guard
  before update on public.profiles
  for each row execute function public.guard_profile_role();

drop trigger if exists businesses_updated_at on public.businesses;
create trigger businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

drop trigger if exists businesses_promote_owner on public.businesses;
create trigger businesses_promote_owner
  after insert on public.businesses
  for each row execute function public.promote_business_owner();

drop trigger if exists bookings_sync_identity on public.bookings;
create trigger bookings_sync_identity
  before insert or update on public.bookings
  for each row execute function public.sync_booking_identity();

drop trigger if exists bookings_prevent_duplicate_slot on public.bookings;
create trigger bookings_prevent_duplicate_slot
  before insert or update of business_id, booking_date, booking_time, status
  on public.bookings
  for each row execute function public.prevent_duplicate_booking_slot();

drop trigger if exists bookings_updated_at on public.bookings;
create trigger bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

drop trigger if exists section_requests_updated_at on public.section_requests;
create trigger section_requests_updated_at
  before update on public.section_requests
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.bookings enable row level security;
alter table public.section_requests enable row level security;
alter table public.telegram_identities enable row level security;
alter table public.telegram_login_challenges enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()))
  with check (id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Published businesses are public" on public.businesses;
create policy "Published businesses are public"
  on public.businesses for select to anon, authenticated
  using (
    (business_listing and image_url <> '')
    or owner_id = (select auth.uid())
    or (select public.is_super_admin())
  );

drop policy if exists "Owners can create their businesses" on public.businesses;
create policy "Owners can create their businesses"
  on public.businesses for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  );

drop policy if exists "Owners and super admins can update businesses" on public.businesses;
create policy "Owners and super admins can update businesses"
  on public.businesses for update to authenticated
  using (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  )
  with check (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  );

drop policy if exists "Owners and super admins can delete businesses" on public.businesses;
create policy "Owners and super admins can delete businesses"
  on public.businesses for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Customers and venue owners can read related bookings" on public.bookings;
create policy "Customers and venue owners can read related bookings"
  on public.bookings for select to authenticated
  using (
    coalesce(user_id, customer_id) = (select auth.uid())
    or owner_id = (select auth.uid())
    or exists (
      select 1 from public.businesses v
      where v.id = bookings.business_id
        and v.owner_id = (select auth.uid())
    )
    or (select public.is_super_admin())
  );

drop policy if exists "Customers can create their own booking requests" on public.bookings;
create policy "Customers can create their own booking requests"
  on public.bookings for insert to authenticated
  with check (
    coalesce(user_id, customer_id) = (select auth.uid())
    and status = 'pending'
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
    and owner_id is not null
    and exists (
      select 1 from public.businesses v
      where v.id = bookings.business_id
        and v.owner_id = bookings.owner_id
        and v.business_listing
    )
  );

drop policy if exists "Venue owners can update booking status" on public.bookings;
create policy "Venue owners can update booking status"
  on public.bookings for update to authenticated
  using (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and status = 'pending'
  )
  with check (
    (owner_id = (select auth.uid()) or (select public.is_super_admin()))
    and status in ('accepted', 'rejected', 'cancelled')
  );

drop policy if exists "Customers can cancel their own pending bookings" on public.bookings;
create policy "Customers can cancel their own pending bookings"
  on public.bookings for update to authenticated
  using (
    coalesce(user_id, customer_id) = (select auth.uid())
    and status = 'pending'
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  )
  with check (
    coalesce(user_id, customer_id) = (select auth.uid())
    and status = 'cancelled'
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  );

drop policy if exists "Venue owners can confirm received prepayments" on public.bookings;

drop policy if exists "Users can read their own section requests" on public.section_requests;
create policy "Users can read their own section requests"
  on public.section_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));

drop policy if exists "Authenticated users can submit section requests" on public.section_requests;
create policy "Authenticated users can submit section requests"
  on public.section_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') <> 'true'
  );

drop policy if exists "Only super admins can review section requests" on public.section_requests;
create policy "Only super admins can review section requests"
  on public.section_requests for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-images',
  'business-images',
  true,
  524288,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Business owners can upload their own images" on storage.objects;
create policy "Business owners can upload their own images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Business owners can update their own images" on storage.objects;
create policy "Business owners can update their own images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Business owners can delete their own images" on storage.objects;
create policy "Business owners can delete their own images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

grant usage on schema public to anon, authenticated;
grant select on public.businesses to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.businesses to authenticated;
grant select, insert on public.bookings to authenticated;
revoke update, delete on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;
grant select, insert, update on public.section_requests to authenticated;
grant execute on function public.ensure_user_profile() to authenticated;
grant execute on function public.get_booked_slots(uuid, date) to anon, authenticated;
grant execute on function public.is_super_admin() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'businesses'
    ) then
      alter publication supabase_realtime add table public.businesses;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'bookings'
    ) then
      alter publication supabase_realtime add table public.bookings;
    end if;
  end if;
end;
$$;
