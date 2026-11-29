create or replace function public.get_scoped_structure_summary(p_org_id uuid)
returns table(id uuid,parent_id uuid,org_type text,name text,state_name text,status text,member_count bigint,student_count bigint,institution_count bigint)
language plpgsql security definer set search_path=''
as $function$
begin
 if p_org_id is null or not private.can_administer_org(p_org_id) then
   raise exception 'You are not authorized to view this organizational scope' using errcode='42501';
 end if;
 return query
 with recursive scope_tree(id,parent_id,org_type,name,state_name,status) as (
  select o.id,o.parent_id,o.org_type,o.name,o.state_name,o.status
  from public.org_units o where o.id=p_org_id
  union all
  select child.id,child.parent_id,child.org_type,child.name,child.state_name,child.status
  from public.org_units child join scope_tree parent on child.parent_id=parent.id
 )
 select s.id,s.parent_id,s.org_type,s.name,s.state_name,s.status,
  case when s.org_type='zone' then (select count(*) from public.profiles p where p.assigned_zone_id=s.id)
       when s.org_type in ('campus','church') then (select count(*) from public.org_memberships m where m.org_id=s.id and m.status='active') else 0 end,
  case when s.org_type='zone' then (select count(*) from public.profiles p where p.assigned_zone_id=s.id and p.member_category='student') else 0 end,
  case when s.org_type='national' then (select count(*) from public.tertiary_institutions i where i.verification_status='approved')
       when s.org_type='union' then (select count(*) from public.tertiary_institutions i where i.union_org_id=s.id and i.verification_status='approved')
       when s.org_type='zone' then (select count(*) from public.tertiary_institutions i where i.zone_org_id=s.id and i.verification_status='approved')
       else 0 end
 from scope_tree s
 order by case s.org_type when 'national' then 1 when 'union' then 2 when 'zone' then 3 when 'campus' then 4 else 5 end,s.name;
end;
$function$;
revoke all on function public.get_scoped_structure_summary(uuid) from public,anon;
grant execute on function public.get_scoped_structure_summary(uuid) to authenticated;
