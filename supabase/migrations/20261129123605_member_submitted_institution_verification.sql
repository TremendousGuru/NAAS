-- Member-submitted institutions use the existing three-tier verification
-- workflow but remain separately identifiable from the 98 imported source rows.

alter table public.institution_verification_queue
  add column if not exists submitted_by uuid references auth.users(id) on delete set null;

create index if not exists institution_verification_submitted_by_idx
  on public.institution_verification_queue(submitted_by)
  where submitted_by is not null;

grant select on public.institution_verification_queue to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='institution_verification_queue'
      and policyname='Members read their own institution submissions'
  ) then
    create policy "Members read their own institution submissions"
      on public.institution_verification_queue
      for select to authenticated
      using (submitted_by=(select auth.uid()));
  end if;
end;
$$;

create or replace function private.create_member_institution_request(
  p_user_id uuid,
  p_official_name text,
  p_institution_category text,
  p_ownership text,
  p_state_name text,
  p_city_town text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_profile public.profiles%rowtype;
  v_existing uuid;
  v_queue_id uuid;
  v_status text;
  v_name text := left(btrim(coalesce(p_official_name,'')),240);
  v_state text := left(btrim(coalesce(p_state_name,'')),80);
begin
  if p_user_id is null then
    raise exception 'A member account is required' using errcode='28000';
  end if;
  if char_length(v_name)<2 or v_state='' then
    raise exception 'Institution name and state are required' using errcode='22023';
  end if;

  select * into v_profile
  from public.profiles
  where id=p_user_id
  for update;

  if not found or v_profile.member_category<>'student' then
    raise exception 'Complete a student profile before submitting an institution request' using errcode='23514';
  end if;
  if v_profile.institution_id is not null then
    raise exception 'Your profile is already linked to an approved institution' using errcode='23514';
  end if;

  if exists (
    select 1 from public.tertiary_institutions i
    where i.verification_status='approved'
      and lower(btrim(i.official_name))=lower(v_name)
      and lower(btrim(i.state_name))=lower(v_state)
  ) then
    raise exception 'This institution is already in the approved directory. Select it from the list.' using errcode='23505';
  end if;

  select id into v_existing
  from public.institution_verification_queue q
  where q.submitted_by=p_user_id
    and q.source='member_registration'
    and lower(btrim(q.official_name))=lower(v_name)
    and lower(btrim(q.state_name))=lower(v_state)
    and q.status not in ('approved','rejected')
  order by q.created_at desc
  limit 1;

  if v_existing is not null then
    return v_existing;
  end if;

  insert into public.institution_verification_queue (
    source_institution_code,official_name,institution_category,ownership,state_name,
    city_town,operational_status,reason_for_review,source,status,submitted_by
  ) values (
    'MEM-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
    v_name,
    left(coalesce(nullif(btrim(p_institution_category),''),'Not specified by member'),120),
    left(coalesce(nullif(btrim(p_ownership),''),'Not specified by member'),120),
    v_state,
    nullif(left(btrim(coalesce(p_city_town,'')),120),''),
    'Not independently verified',
    left(coalesce(nullif(btrim(p_reason),''),'Institution submitted by a NAASCONNECT member for official verification.'),1000),
    'member_registration',
    'needs_regional_assignment',
    p_user_id
  )
  returning id,status into v_queue_id,v_status;

  insert into public.institution_verification_events
    (queue_id,actor_user_id,actor_role,action,from_status,to_status,notes)
  values
    (v_queue_id,p_user_id,'member','member_submitted',null,v_status,
     'Institution submitted by a member for Zone, Union and National verification.');

  return v_queue_id;
end;
$function$;

revoke all on function private.create_member_institution_request(uuid,text,text,text,text,text,text)
  from public,anon,authenticated;

create or replace function public.submit_member_institution_request(
  p_official_name text,
  p_institution_category text,
  p_ownership text,
  p_state_name text,
  p_city_town text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_queue_id uuid;
begin
  v_queue_id := private.create_member_institution_request(
    (select auth.uid()),p_official_name,p_institution_category,p_ownership,
    p_state_name,p_city_town,p_reason
  );
  return jsonb_build_object('queue_id',v_queue_id,'status','submitted');
end;
$function$;

revoke all on function public.submit_member_institution_request(text,text,text,text,text,text)
  from public,anon;
grant execute on function public.submit_member_institution_request(text,text,text,text,text,text)
  to authenticated;

-- A newly approved directory row automatically receives its canonical campus
-- organization record, linked by institution_id and placed under its mapped Zone.
create or replace function private.sync_campus_org_from_approved_institution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_slug text;
begin
  if new.verification_status<>'approved'
     or new.zone_org_id is null
     or new.union_org_id is null then
    return new;
  end if;

  v_slug := 'campus-' || regexp_replace(lower(new.institution_code),'[^a-z0-9]+','-','g');

  insert into public.org_units (
    parent_id,org_type,name,slug,status,state_name,institution_name,institution_id,metadata
  ) values (
    new.zone_org_id,'campus',new.official_name,v_slug,'active',new.state_name,
    new.official_name,new.id,
    jsonb_build_object(
      'source','approved_tertiary_institutions',
      'institution_code',new.institution_code,
      'institution_category',new.institution_category,
      'city_town',new.city_town,
      'union_org_id',new.union_org_id
    )
  )
  on conflict (slug) do update
    set parent_id=excluded.parent_id,
        name=excluded.name,
        status='active',
        state_name=excluded.state_name,
        institution_name=excluded.institution_name,
        institution_id=excluded.institution_id,
        metadata=excluded.metadata;

  return new;
end;
$function$;

drop trigger if exists tertiary_institutions_sync_campus_org on public.tertiary_institutions;
create trigger tertiary_institutions_sync_campus_org
after insert or update of verification_status,zone_org_id,union_org_id
on public.tertiary_institutions
for each row execute function private.sync_campus_org_from_approved_institution();

-- Once a member-submitted institution is approved, link its submitter's profile
-- to the new approved directory record. The profile trigger then assigns region.
create or replace function private.link_member_profile_after_institution_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status='approved'
     and old.status is distinct from 'approved'
     and new.submitted_by is not null
     and new.approved_directory_institution_id is not null then
    update public.profiles
      set institution_id=new.approved_directory_institution_id
      where id=new.submitted_by
        and member_category='student';
  end if;
  return new;
end;
$function$;

drop trigger if exists institution_verification_link_submitter on public.institution_verification_queue;
create trigger institution_verification_link_submitter
after update of status,approved_directory_institution_id
on public.institution_verification_queue
for each row execute function private.link_member_profile_after_institution_approval();

-- Auth signup path: approved institution IDs are verified by the profile trigger;
-- a student choosing "not listed" enters the separate member-submission queue.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  candidate_name text;
  category text;
  institution_uuid uuid;
  verified_institution_uuid uuid;
  metadata jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb);
begin
  candidate_name := coalesce(
    nullif(btrim(metadata->>'full_name'),''),
    nullif(btrim(metadata->>'name'),''),
    split_part(coalesce(new.email,'New member'),'@',1)
  );
  category := case
    when metadata->>'member_category' in ('student','non_student')
      then metadata->>'member_category'
    else null
  end;

  if category='student' then
    begin
      institution_uuid := nullif(metadata->>'institution_id','')::uuid;
    exception when others then
      institution_uuid := null;
    end;

    insert into public.profiles
      (id,display_name,phone,member_category,institution_id,institution_name,course_of_study,level_of_study)
    values
      (new.id,left(candidate_name,120),nullif(btrim(metadata->>'phone'),''),category,
       institution_uuid,nullif(btrim(metadata->>'institution_name'),''),
       nullif(btrim(metadata->>'course_of_study'),''),
       nullif(btrim(metadata->>'level_of_study'),''))
    on conflict (id) do nothing
    returning institution_id into verified_institution_uuid;

    if verified_institution_uuid is null and metadata->>'institution_request'='true' then
      perform private.create_member_institution_request(
        new.id,
        metadata->>'institution_name',
        metadata->>'institution_category',
        metadata->>'institution_ownership',
        metadata->>'state_of_admission',
        metadata->>'institution_city',
        metadata->>'institution_request_reason'
      );
    end if;
  elsif category='non_student' then
    insert into public.profiles
      (id,display_name,phone,member_category,residential_state,preferred_region_state)
    values
      (new.id,left(candidate_name,120),nullif(btrim(metadata->>'phone'),''),category,
       nullif(btrim(metadata->>'residential_state'),''),
       nullif(btrim(metadata->>'preferred_region_state'),''))
    on conflict (id) do nothing;
  else
    insert into public.profiles (id,display_name)
    values (new.id,left(candidate_name,120))
    on conflict (id) do nothing;
  end if;

  return new;
end;
$function$;
