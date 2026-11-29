-- National-only manual state assignment for records whose source location is unresolved.
create or replace function private.assign_institution_verification_state(p_queue_id uuid,p_state_name text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_national uuid;
 v_row public.institution_verification_queue%rowtype;
 v_zone uuid;
 v_union uuid;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
 select id into v_national from public.org_units where org_type='national' and status='active' order by created_at limit 1;
 if v_national is null or not private.can_administer_org(v_national) then
   raise exception 'National administrator authority required' using errcode='42501';
 end if;
 if not exists(select 1 from public.org_memberships where user_id=v_user and org_id=v_national and role='national_admin' and status='active') then
   raise exception 'National administrator authority required' using errcode='42501';
 end if;
 select * into v_row from public.institution_verification_queue where id=p_queue_id for update;
 if not found or v_row.status<>'needs_regional_assignment' then
   raise exception 'This record is not awaiting regional assignment' using errcode='23514';
 end if;
 select zone_org_id,union_org_id into v_zone,v_union from public.org_state_coverage
  where lower(state_name)=lower(btrim(p_state_name));
 if v_zone is null or v_union is null then
   raise exception 'Choose a state with an existing NAAS Zone and Union mapping' using errcode='23514';
 end if;
 update public.institution_verification_queue
  set state_name=btrim(p_state_name),zone_org_id=v_zone,union_org_id=v_union,status='pending_zonal_review'
  where id=p_queue_id;
 insert into public.institution_verification_events(queue_id,actor_user_id,actor_role,action,from_status,to_status,notes)
  values(p_queue_id,v_user,'national_admin','assign_verified_state','needs_regional_assignment','pending_zonal_review',
    'State assignment confirmed by National Admin: '||btrim(p_state_name));
 return jsonb_build_object('queue_id',p_queue_id,'state_name',btrim(p_state_name),'zone_org_id',v_zone,'union_org_id',v_union,'status','pending_zonal_review');
end;
$function$;
create or replace function public.assign_institution_verification_state(p_queue_id uuid,p_state_name text)
returns jsonb language sql set search_path=''
as $function$ select private.assign_institution_verification_state(p_queue_id,p_state_name); $function$;
revoke all on function private.assign_institution_verification_state(uuid,text) from public,anon;\ngrant execute on function private.assign_institution_verification_state(uuid,text) to authenticated;
revoke all on function public.assign_institution_verification_state(uuid,text) from public,anon;
grant execute on function public.assign_institution_verification_state(uuid,text) to authenticated;
