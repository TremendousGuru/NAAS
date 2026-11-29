-- Backward-compatible auth trigger: older signup screens submitted a free-text
-- institution name and state. Resolve exact matches against the approved directory;
-- otherwise create a member verification request without blocking account creation.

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
  institution_name_value text;
  institution_state_value text;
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
    institution_name_value := nullif(btrim(metadata->>'institution_name'),'');
    institution_state_value := nullif(btrim(metadata->>'state_of_admission'),'');
    begin
      institution_uuid := nullif(metadata->>'institution_id','')::uuid;
    exception when others then
      institution_uuid := null;
    end;

    if institution_uuid is not null and not exists (
      select 1 from public.tertiary_institutions ti
      where ti.id=institution_uuid and ti.verification_status='approved'
    ) then
      institution_uuid := null;
    end if;

    -- Legacy form fallback: match an approved official/common name only within
    -- the supplied state to avoid linking a same-named institution elsewhere.
    if institution_uuid is null and institution_name_value is not null and institution_state_value is not null then
      select ti.id into institution_uuid
      from public.tertiary_institutions ti
      where ti.verification_status='approved'
        and ti.state_name=institution_state_value
        and (
          lower(btrim(ti.official_name))=lower(institution_name_value)
          or lower(btrim(coalesce(ti.common_name,'')))=lower(institution_name_value)
        )
      order by case when lower(btrim(ti.official_name))=lower(institution_name_value) then 0 else 1 end
      limit 1;
    end if;

    insert into public.profiles
      (id,display_name,phone,member_category,institution_id,institution_name,course_of_study,level_of_study)
    values
      (new.id,left(candidate_name,120),nullif(btrim(metadata->>'phone'),''),category,
       institution_uuid,institution_name_value,
       nullif(btrim(metadata->>'course_of_study'),''),
       nullif(btrim(metadata->>'level_of_study'),''))
    on conflict (id) do nothing
    returning institution_id into verified_institution_uuid;

    if verified_institution_uuid is null
      and institution_name_value is not null
      and institution_state_value is not null
      and (metadata->>'institution_request'='true' or institution_uuid is null)
    then
      begin
        perform private.create_member_institution_request(
          new.id,
          institution_name_value,
          coalesce(nullif(btrim(metadata->>'institution_category'),''),'Other / not sure'),
          coalesce(nullif(btrim(metadata->>'institution_ownership'),''),'Other / not sure'),
          institution_state_value,
          nullif(btrim(metadata->>'institution_city'),''),
          coalesce(nullif(btrim(metadata->>'institution_request_reason'),''),'Submitted through registration; pending verification.')
        );
      exception when others then
        -- A verification queue failure must never prevent a member account
        -- from being created. The member can retry from profile settings.
        raise warning 'Institution verification request could not be created for member %: %',new.id,sqlerrm;
      end;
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
