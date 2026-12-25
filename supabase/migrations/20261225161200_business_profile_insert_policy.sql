begin;

grant insert on public.profiles to authenticated;
drop policy if exists business_create_profile_self on public.profiles;
create policy business_create_profile_self on public.profiles
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and role = 'customer'
    and not is_banned
  );

commit;
