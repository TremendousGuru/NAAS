-- REVIEW-ONLY DRAFT — do not apply until the owner approves the exact SQL.
-- NAASCONNECT: complete the 389 administrator-seat and existing-member nomination model.
-- This is intentionally stored under docs/, not supabase/migrations/, until approved.

begin;

-- 1) Provision one campus administrator seat for each approved campus linked to
--    the authoritative tertiary-institution register. Existing seats are untouched.
do $$
declare
  v_approved_campuses integer;
begin
  select count(*) into v_approved_campuses
  from public.org_units c
  join public.tertiary_institutions t on t.id = c.institution_id
  where c.org_type = 'campus'
    and c.status = 'active'
    and t.verification_status = 'approved'
    and c.parent_id is not null;

  if v_approved_campuses <> 365 then
    raise exception 'Expected exactly 365 active approved campus units; found %; aborting seat provisioning', v_approved_campuses;
  end if;
end $$;

insert into public.org_admin_seats
  (org_id, username, admin_role, approval_org_id, status, metadata)
select
  c.id,
  'admin.' || regexp_replace(lower(c.slug), '[^a-z0-9.-]+', '-', 'g'),
  'campus_admin',
  c.parent_id,
  'reserved',
  jsonb_build_object(
    'provisioning_batch', 'naasconnect-389-seat-structure',
    'seat_scope', 'approved_institution',
    'approval_level', 'zone',
    'source', 'existing approved tertiary institution linked to campus org unit'
  )
from public.org_units c
join public.tertiary_institutions t on t.id = c.institution_id
where c.org_type = 'campus'
  and c.status = 'active'
  and t.verification_status = 'approved'
  and c.parent_id is not null
on conflict (org_id) do nothing;

-- 2) Keep a durable account reference on each nomination. Email remains a
--    historical/contact field, but account identity is the auth.users UUID.
alter table public.admin_appointment_requests
  add column if not exists nominee_user_id uuid references auth.users(id) on delete restrict;

create index if not exists admin_appointment_nominee_user_idx
  on public.admin_appointment_requests(nominee_user_id)
  where nominee_user_id is not null;

-- 3) Return eligible existing members only to an authenticated administrator
--    who can administer the seat's designated approval organization.
create or replace function private.get_admin_appointment_candidates(p_seat_id uuid)
returns table (
  user_id uuid,
  display_name text,
  email text,
  institution_name text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_seat public.org_admin_seats%rowtype;
  v_target_type text;
  v_approver_type text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_seat
  from public.org_admin_seats
  where id = p_seat_id
  for share;

  if not found or v_seat.status not in ('reserved', 'retired') then
    raise exception 'Administrator seat is not available';
  end if;

  select target.org_type, approver.org_type
    into v_target_type, v_approver_type
  from public.org_units target
  join public.org_units approver on approver.id = v_seat.approval_org_id
  where target.id = v_seat.org_id;

  if not found or not (
    (v_target_type = 'union' and v_approver_type = 'national')
    or (v_target_type = 'zone' and v_approver_type = 'union')
    or (v_target_type = 'campus' and v_approver_type = 'zone')
  ) then
    raise exception 'Seat does not follow the configured approval hierarchy';
  end if;

  if not exists (
    select 1
    from public.org_memberships m
    where m.org_id = v_seat.approval_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = case v_approver_type
        when 'national' then 'national_admin'
        when 'union' then 'union_admin'
        when 'zone' then 'zone_admin'
        else null
      end
  ) then
    raise exception 'Only the designated approving organization administrator may view candidates';
  end if;

  return query
  select
    p.id,
    coalesce(nullif(btrim(p.display_name), ''), 'NAAS member'),
    u.email,
    case when v_target_type = 'campus' then t.official_name else null end
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.org_units target on target.id = v_seat.org_id
  left join public.tertiary_institutions t
    on t.id = target.institution_id and v_target_type = 'campus'
  where p.profile_completed is true
    and u.email_confirmed_at is not null
    and (
      (v_target_type = 'union' and p.assigned_union_id = v_seat.org_id)
      or
      (v_target_type = 'zone'
        and p.assigned_zone_id = v_seat.org_id
        and p.assigned_union_id = v_seat.approval_org_id)
      or
      (v_target_type = 'campus'
        and p.institution_id = target.institution_id
        and p.assigned_zone_id = v_seat.approval_org_id)
    )
  order by p.display_name nulls last, u.email;
end;
$function$;

create or replace function public.get_admin_appointment_candidates(p_seat_id uuid)
returns table (
  user_id uuid,
  display_name text,
  email text,
  institution_name text
)
language sql
security invoker
set search_path = ''
as $function$
  select * from private.get_admin_appointment_candidates(p_seat_id);
$function$;

revoke all on function private.get_admin_appointment_candidates(uuid) from public, anon, authenticated;
grant execute on function private.get_admin_appointment_candidates(uuid) to authenticated;
revoke all on function public.get_admin_appointment_candidates(uuid) from public, anon;
grant execute on function public.get_admin_appointment_candidates(uuid) to authenticated;

-- 4) Account-ID-based nomination. The server resolves the nominee's canonical
--    name/email from auth/profile records; clients cannot spoof identity fields.
create or replace function private.submit_admin_appointment(
  p_seat_id uuid,
  p_nominee_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_seat public.org_admin_seats%rowtype;
  v_user auth.users%rowtype;
  v_profile public.profiles%rowtype;
  v_target_type text;
  v_approver_type text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_seat
  from public.org_admin_seats
  where id = p_seat_id
  for update;

  if not found or v_seat.status not in ('reserved', 'retired') then
    raise exception 'This administrator seat is not available for appointment';
  end if;

  select target.org_type, approver.org_type
    into v_target_type, v_approver_type
  from public.org_units target
  join public.org_units approver on approver.id = v_seat.approval_org_id
  where target.id = v_seat.org_id;

  if not found or not (
    (v_target_type = 'union' and v_approver_type = 'national')
    or (v_target_type = 'zone' and v_approver_type = 'union')
    or (v_target_type = 'campus' and v_approver_type = 'zone')
  ) then
    raise exception 'Seat does not follow the configured approval hierarchy';
  end if;

  if not exists (
    select 1
    from public.org_memberships m
    where m.org_id = v_seat.approval_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = case v_approver_type
        when 'national' then 'national_admin'
        when 'union' then 'union_admin'
        when 'zone' then 'zone_admin'
        else null
      end
  ) then
    raise exception 'Only the designated approving organization administrator may submit this appointment';
  end if;

  select * into v_user
  from auth.users
  where id = p_nominee_user_id
    and email_confirmed_at is not null;

  if not found then
    raise exception 'Nominee must be an existing member with a verified email address';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_nominee_user_id
    and profile_completed is true;

  if not found then
    raise exception 'Nominee must have a completed NAAS member profile';
  end if;

  if v_target_type = 'union' and v_profile.assigned_union_id is distinct from v_seat.org_id then
    raise exception 'Nominee must belong to the Union for which they are being nominated';
  elsif v_target_type = 'zone'
    and (v_profile.assigned_zone_id is distinct from v_seat.org_id
      or v_profile.assigned_union_id is distinct from v_seat.approval_org_id) then
    raise exception 'Nominee must belong to the Zone for which they are being nominated';
  elsif v_target_type = 'campus' then
    if not exists (
      select 1
      from public.org_units campus
      join public.tertiary_institutions t on t.id = campus.institution_id
      where campus.id = v_seat.org_id
        and campus.org_type = 'campus'
        and t.verification_status = 'approved'
        and v_profile.institution_id = campus.institution_id
        and v_profile.assigned_zone_id = v_seat.approval_org_id
      ) then
      raise exception 'Nominee must be an eligible member of this approved institution and its assigned Zone';
    end if;
  else
    raise exception 'This administrator seat type is not supported by this appointment workflow';
  end if;

  insert into public.admin_appointment_requests (
    seat_id, nominee_name, nominee_email, nominee_user_id, requested_by
  )
  values (
    v_seat.id,
    coalesce(nullif(btrim(v_profile.display_name), ''), 'NAAS member'),
    lower(v_user.email),
    v_user.id,
    auth.uid()
  )
  returning id into v_id;

  update public.org_admin_seats
  set status = 'pending_approval', updated_at = now()
  where id = v_seat.id;

  return v_id;
end;
$function$;

create or replace function public.submit_admin_appointment(
  p_seat_id uuid,
  p_nominee_user_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_admin_appointment(p_seat_id, p_nominee_user_id);
$function$;

revoke all on function private.submit_admin_appointment(uuid, uuid) from public, anon, authenticated;
grant execute on function private.submit_admin_appointment(uuid, uuid) to authenticated;
revoke all on function public.submit_admin_appointment(uuid, uuid) from public, anon;
grant execute on function public.submit_admin_appointment(uuid, uuid) to authenticated;

-- 5) Assert the intended seat total. This does not create users or activate seats.
do $$
declare
  v_total integer;
  v_campus integer;
begin
  select count(*) into v_total from public.org_admin_seats;
  select count(*) into v_campus
  from public.org_admin_seats s
  join public.org_units o on o.id = s.org_id
  where o.org_type = 'campus' and s.admin_role = 'campus_admin';

  if v_total <> 389 or v_campus <> 365 then
    raise exception 'Seat audit failed: total %, campus %; expected 389 total and 365 campus', v_total, v_campus;
  end if;
end $$;

commit;
