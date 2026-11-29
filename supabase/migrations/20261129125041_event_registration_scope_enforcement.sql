-- Registration RPC must enforce the same scope as event visibility.
create or replace function private.register_for_event(p_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_event public.community_events%rowtype;
  v_count integer;
  v_registration uuid;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;

  select * into v_event
  from public.community_events
  where id=p_event_id
  for update;

  if not found or v_event.status<>'published' then
    raise exception 'Event is not open for registration' using errcode='23514';
  end if;

  if v_event.audience_org_id is null then
    if not exists (
      select 1 from public.profiles p
      where p.id=v_user and p.profile_completed=true
    ) and not exists (
      select 1 from public.org_memberships m
      where m.user_id=v_user and m.status='active'
    ) then
      raise exception 'Complete your member profile before registering' using errcode='42501';
    end if;
  elsif not private.can_administer_org(v_event.audience_org_id)
    and not exists (
      select 1 from public.org_memberships m
      where m.user_id=v_user
        and m.status='active'
        and private.is_org_descendant_or_self(v_event.audience_org_id,m.org_id)
    ) then
    raise exception 'You are not eligible for this organization event' using errcode='42501';
  end if;

  if not v_event.requires_registration then
    raise exception 'Registration is not required for this event' using errcode='23514';
  end if;
  if v_event.registration_deadline is not null and v_event.registration_deadline<now() then
    raise exception 'Registration deadline has passed' using errcode='23514';
  end if;

  select count(*) into v_count
  from public.event_registrations r
  where r.event_id=p_event_id and r.status='registered';

  if v_event.capacity is not null and v_count>=v_event.capacity then
    raise exception 'Event capacity has been reached' using errcode='23514';
  end if;

  insert into public.event_registrations(event_id,user_id,status)
  values(p_event_id,v_user,'registered')
  on conflict(event_id,user_id) do update
    set status='registered',registered_at=now(),cancelled_at=null
    where public.event_registrations.status='cancelled'
  returning id into v_registration;

  if v_registration is null then
    raise exception 'You are already registered for this event' using errcode='23505';
  end if;

  return jsonb_build_object('registration_id',v_registration,'event_id',p_event_id,'status','registered');
end;
$function$;
