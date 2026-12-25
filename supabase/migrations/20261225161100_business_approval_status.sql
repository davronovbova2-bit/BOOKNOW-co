alter table public.businesses
  add column if not exists status text not null default 'approved';
