-- Completed member profiles can submit events and register without a separate
-- campus/church membership approval. Scoped organization publishing remains admin-only.

drop policy if exists community_events_insert on public.community_events;
create policy community_events_insert
on public.community_events
for insert to authenticated
with check (
  created_by=(select auth.uid())
  and status='pending'
  and (
    exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid()) and p.profile_completed=true
    )
    or exists (
      select 1 from public.org_memberships m
      where m.user_id=(select auth.uid()) and m.status='active'
    )
  )
  and (
    (organizer_org_id is null and audience_org_id is null)
    or (
      organizer_org_id is not null
      and audience_org_id=organizer_org_id
      and private.can_administer_org(organizer_org_id)
    )
  )
);

drop policy if exists community_events_read on public.community_events;
create policy community_events_read
on public.community_events
for select to authenticated
using (
  (
    status='published'
    and (
      (
        audience_org_id is null
        and (
          exists (
            select 1 from public.profiles p
            where p.id=(select auth.uid()) and p.profile_completed=true
          )
          or exists (
            select 1 from public.org_memberships m
            where m.user_id=(select auth.uid()) and m.status='active'
          )
        )
      )
      or exists (
        select 1 from public.org_memberships m
        where m.user_id=(select auth.uid())
          and m.status='active'
          and private.is_org_descendant_or_self(community_events.audience_org_id,m.org_id)
      )
      or private.can_administer_org(audience_org_id)
    )
  )
  or created_by=(select auth.uid())
  or private.can_administer_org(coalesce(
    audience_org_id,organizer_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
);

grant select on public.community_events to anon;
drop policy if exists community_events_public_read on public.community_events;
create policy community_events_public_read
on public.community_events
for select to anon
using (status='published' and audience_org_id is null);

-- Public event cover images are readable only when their parent event is
-- published and public. Authenticated scoped visibility remains supported.
drop policy if exists community_event_media_read on storage.objects;
create policy community_event_media_read
on storage.objects
for select to anon,authenticated
using (
  bucket_id='community-media'
  and exists (
    select 1 from public.community_events e
    where e.cover_media_path=objects.name
      and e.status='published'
      and (
        e.audience_org_id is null
        or (
          (select auth.uid()) is not null
          and (
            exists (
              select 1 from public.org_memberships m
              where m.user_id=(select auth.uid())
                and m.status='active'
                and private.is_org_descendant_or_self(e.audience_org_id,m.org_id)
            )
            or private.can_administer_org(e.audience_org_id)
          )
        )
      )
  )
);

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

  if not exists (
    select 1 from public.profiles p
    where p.id=v_user and p.profile_completed=true
  ) and not exists (
    select 1 from public.org_memberships m
    where m.user_id=v_user and m.status='active'
  ) then
    raise exception 'Complete your member profile before registering' using errcode='42501';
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
