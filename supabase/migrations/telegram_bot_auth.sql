create extension if not exists pgcrypto;

alter table public.profiles
  add column if not exists telegram_id text;

create unique index if not exists profiles_telegram_id_unique
  on public.profiles (telegram_id)
  where telegram_id is not null and telegram_id <> '';

create table if not exists public.telegram_identities (
  telegram_user_id text primary key,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  username text not null default '',
  created_at timestamptz not null default now()
);

alter table public.telegram_identities enable row level security;
revoke all on public.telegram_identities from anon, authenticated;
grant all on public.telegram_identities to service_role;

create table if not exists public.telegram_login_sessions (
  token text primary key,
  telegram_id text,
  full_name text not null default '',
  username text not null default '',
  avatar_url text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'processing', 'consumed', 'rejected', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  processing_at timestamptz,
  auth_token_hash text,
  auth_email text
);

alter table public.telegram_login_sessions
  add column if not exists expires_at timestamptz not null default (now() + interval '5 minutes'),
  add column if not exists processing_at timestamptz,
  add column if not exists auth_token_hash text,
  add column if not exists auth_email text;

create index if not exists telegram_login_sessions_expiry_idx
  on public.telegram_login_sessions (expires_at);

alter table public.telegram_login_sessions enable row level security;
revoke all on public.telegram_login_sessions from anon, authenticated;
grant all on public.telegram_login_sessions to service_role;

comment on table public.telegram_login_sessions is
  'Private, short-lived Telegram login challenges. token stores SHA-256 of the client bearer token; service-role API access only.';
