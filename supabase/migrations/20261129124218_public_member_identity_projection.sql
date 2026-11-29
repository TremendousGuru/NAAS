-- Replace the SECURITY DEFINER public view with a narrow, synchronized
-- identity projection table. This keeps member names/avatars readable without
-- exposing contact or regional profile fields.
drop view if exists public.member_public_profiles;

create table if not exists public.member_public_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.member_public_profiles enable row level security;
drop policy if exists "Authenticated members read public member identities" on public.member_public_profiles;
create policy "Authenticated members read public member identities"
on public.member_public_profiles
for select to authenticated
using (true);

grant select on public.member_public_profiles to authenticated;
revoke insert,update,delete on public.member_public_profiles from anon,authenticated;

create or replace function private.sync_member_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op='DELETE' then
    delete from public.member_public_profiles where id=old.id;
    return old;
  end if;

  if new.profile_completed=true and char_length(btrim(coalesce(new.display_name,'')))>=2 then
    insert into public.member_public_profiles(id,display_name,avatar_url,updated_at)
    values(new.id,btrim(new.display_name),new.avatar_url,now())
    on conflict(id) do update
      set display_name=excluded.display_name,
          avatar_url=excluded.avatar_url,
          updated_at=now();
  else
    delete from public.member_public_profiles where id=new.id;
  end if;
  return new;
end;
$function$;

drop trigger if exists profiles_sync_public_identity on public.profiles;
create trigger profiles_sync_public_identity
after insert or update of display_name,avatar_url,profile_completed or delete
on public.profiles
for each row execute function private.sync_member_public_profile();

insert into public.member_public_profiles(id,display_name,avatar_url,updated_at)
select id,btrim(display_name),avatar_url,now()
from public.profiles
where profile_completed=true and char_length(btrim(coalesce(display_name,'')))>=2
on conflict(id) do update
  set display_name=excluded.display_name,
      avatar_url=excluded.avatar_url,
      updated_at=now();
