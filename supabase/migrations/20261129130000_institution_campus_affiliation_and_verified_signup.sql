-- NAASCONNECT: canonical institution-to-campus linkage and verified member intake.
-- The approved tertiary directory remains the single source of truth. Pending
-- institution verification records are not copied into this directory.

alter table public.org_units
  add column if not exists institution_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.org_units'::regclass
      and conname='org_units_institution_id_fkey'
  ) then
    alter table public.org_units
      add constraint org_units_institution_id_fkey
      foreign key (institution_id)
      references public.tertiary_institutions(id)
      on delete restrict;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.org_units'::regclass
      and conname='org_units_campus_institution_required'
  ) then
    alter table public.org_units
      add constraint org_units_campus_institution_required
      check ((org_type='campus' and institution_id is not null)
          or (org_type<>'campus' and institution_id is null));
  end if;
end;
$$;

create unique index if not exists org_units_institution_id_uidx
  on public.org_units(institution_id)
  where institution_id is not null;

-- Create one canonical active campus organization for each approved institution.
-- Slugs are deterministic from the source directory code, not from editable names.
insert into public.org_units
  (parent_id,org_type,name,slug,status,state_name,institution_name,institution_id,metadata)
select
  i.zone_org_id,
  'campus',
  i.official_name,
  'campus-' || lower(regexp_replace(i.institution_code,'[^a-z0-9]+','-','g')),
  'active',
  i.state_name,
  i.official_name,
  i.id,
  jsonb_build_object(
    'source','approved_tertiary_institutions',
    'institution_code',i.institution_code,
    'institution_category',i.institution_category,
    'city_town',i.city_town,
    'union_org_id',i.union_org_id
  )
from public.tertiary_institutions i
where i.verification_status='approved'
  and i.zone_org_id is not null
  and i.union_org_id is not null
on conflict (slug) do update
set parent_id=excluded.parent_id,
    name=excluded.name,
    status='active',
    state_name=excluded.state_name,
    institution_name=excluded.institution_name,
    institution_id=excluded.institution_id,
    metadata=excluded.metadata
where public.org_units.institution_id is null
   or public.org_units.institution_id=excluded.institution_id;

do $$
declare
  approved_count integer;
  campus_count integer;
begin
  select count(*) into approved_count
  from public.tertiary_institutions where verification_status='approved';
  select count(*) into campus_count
  from public.org_units where org_type='campus' and institution_id is not null and status='active';
  if approved_count <> 365 or campus_count <> approved_count then
    raise exception 'Institution-to-campus reconciliation failed: % approved institutions, % linked active campuses',approved_count,campus_count;
  end if;
end;
$$;

-- The approved institution directory is intentionally public and read-only so
-- unauthenticated registration can select from the same canonical list.
grant select on public.tertiary_institutions to anon;
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='tertiary_institutions'
      and policyname='Public approved tertiary institution directory'
  ) then
    create policy "Public approved tertiary institution directory"
      on public.tertiary_institutions
      for select to anon
      using (verification_status='approved');
  end if;
end;
$$;

-- Recalculate student jurisdiction from the approved institution ID, never
-- from a client-supplied state string. Non-students use their preferred region.
create or replace function private.assign_profile_region()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_state text;
  v_zone uuid;
  v_union uuid;
  v_institution public.tertiary_institutions%rowtype;
  v_allowed_states text[] := array[
    'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
    'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo',
    'Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos',
    'Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto',
    'Taraba','Yobe','Zamfara'
  ];
begin
  v_zone := null;
  v_union := null;
  v_state := null;

  if new.member_category='student' then
    if new.institution_id is not null then
      select * into v_institution
      from public.tertiary_institutions
      where id=new.institution_id and verification_status='approved';

      if found then
        new.institution_name := v_institution.official_name;
        new.state_of_admission := v_institution.state_name;
        v_state := v_institution.state_name;
      else
        new.institution_id := null;
        new.state_of_admission := null;
        new.institution_name := null;
      end if;
    else
      new.state_of_admission := null;
      v_state := null;
    end if;
    new.residential_state := null;
    new.preferred_region_state := null;
  elsif new.member_category='non_student' then
    new.institution_id := null;
    new.institution_name := null;
    new.state_of_admission := null;
    if new.residential_state is not null
       and not (new.residential_state = any(v_allowed_states)) then
      new.residential_state := null;
    end if;
    if new.preferred_region_state is not null
       and not (new.preferred_region_state = any(v_allowed_states)) then
      new.preferred_region_state := null;
    end if;
    v_state := nullif(btrim(new.preferred_region_state),'');
  else
    new.institution_id := null;
    new.institution_name := null;
    new.state_of_admission := null;
    new.residential_state := null;
    new.preferred_region_state := null;
  end if;

  if v_state is not null then
    select c.zone_org_id,c.union_org_id
      into v_zone,v_union
    from public.org_state_coverage c
    where lower(c.state_name)=lower(v_state)
    limit 1;
  end if;

  new.assigned_zone_id := v_zone;
  new.assigned_union_id := v_union;
  new.regional_assignment_status :=
    case
      when new.member_category='student' and new.institution_id is null then 'needs_review'
      when v_zone is not null and v_union is not null then 'classified'
      else 'unclassified'
    end;

  new.profile_completed :=
    char_length(btrim(coalesce(new.display_name,''))) >= 2
    and (
      (new.member_category='student'
        and new.institution_id is not null
        and v_zone is not null
        and v_union is not null)
      or
      (new.member_category='non_student'
        and new.residential_state is not null
        and new.preferred_region_state is not null
        and v_zone is not null
        and v_union is not null)
    );

  return new;
end;
$function$;

-- Populate the durable profile at Auth signup using metadata only as input.
-- The trigger above verifies the institution ID and derives official region data.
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
      (id,display_name,phone,member_category,institution_id,course_of_study,level_of_study)
    values
      (new.id,left(candidate_name,120),nullif(btrim(metadata->>'phone'),''),category,
       institution_uuid,nullif(btrim(metadata->>'course_of_study'),''),
       nullif(btrim(metadata->>'level_of_study'),''))
    on conflict (id) do nothing;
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

-- Include institution_id in the trigger column list. The earlier trigger was
-- created before the institution_id column existed.
drop trigger if exists profiles_assign_region on public.profiles;
create trigger profiles_assign_region
before insert or update of member_category,institution_id,state_of_admission,residential_state,preferred_region_state
on public.profiles
for each row execute function private.assign_profile_region();

-- Re-run the classification trigger for existing profiles so all rows use the
-- same authoritative derivation rules.
update public.profiles set institution_id=institution_id;
