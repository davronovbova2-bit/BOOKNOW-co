create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  venue_id uuid references public.businesses (id) on delete set null,
  message_type text not null default 'text'
    check (message_type in ('text', 'image', 'voice')),
  content text not null default '',
  media_url text,
  audio_duration integer,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_no_self_chat check (sender_id <> receiver_id),
  constraint messages_audio_duration_nonnegative
    check (audio_duration is null or audio_duration >= 0),
  constraint messages_media_required
    check (
      (message_type = 'text' and content <> '')
      or (message_type in ('image', 'voice') and media_url is not null)
    )
);

create index if not exists messages_sender_created_idx
  on public.messages (sender_id, created_at desc);
create index if not exists messages_receiver_created_idx
  on public.messages (receiver_id, created_at desc);
create index if not exists messages_venue_created_idx
  on public.messages (venue_id, created_at desc)
  where venue_id is not null;

alter table public.messages enable row level security;

drop policy if exists "Chat participants can read messages" on public.messages;
create policy "Chat participants can read messages"
  on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));

drop policy if exists "Users can send messages as themselves" on public.messages;
create policy "Users can send messages as themselves"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and receiver_id <> (select auth.uid())
    and (
      venue_id is null
      or exists (
        select 1 from public.businesses venue
        where venue.id = messages.venue_id
          and venue.business_listing
          and (
            venue.owner_id = messages.sender_id
            or venue.owner_id = messages.receiver_id
          )
      )
    )
  );

drop policy if exists "Receivers can mark messages read" on public.messages;
create policy "Receivers can mark messages read"
  on public.messages for update to authenticated
  using (receiver_id = (select auth.uid()) and is_read = false)
  with check (receiver_id = (select auth.uid()) and is_read = true);

grant select, insert on public.messages to authenticated;
revoke update, delete on public.messages from anon, authenticated;
grant update (is_read) on public.messages to authenticated;

create or replace view public.public_profiles
with (security_barrier = true)
as
select id, first_name, last_name, full_name, phone, avatar_url
from public.profiles
where (select auth.uid()) is not null;

revoke all on public.public_profiles from anon, public;
grant select on public.public_profiles to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'chat-media',
  'chat-media',
  true,
  10485760,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'audio/webm',
    'audio/ogg',
    'audio/mp4'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Chat users upload media to their own folder" on storage.objects;
create policy "Chat users upload media to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Chat users delete media from their own folder" on storage.objects;
create policy "Chat users delete media from their own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    )
  then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
