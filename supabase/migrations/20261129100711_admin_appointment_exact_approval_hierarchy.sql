-- Restrict each administrator appointment to its designated approval level.
-- National approves Union seats; Union approves Zone seats.

create or replace function private.submit_admin_appointment(
  p_seat_id uuid,
  p_nominee_name text,
  p_nominee_email text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
  v_seat public.org_admin_seats%rowtype;
  v_nominee_user_id uuid;
  v_target_org_type text;
  v_assigned_zone_id uuid;
  v_assigned_union_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(btrim(coalesce(p_nominee_name,''))) not between 2 and 120 then
    raise exception 'A valid nominee name is required';
  end if;
  if lower(btrim(coalesce(p_nominee_email,''))) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'A valid nominee email is required';
  end if;

  select * into v_seat from public.org_admin_seats where id=p_seat_id for update;
  if not found or v_seat.status not in ('reserved','retired') then
    raise exception 'This administrator seat is not available for appointment';
  end if;

  if not exists (
    select 1 from public.org_units approval_org
    join public.org_memberships m on m.org_id=approval_org.id
    where approval_org.id=v_seat.approval_org_id
      and m.user_id=auth.uid() and m.status='active'
      and m.role=case approval_org.org_type
        when 'national' then 'national_admin'
        when 'union' then 'union_admin'
        when 'zone' then 'zone_admin'
        else null
      end
  ) then
    raise exception 'Only the designated approving organization administrator may submit this appointment';
  end if;

  select id into v_nominee_user_id from auth.users
  where lower(email)=lower(btrim(p_nominee_email)) and email_confirmed_at is not null
  limit 1;
  if v_nominee_user_id is null then
    raise exception 'Nominee must be an existing NAAS member with a verified email address';
  end if;

  select org_type into v_target_org_type from public.org_units where id=v_seat.org_id;
  select assigned_zone_id,assigned_union_id into v_assigned_zone_id,v_assigned_union_id
  from public.profiles where id=v_nominee_user_id;
  if not found then raise exception 'Nominee must have a completed NAAS member profile'; end if;

  if v_target_org_type='union' then
    if v_assigned_union_id is distinct from v_seat.org_id then
      raise exception 'Nominee must belong to the Union for which they are being nominated';
    end if;
  elsif v_target_org_type='zone' then
    if v_assigned_zone_id is distinct from v_seat.org_id
       or v_assigned_union_id is distinct from v_seat.approval_org_id then
      raise exception 'Nominee must belong to the Zone for which they are being nominated';
    end if;
  else
    raise exception 'This administrator seat must use its separately controlled appointment process';
  end if;

  insert into public.admin_appointment_requests(seat_id,nominee_name,nominee_email,requested_by)
  values(p_seat_id,btrim(p_nominee_name),lower(btrim(p_nominee_email)),auth.uid())
  returning id into v_id;
  update public.org_admin_seats set status='pending_approval',updated_at=now() where id=p_seat_id;
  return v_id;
end;
$function$;

create or replace function private.review_admin_appointment(
  p_request_id uuid,p_decision text,p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_req public.admin_appointment_requests%rowtype;
  v_seat public.org_admin_seats%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  select * into v_req from public.admin_appointment_requests where id=p_request_id for update;
  if not found or v_req.status<>'pending' then raise exception 'Appointment request is not pending'; end if;
  select * into v_seat from public.org_admin_seats where id=v_req.seat_id for update;

  if not exists (
    select 1 from public.org_units approval_org
    join public.org_memberships m on m.org_id=approval_org.id
    where approval_org.id=v_seat.approval_org_id
      and m.user_id=auth.uid() and m.status='active'
      and m.role=case approval_org.org_type
        when 'national' then 'national_admin'
        when 'union' then 'union_admin'
        when 'zone' then 'zone_admin'
        else null
      end
  ) then
    raise exception 'Only the designated approving organization administrator may review this appointment';
  end if;

  update public.admin_appointment_requests
  set status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
      reviewer_notes=nullif(btrim(p_notes),''),updated_at=now()
  where id=p_request_id;
  if p_decision='approved' then
    update public.org_admin_seats set status='awaiting_appointee',updated_at=now() where id=v_seat.id;
  else
    update public.org_admin_seats set status='reserved',updated_at=now() where id=v_seat.id;
  end if;
  return jsonb_build_object('request_id',p_request_id,'status',p_decision,'seat_id',v_seat.id);
end;
$function$;
