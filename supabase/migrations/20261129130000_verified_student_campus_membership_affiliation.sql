-- A verified student institution selection establishes ordinary campus
-- membership automatically. Leadership/admin appointments remain separate.
create or replace function private.sync_student_campus_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_campus_org_id uuid;
  v_institution_name text;
begin
  if new.member_category='student' and new.institution_id is not null then
    select i.official_name,o.id
      into v_institution_name,v_campus_org_id
    from public.tertiary_institutions i
    join public.org_units o on o.institution_id=i.id and o.org_type='campus' and o.status='active'
    where i.id=new.institution_id and i.verification_status='approved'
    limit 1;

    if v_campus_org_id is null then
      return new;
    end if;

    update public.org_memberships m
    set status='ended',
        status_reason='Institution affiliation changed to a different approved campus.',
        status_changed_at=now(),
        updated_at=now()
    from public.org_units old_org
    where m.org_id=old_org.id
      and old_org.org_type='campus'
      and old_org.institution_id is distinct from new.institution_id
      and m.user_id=new.id
      and m.role='member'
      and m.status='active';

    insert into public.org_memberships
      (org_id,user_id,role,status,approved_at,joined_at,status_reason,status_changed_at)
    values
      (v_campus_org_id,new.id,'member','active',now(),now(),
       'Automatically affiliated through an approved institution selection.',now())
    on conflict (org_id,user_id) do update
      set status='active',
          approved_at=coalesce(public.org_memberships.approved_at,now()),
          joined_at=coalesce(public.org_memberships.joined_at,now()),
          status_reason='Automatically affiliated through an approved institution selection.',
          status_changed_at=now(),
          updated_at=now()
      where public.org_memberships.role='member'
        and public.org_memberships.status in ('pending','ended');

  elsif tg_op='UPDATE' and (
    new.member_category='non_student'
    or (old.institution_id is not null and new.institution_id is null)
  ) then
    update public.org_memberships m
    set status='ended',
        status_reason='Campus affiliation ended after the member profile classification changed.',
        status_changed_at=now(),
        updated_at=now()
    from public.org_units old_org
    where m.org_id=old_org.id
      and old_org.org_type='campus'
      and m.user_id=new.id
      and m.role='member'
      and m.status='active';
  end if;

  return new;
end;
$function$;

drop trigger if exists profiles_sync_student_campus_membership on public.profiles;
create trigger profiles_sync_student_campus_membership
after insert or update of institution_id,member_category
on public.profiles
for each row execute function private.sync_student_campus_membership();

-- Backfill existing verified student profiles, while preserving any appointed
-- campus leadership role and any explicitly suspended/rejected membership.
update public.org_memberships m
set status='ended',
    status_reason='Institution affiliation changed to a different approved campus.',
    status_changed_at=now(),
    updated_at=now()
from public.org_units old_org,public.profiles p
where m.org_id=old_org.id
  and old_org.org_type='campus'
  and m.user_id=p.id
  and p.member_category='student'
  and p.institution_id is not null
  and old_org.institution_id is distinct from p.institution_id
  and m.role='member'
  and m.status='active';

insert into public.org_memberships
  (org_id,user_id,role,status,approved_at,joined_at,status_reason,status_changed_at)
select o.id,p.id,'member','active',now(),now(),
       'Automatically affiliated through an approved institution selection.',now()
from public.profiles p
join public.tertiary_institutions i
  on i.id=p.institution_id and i.verification_status='approved'
join public.org_units o
  on o.institution_id=i.id and o.org_type='campus' and o.status='active'
where p.member_category='student'
  and p.institution_id is not null
on conflict (org_id,user_id) do update
  set status='active',
      approved_at=coalesce(public.org_memberships.approved_at,now()),
      joined_at=coalesce(public.org_memberships.joined_at,now()),
      status_reason='Automatically affiliated through an approved institution selection.',
      status_changed_at=now(),
      updated_at=now()
  where public.org_memberships.role='member'
    and public.org_memberships.status in ('pending','ended');
