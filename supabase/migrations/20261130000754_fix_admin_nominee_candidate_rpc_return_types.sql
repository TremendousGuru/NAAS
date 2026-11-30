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
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_seat from public.org_admin_seats where id = p_seat_id for share;
  if not found or v_seat.status not in ('reserved', 'retired') then raise exception 'Administrator seat is not available'; end if;
  select target.org_type, approver.org_type into v_target_type, v_approver_type
  from public.org_units target join public.org_units approver on approver.id = v_seat.approval_org_id
  where target.id = v_seat.org_id;
  if not found or not (
    (v_target_type = 'union' and v_approver_type = 'national')
    or (v_target_type = 'zone' and v_approver_type = 'union')
    or (v_target_type = 'campus' and v_approver_type = 'zone')
  ) then raise exception 'Seat does not follow the configured approval hierarchy'; end if;
  if not exists (
    select 1 from public.org_memberships m
    where m.org_id = v_seat.approval_org_id and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = case v_approver_type when 'national' then 'national_admin'
        when 'union' then 'union_admin' when 'zone' then 'zone_admin' else null end
  ) then raise exception 'Only the designated approving organization administrator may view candidates'; end if;
  return query
  select p.id, coalesce(nullif(btrim(p.display_name), ''), 'NAAS member')::text,
    u.email::text, t.official_name::text
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.org_units target on target.id = v_seat.org_id
  left join public.tertiary_institutions t on t.id = target.institution_id and v_target_type = 'campus'
  where p.profile_completed is true and u.email_confirmed_at is not null
    and (
      (v_target_type = 'union' and p.assigned_union_id = v_seat.org_id)
      or (v_target_type = 'zone' and p.assigned_zone_id = v_seat.org_id and p.assigned_union_id = v_seat.approval_org_id)
      or (v_target_type = 'campus' and p.institution_id = target.institution_id and p.assigned_zone_id = v_seat.approval_org_id)
    )
  order by p.display_name nulls last, u.email;
end;
$function$;