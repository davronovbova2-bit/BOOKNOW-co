create extension if not exists pgcrypto;

create table public.profiles (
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

create unique index profiles_phone_unique
  on public.profiles (phone)
  where phone <> '';

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  category text not null,
  name text not null check (length(trim(name)) between 1 and 100),
  description text not null default '',
  phone text not null,
  address text not null,
  location jsonb not null default '{}'::jsonb,
  latitude double precision not null,
  longitude double precision not null,
  place_id text,
  map_url text not null default '',
  price_uzs bigint not null check (price_uzs >= 0),
  unit text not null default '',
  image_url text not null check (length(trim(image_url)) > 0),
  rating numeric(2, 1) not null default 0,
  distance numeric(8, 2) not null default 0,
  outdoor boolean not null default false,
  available_today boolean not null default true,
  configuration jsonb not null default '{}'::jsonb,
  pricing jsonb not null default '{}'::jsonb,
  additional_services jsonb not null default '[]'::jsonb,
  primary_offers jsonb not null default '[]'::jsonb,
  open_time time not null,
  close_time time not null,
  business_listing boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index businesses_public_category_idx
  on public.businesses (category, created_at desc)
  where business_listing = true;
create index businesses_owner_idx on public.businesses (owner_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  customer_name text not null default '',
  customer_phone text not null default '',
  summary text not null,
  summary_lines jsonb not null default '[]'::jsonb,
  booking_date date not null,
  booking_time time not null,
  notes text not null default '',
  amount_uzs bigint not null check (amount_uzs >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bookings_customer_idx on public.bookings (customer_id, created_at desc);
create index bookings_business_status_idx
  on public.bookings (business_id, status, booking_date, booking_time);

create table public.section_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  section_name text not null check (length(trim(section_name)) between 1 and 80),
  description text not null check (length(trim(description)) between 1 and 600),
  requested_functions text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.telegram_identities (
  telegram_user_id text primary key,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  username text not null default '',
  created_at timestamptz not null default now()
);

create table public.telegram_login_challenges (
  auth_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index section_requests_status_idx
  on public.section_requests (status, created_at desc);
create index section_requests_user_idx
  on public.section_requests (user_id, created_at desc);

create function public.is_super_admin()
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

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function public.guard_profile_role()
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

create function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name_value text := coalesce(metadata ->> 'full_name', '');
begin
  insert into public.profiles (
    id,
    first_name,
    last_name,
    full_name,
    email,
    phone
  )
  values (
    new.id,
    coalesce(metadata ->> 'first_name', ''),
    coalesce(metadata ->> 'last_name', ''),
    full_name_value,
    coalesce(new.email, ''),
    coalesce(new.phone, metadata ->> 'phone', '')
  )
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$;

create function public.promote_business_owner()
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

create trigger auth_user_profile_created
  after insert on auth.users
  for each row execute function public.create_profile_for_auth_user();

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger profiles_role_guard
  before update on public.profiles
  for each row execute function public.guard_profile_role();

create trigger businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

create trigger businesses_promote_owner
  after insert on public.businesses
  for each row execute function public.promote_business_owner();

create trigger bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

create trigger section_requests_updated_at
  before update on public.section_requests
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.bookings enable row level security;
alter table public.section_requests enable row level security;
alter table public.telegram_identities enable row level security;
alter table public.telegram_login_challenges enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()));

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_super_admin()))
  with check (id = (select auth.uid()) or (select public.is_super_admin()));

create policy "Published businesses are public"
  on public.businesses for select to anon, authenticated
  using (
    (business_listing and image_url <> '')
    or owner_id = (select auth.uid())
    or (select public.is_super_admin())
  );

create policy "Owners can create their businesses"
  on public.businesses for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners and super admins can update businesses"
  on public.businesses for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_super_admin()));

create policy "Owners and super admins can delete businesses"
  on public.businesses for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_super_admin()));

create policy "Customers and venue owners can read related bookings"
  on public.bookings for select to authenticated
  using (
    customer_id = (select auth.uid())
    or exists (
      select 1
      from public.businesses
      where businesses.id = bookings.business_id
        and businesses.owner_id = (select auth.uid())
    )
    or (select public.is_super_admin())
  );

create policy "Customers can create their own booking requests"
  on public.bookings for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1
      from public.businesses
      where businesses.id = bookings.business_id
        and businesses.business_listing
    )
  );

create policy "Venue owners can update booking status"
  on public.bookings for update to authenticated
  using (
    exists (
      select 1
      from public.businesses
      where businesses.id = bookings.business_id
        and businesses.owner_id = (select auth.uid())
    )
    or (select public.is_super_admin())
  )
  with check (
    exists (
      select 1
      from public.businesses
      where businesses.id = bookings.business_id
        and businesses.owner_id = (select auth.uid())
    )
    or (select public.is_super_admin())
  );

revoke update on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;

create policy "Users can read their own section requests"
  on public.section_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_super_admin()));

create policy "Authenticated users can submit section requests"
  on public.section_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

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

create policy "Business owners can upload their own images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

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

create policy "Business owners can delete their own images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'business-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
