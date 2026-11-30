-- Applied to Supabase as migration 20261130070517_fix_admin_nomination_valid_candidate_control_flow.
-- Source: docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql.
-- Fixes the valid-nominee control-flow bug in private.submit_admin_appointment.
-- No table, seat, role, grant, RLS policy, approval-chain or status-model changes.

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

  -- Branch on the seat's organization type first. Validate nominee eligibility
  -- inside each branch. A valid nominee must not fall through to the ELSE.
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

-- Security properties intentionally remain unchanged:
-- * SECURITY DEFINER remains confined to the private schema.
-- * auth.uid() is mandatory.
-- * The active approver membership and hierarchy are re-checked server-side.
-- * Nominee verified email, completed profile and jurisdiction are re-checked.
-- * Existing EXECUTE grants on private/public wrappers are not modified.
-- * No seat is activated; successful nomination only moves the seat to pending_approval.
