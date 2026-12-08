begin;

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
    coalesce(nullif(btrim(p.display_name), ''), 'NAAS member')::text,
    u.email::text,
    case when v_target_type = 'campus' then t.official_name::text else null::text end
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
    and exists (
      select 1
      from public.org_memberships asf_membership
      join public.org_units asf
        on asf.id = asf_membership.org_id
       and asf.org_type = 'campus'
       and asf.status = 'active'
      join public.tertiary_institutions institution
        on institution.id = asf.institution_id
       and institution.verification_status = 'approved'
      where asf_membership.user_id = p.id
        and asf_membership.status = 'active'
        and p.institution_id = institution.id
        and (
          (v_target_type = 'union'
            and p.assigned_union_id = v_seat.org_id
            and institution.union_org_id = v_seat.org_id)
          or
          (v_target_type = 'zone'
            and p.assigned_zone_id = v_seat.org_id
            and p.assigned_union_id = v_seat.approval_org_id
            and institution.zone_org_id = v_seat.org_id
            and institution.union_org_id = v_seat.approval_org_id)
          or
          (v_target_type = 'campus'
            and asf.id = v_seat.org_id
            and institution.zone_org_id = v_seat.approval_org_id)
        )
    )
  order by p.display_name nulls last, u.email;
end;
$function$;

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

  if not exists (
    select 1
    from public.org_memberships asf_membership
    join public.org_units asf
      on asf.id = asf_membership.org_id
     and asf.org_type = 'campus'
     and asf.status = 'active'
    join public.tertiary_institutions institution
      on institution.id = asf.institution_id
     and institution.verification_status = 'approved'
    where asf_membership.user_id = v_user.id
      and asf_membership.status = 'active'
      and v_profile.institution_id = institution.id
      and (
        (v_target_type = 'union'
          and v_profile.assigned_union_id = v_seat.org_id
          and institution.union_org_id = v_seat.org_id)
        or
        (v_target_type = 'zone'
          and v_profile.assigned_zone_id = v_seat.org_id
          and v_profile.assigned_union_id = v_seat.approval_org_id
          and institution.zone_org_id = v_seat.org_id
          and institution.union_org_id = v_seat.approval_org_id)
        or
        (v_target_type = 'campus'
          and asf.id = v_seat.org_id
          and institution.zone_org_id = v_seat.approval_org_id)
      )
  ) then
    raise exception 'Nominee must be an active member of an approved ASF/chapter in the assigned jurisdiction';
  end if;

  if v_target_type = 'union' then
    if v_profile.assigned_union_id is distinct from v_seat.org_id then
      raise exception 'Nominee must belong to the Union for which they are being nominated';
    end if;
  elsif v_target_type = 'zone' then
    if v_profile.assigned_zone_id is distinct from v_seat.org_id
      or v_profile.assigned_union_id is distinct from v_seat.approval_org_id then
      raise exception 'Nominee must belong to the Zone for which they are being nominated';
    end if;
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

commit;
