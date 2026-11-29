-- Scoped profile directory: membership profiles are distinct from approved organization affiliations.
create or replace function private.get_scoped_profile_directory(
 p_org_id uuid,p_search text default null,p_member_category text default null,
 p_state_name text default null,p_zone_id uuid default null,p_limit integer default 50,p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path=''
as $function$
declare v_actor uuid:=auth.uid();v_org_type text;v_search text:=nullif(btrim(p_search),'');v_items jsonb;v_total bigint;v_zone_ids uuid[];
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_org_id is null or not private.can_administer_org(p_org_id) then raise exception 'You are not authorized to view this member directory' using errcode='42501'; end if;
 if p_limit is null or p_limit<1 or p_limit>100 or p_offset is null or p_offset<0 or p_offset>100000 then raise exception 'Invalid directory pagination' using errcode='22023'; end if;
 if p_member_category is not null and p_member_category not in ('student','non_student') then raise exception 'Invalid member category filter' using errcode='22023'; end if;
 select org_type into v_org_type from public.org_units where id=p_org_id;
 if v_org_type not in ('national','union','zone') then raise exception 'Member directory is available at National, Union and Zone levels' using errcode='22023'; end if;
 if v_search is not null and char_length(v_search)>100 then raise exception 'Search is too long' using errcode='22023'; end if;
 with recursive scoped(id,path) as (
  select id,array[id]::uuid[] from public.org_units where id=p_org_id
  union all select child.id,parent.path||child.id from public.org_units child join scoped parent on child.parent_id=parent.id where not child.id=any(parent.path)
 )
 select coalesce(array_agg(id) filter(where (select org_type from public.org_units where id=scoped.id)='zone'),array[]::uuid[])
 into v_zone_ids from scoped;
 with filtered as (
  select p.id,p.display_name,p.phone,
   coalesce(p.member_category,case when auth_user.raw_user_meta_data->>'member_category' in ('student','non_student') then auth_user.raw_user_meta_data->>'member_category' end) as category,
   p.institution_id,coalesce(p.institution_name,auth_user.raw_user_meta_data->>'institution_name') as institution,
   p.course_of_study,p.level_of_study,p.state_of_admission,p.residential_state,p.preferred_region_state,
   p.profile_completed,p.regional_assignment_status,p.assigned_zone_id,p.assigned_union_id,
   z.name as zone_name,u.name as union_name,coalesce(auth_user.email,'') as email,p.created_at
  from public.profiles p left join public.org_units z on z.id=p.assigned_zone_id
  left join public.org_units u on u.id=p.assigned_union_id left join auth.users auth_user on auth_user.id=p.id
  where (v_org_type='national' or (v_org_type='union' and (p.assigned_union_id=p_org_id or p.assigned_zone_id=any(v_zone_ids))) or (v_org_type='zone' and p.assigned_zone_id=p_org_id))
   and not exists(select 1 from public.org_memberships admin_membership where admin_membership.user_id=p.id and admin_membership.status='active' and admin_membership.role in ('national_admin','union_admin','zone_admin','campus_admin','church_admin'))
   and (p_member_category is null or coalesce(p.member_category,case when auth_user.raw_user_meta_data->>'member_category' in ('student','non_student') then auth_user.raw_user_meta_data->>'member_category' end)=p_member_category)
   and (p_state_name is null or lower(coalesce(p.state_of_admission,p.preferred_region_state,p.residential_state,''))=lower(p_state_name))
   and (p_zone_id is null or p.assigned_zone_id=p_zone_id)
   and (v_search is null or lower(coalesce(p.display_name,'')) like '%'||lower(v_search)||'%' or lower(coalesce(auth_user.email,'')) like '%'||lower(v_search)||'%' or lower(coalesce(p.institution_name,auth_user.raw_user_meta_data->>'institution_name','')) like '%'||lower(v_search)||'%')
 )
 select count(*) into v_total from filtered;
 with filtered as (
  select p.id,p.display_name,p.phone,
   coalesce(p.member_category,case when auth_user.raw_user_meta_data->>'member_category' in ('student','non_student') then auth_user.raw_user_meta_data->>'member_category' end) as category,
   p.institution_id,coalesce(p.institution_name,auth_user.raw_user_meta_data->>'institution_name') as institution,
   p.course_of_study,p.level_of_study,p.state_of_admission,p.residential_state,p.preferred_region_state,
   p.profile_completed,p.regional_assignment_status,p.assigned_zone_id,p.assigned_union_id,
   z.name as zone_name,u.name as union_name,coalesce(auth_user.email,'') as email,p.created_at
  from public.profiles p left join public.org_units z on z.id=p.assigned_zone_id
  left join public.org_units u on u.id=p.assigned_union_id left join auth.users auth_user on auth_user.id=p.id
  where (v_org_type='national' or (v_org_type='union' and (p.assigned_union_id=p_org_id or p.assigned_zone_id=any(v_zone_ids))) or (v_org_type='zone' and p.assigned_zone_id=p_org_id))
   and not exists(select 1 from public.org_memberships admin_membership where admin_membership.user_id=p.id and admin_membership.status='active' and admin_membership.role in ('national_admin','union_admin','zone_admin','campus_admin','church_admin'))
   and (p_member_category is null or coalesce(p.member_category,case when auth_user.raw_user_meta_data->>'member_category' in ('student','non_student') then auth_user.raw_user_meta_data->>'member_category' end)=p_member_category)
   and (p_state_name is null or lower(coalesce(p.state_of_admission,p.preferred_region_state,p.residential_state,''))=lower(p_state_name))
   and (p_zone_id is null or p.assigned_zone_id=p_zone_id)
   and (v_search is null or lower(coalesce(p.display_name,'')) like '%'||lower(v_search)||'%' or lower(coalesce(auth_user.email,'')) like '%'||lower(v_search)||'%' or lower(coalesce(p.institution_name,auth_user.raw_user_meta_data->>'institution_name','')) like '%'||lower(v_search)||'%')
 )
 select coalesce(jsonb_agg(jsonb_build_object('user_id',id,'display_name',coalesce(nullif(btrim(display_name),''),'Name not supplied'),
  'email',email,'phone',phone,'member_category',category,'institution_id',institution_id,'institution_name',institution,
  'course_of_study',course_of_study,'level_of_study',level_of_study,
  'state_name',coalesce(state_of_admission,preferred_region_state,residential_state),
  'profile_completed',profile_completed,'regional_assignment_status',regional_assignment_status,
  'zone_id',assigned_zone_id,'zone_name',zone_name,'union_id',assigned_union_id,'union_name',union_name,'created_at',created_at
 ) order by lower(coalesce(display_name,'')),created_at desc),'[]'::jsonb)
 into v_items from (select * from filtered order by lower(coalesce(display_name,'')),created_at desc limit p_limit offset p_offset) page;
 return jsonb_build_object('organization_id',p_org_id,'scope_type',v_org_type,'total_count',v_total,'limit',p_limit,'offset',p_offset,'items',v_items);
end;
$function$;
create or replace function public.get_scoped_profile_directory(
 p_org_id uuid,p_search text default null,p_member_category text default null,
 p_state_name text default null,p_zone_id uuid default null,p_limit integer default 50,p_offset integer default 0
) returns jsonb language sql stable security invoker set search_path=''
as $function$ select private.get_scoped_profile_directory(p_org_id,p_search,p_member_category,p_state_name,p_zone_id,p_limit,p_offset); $function$;
revoke all on function private.get_scoped_profile_directory(uuid,text,text,text,uuid,integer,integer) from public,anon;
grant execute on function private.get_scoped_profile_directory(uuid,text,text,text,uuid,integer,integer) to authenticated;
revoke all on function public.get_scoped_profile_directory(uuid,text,text,text,uuid,integer,integer) from public,anon;
grant execute on function public.get_scoped_profile_directory(uuid,text,text,text,uuid,integer,integer) to authenticated;
