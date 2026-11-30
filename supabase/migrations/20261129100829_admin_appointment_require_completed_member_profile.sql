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
  v_profile_completed boolean;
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
  select assigned_zone_id,assigned_union_id,profile_completed
  into v_assigned_zone_id,v_assigned_union_id,v_profile_completed
  from public.profiles where id=v_nominee_user_id;
  if not found or v_profile_completed is distinct from true then
    raise exception 'Nominee must have a completed NAAS member profile';
  end if;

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
