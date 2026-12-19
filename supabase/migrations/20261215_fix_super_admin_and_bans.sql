alter table public.profiles
  add column if not exists is_banned boolean not null default false;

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
