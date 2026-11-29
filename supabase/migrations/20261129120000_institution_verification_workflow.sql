-- NAASCONNECT: separate pending tertiary-institution verification workflow.
-- The 98 review candidates are intentionally isolated from the approved directory.
create table if not exists public.tertiary_institutions (
  id uuid primary key default gen_random_uuid(),
  institution_code text not null unique check (char_length(btrim(institution_code)) between 3 and 40),
  official_name text not null check (char_length(btrim(official_name)) between 2 and 240),
  common_name text,
  institution_category text not null,
  ownership text not null,
  state_name text not null,
  city_town text,
  official_website text,
  website_verification text,
  operational_status text,
  accreditation_recognition text,
  source text,
  former_names_aliases text,
  notes_conflicts text,
  zone_org_id uuid references public.org_units(id) on delete restrict,
  union_org_id uuid references public.org_units(id) on delete restrict,
  regional_assignment_status text not null default 'classified' check (regional_assignment_status in ('classified','needs_review')),
  verification_status text not null default 'approved' check (verification_status = 'approved'),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tertiary_institutions_state_idx on public.tertiary_institutions(state_name);
create index if not exists tertiary_institutions_zone_idx on public.tertiary_institutions(zone_org_id);
create index if not exists tertiary_institutions_union_idx on public.tertiary_institutions(union_org_id);
alter table public.tertiary_institutions enable row level security;
drop policy if exists tertiary_institutions_authenticated_read on public.tertiary_institutions;
create policy tertiary_institutions_authenticated_read on public.tertiary_institutions
 for select to authenticated using (true);
revoke all on public.tertiary_institutions from anon, public;
grant select on public.tertiary_institutions to authenticated;

create table if not exists public.institution_verification_queue (
  id uuid primary key default gen_random_uuid(),
  source_institution_code text not null unique check (char_length(btrim(source_institution_code)) between 3 and 40),
  official_name text not null check (char_length(btrim(official_name)) between 2 and 240),
  common_name text,
  institution_category text not null,
  ownership text not null,
  state_name text not null,
  city_town text,
  operational_status text not null,
  reason_for_review text not null,
  source text,
  notes_conflicts text,
  zone_org_id uuid references public.org_units(id) on delete restrict,
  union_org_id uuid references public.org_units(id) on delete restrict,
  status text not null default 'pending_zonal_review' check (status in (
    'needs_regional_assignment','pending_zonal_review','under_zonal_review','returned_to_zone',
    'recommended_by_zone','zone_recommended_rejection','under_union_review','submitted_to_national',
    'under_national_review','approved','rejected'
  )),
  zonal_decision text check (zonal_decision is null or zonal_decision in ('recommended_approval','recommended_rejection','returned')),
  zonal_notes text,
  zonal_reviewed_by uuid references auth.users(id) on delete set null,
  zonal_reviewed_at timestamptz,
  union_decision text check (union_decision is null or union_decision in ('endorsed','returned','recommended_rejection')),
  union_notes text,
  union_reviewed_by uuid references auth.users(id) on delete set null,
  union_reviewed_at timestamptz,
  national_decision text check (national_decision is null or national_decision in ('approved','rejected','returned')),
  national_notes text,
  national_reviewed_by uuid references auth.users(id) on delete set null,
  national_reviewed_at timestamptz,
  approved_directory_institution_id uuid references public.tertiary_institutions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint institution_verification_region_pair check (
    (zone_org_id is null and union_org_id is null) or (zone_org_id is not null and union_org_id is not null)
  )
);
create index if not exists institution_verification_state_status_idx on public.institution_verification_queue(state_name,status);
create index if not exists institution_verification_zone_status_idx on public.institution_verification_queue(zone_org_id,status);
create index if not exists institution_verification_union_status_idx on public.institution_verification_queue(union_org_id,status);
create index if not exists institution_verification_created_idx on public.institution_verification_queue(created_at);
alter table public.institution_verification_queue enable row level security;
drop policy if exists institution_verification_scoped_read on public.institution_verification_queue;
create policy institution_verification_scoped_read on public.institution_verification_queue
 for select to authenticated using (
   (zone_org_id is not null and private.can_administer_org(zone_org_id))
   or (zone_org_id is null and exists (
     select 1 from public.org_units n where n.org_type='national' and n.status='active'
       and private.can_administer_org(n.id)
   ))
 );
revoke all on public.institution_verification_queue from anon, public;
grant select on public.institution_verification_queue to authenticated;

create table if not exists public.institution_verification_events (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid not null references public.institution_verification_queue(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text not null check (actor_role in ('zone_admin','union_admin','national_admin')),
  action text not null,
  from_status text,
  to_status text not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists institution_verification_events_queue_idx
 on public.institution_verification_events(queue_id,created_at desc);
alter table public.institution_verification_events enable row level security;
drop policy if exists institution_verification_events_scoped_read on public.institution_verification_events;
create policy institution_verification_events_scoped_read on public.institution_verification_events
 for select to authenticated using (
   exists (select 1 from public.institution_verification_queue q
     where q.id=queue_id and (
       (q.zone_org_id is not null and private.can_administer_org(q.zone_org_id))
       or (q.zone_org_id is null and exists(select 1 from public.org_units n
         where n.org_type='national' and n.status='active' and private.can_administer_org(n.id)))
     ))
 );
revoke all on public.institution_verification_events from anon, public;
grant select on public.institution_verification_events to authenticated;

create or replace function private.assign_institution_verification_region()
returns trigger language plpgsql set search_path=''
as $function$
declare v_state text; v_zone uuid; v_union uuid;
begin
 v_state:=case when lower(btrim(new.state_name)) in ('federal capital territory (fct)','fct') then 'FCT' else btrim(new.state_name) end;
 select c.zone_org_id,c.union_org_id into v_zone,v_union
 from public.org_state_coverage c where lower(c.state_name)=lower(v_state);
 new.zone_org_id:=v_zone;
 new.union_org_id:=v_union;
 if v_zone is null or v_union is null then
   new.status:='needs_regional_assignment';
 elsif new.status='needs_regional_assignment' then
   new.status:='pending_zonal_review';
 end if;
 return new;
end;
$function$;
drop trigger if exists institution_verification_assign_region on public.institution_verification_queue;
create trigger institution_verification_assign_region
 before insert or update of state_name on public.institution_verification_queue
 for each row execute function private.assign_institution_verification_region();

create or replace function private.review_institution_verification(
 p_queue_id uuid, p_action text, p_notes text default null
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_user uuid:=auth.uid();
 v_national uuid;
 v_row public.institution_verification_queue%rowtype;
 v_from text;
 v_to text;
 v_role text;
 v_directory_id uuid;
begin
 if v_user is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_queue_id is null or p_action not in (
   'start_zone_review','recommend_zone_approval','recommend_zone_rejection','return_for_information',
   'start_union_review','endorse_to_national','return_to_zone','start_national_review',
   'approve','reject','return_from_national'
 ) then raise exception 'Invalid verification action' using errcode='22023'; end if;
 select * into v_row from public.institution_verification_queue where id=p_queue_id for update;
 if not found then raise exception 'Pending institution record not found' using errcode='P0002'; end if;
 v_from:=v_row.status;
 select id into v_national from public.org_units where org_type='national' and status='active' order by created_at limit 1;
 if v_national is null then raise exception 'National organization is not configured' using errcode='23514'; end if;

 if p_action in ('start_zone_review','recommend_zone_approval','recommend_zone_rejection','return_for_information') then
   if v_row.zone_org_id is null or not private.can_administer_org(v_row.zone_org_id) then
     raise exception 'Zone administrator authority required' using errcode='42501';
   end if;
   select role into v_role from public.org_memberships
    where user_id=v_user and status='active' and role in ('zone_admin','union_admin','national_admin')
    and (org_id=v_row.zone_org_id or org_id=v_row.union_org_id or org_id=v_national)
    order by case role when 'national_admin' then 1 when 'union_admin' then 2 else 3 end limit 1;
   if p_action='start_zone_review' and v_from in ('pending_zonal_review','returned_to_zone') then
     v_to:='under_zonal_review';
   elsif p_action='recommend_zone_approval' and v_from='under_zonal_review' then
     v_to:='recommended_by_zone';
   elsif p_action='recommend_zone_rejection' and v_from='under_zonal_review' then
     v_to:='zone_recommended_rejection';
   elsif p_action='return_for_information' and v_from='under_zonal_review' and char_length(btrim(coalesce(p_notes,'')))>=10 then
     v_to:='returned_to_zone';
   else raise exception 'This record is not at the required Zone review stage, or a return note is too short' using errcode='23514';
   end if;
   update public.institution_verification_queue set status=v_to,zonal_decision=case p_action
     when 'recommend_zone_approval' then 'recommended_approval'
     when 'recommend_zone_rejection' then 'recommended_rejection'
     when 'return_for_information' then 'returned' else zonal_decision end,
     zonal_notes=coalesce(nullif(btrim(p_notes),''),zonal_notes),zonal_reviewed_by=v_user,zonal_reviewed_at=now()
   where id=p_queue_id;
 elsif p_action in ('start_union_review','endorse_to_national','return_to_zone') then
   if v_row.union_org_id is null or not private.can_administer_org(v_row.union_org_id) then
     raise exception 'Union administrator authority required' using errcode='42501';
   end if;
   select role into v_role from public.org_memberships
    where user_id=v_user and status='active' and role in ('union_admin','national_admin')
    and (org_id=v_row.union_org_id or org_id=v_national)
    order by case role when 'national_admin' then 1 else 2 end limit 1;
   if p_action='start_union_review' and v_from in ('recommended_by_zone','zone_recommended_rejection') then
     v_to:='under_union_review';
   elsif p_action='endorse_to_national' and v_from='under_union_review' then
     v_to:='submitted_to_national';
   elsif p_action='return_to_zone' and v_from='under_union_review' and char_length(btrim(coalesce(p_notes,'')))>=10 then
     v_to:='returned_to_zone';
   else raise exception 'This record is not at the required Union review stage, or a return note is too short' using errcode='23514';
   end if;
   update public.institution_verification_queue set status=v_to,
     union_decision=case p_action when 'endorse_to_national' then 'endorsed' when 'return_to_zone' then 'returned' else union_decision end,
     union_notes=coalesce(nullif(btrim(p_notes),''),union_notes),union_reviewed_by=v_user,union_reviewed_at=now()
   where id=p_queue_id;
 else
   if not private.can_administer_org(v_national) then
     raise exception 'National administrator authority required' using errcode='42501';
   end if;
   select role into v_role from public.org_memberships
    where user_id=v_user and org_id=v_national and status='active' and role='national_admin' limit 1;
   if p_action='start_national_review' and v_from='submitted_to_national' then
     v_to:='under_national_review';
   elsif p_action='approve' and v_from='under_national_review' then
     insert into public.tertiary_institutions(
       institution_code,official_name,common_name,institution_category,ownership,state_name,city_town,
       operational_status,source,notes_conflicts,zone_org_id,union_org_id,approved_by
     ) values (
       v_row.source_institution_code,v_row.official_name,v_row.common_name,v_row.institution_category,
       v_row.ownership,v_row.state_name,v_row.city_town,v_row.operational_status,v_row.source,
       v_row.notes_conflicts,v_row.zone_org_id,v_row.union_org_id,v_user
     ) returning id into v_directory_id;
     v_to:='approved';
   elsif p_action='reject' and v_from='under_national_review' and char_length(btrim(coalesce(p_notes,'')))>=10 then
     v_to:='rejected';
   elsif p_action='return_from_national' and v_from='under_national_review' and char_length(btrim(coalesce(p_notes,'')))>=10 then
     v_to:='returned_to_zone';
   else raise exception 'This record is not at the required National review stage, or a decision note is too short' using errcode='23514';
   end if;
   update public.institution_verification_queue set status=v_to,
     national_decision=case p_action when 'approve' then 'approved' when 'reject' then 'rejected'
       when 'return_from_national' then 'returned' else national_decision end,
     national_notes=coalesce(nullif(btrim(p_notes),''),national_notes),
     national_reviewed_by=v_user,national_reviewed_at=now(),
     approved_directory_institution_id=coalesce(v_directory_id,approved_directory_institution_id)
   where id=p_queue_id;
 end if;

 insert into public.institution_verification_events(queue_id,actor_user_id,actor_role,action,from_status,to_status,notes)
 values(p_queue_id,v_user,coalesce(v_role,'zone_admin'),p_action,v_from,v_to,nullif(btrim(p_notes),'' ));
 return jsonb_build_object('queue_id',p_queue_id,'from_status',v_from,'status',v_to,'directory_institution_id',v_directory_id);
end;
$function$;

create or replace function public.review_institution_verification(p_queue_id uuid,p_action text,p_notes text default null)
returns jsonb language sql set search_path=''
as $function$ select private.review_institution_verification(p_queue_id,p_action,p_notes); $function$;
revoke all on function private.review_institution_verification(uuid,text,text) from public,anon;\ngrant execute on function private.review_institution_verification(uuid,text,text) to authenticated;
revoke all on function public.review_institution_verification(uuid,text,text) from public,anon;
grant execute on function public.review_institution_verification(uuid,text,text) to authenticated;

create or replace function private.touch_institution_verification_updated_at()
returns trigger language plpgsql set search_path=''
as $function$ begin new.updated_at:=now(); return new; end; $function$;
drop trigger if exists institution_verification_touch_updated_at on public.institution_verification_queue;
create trigger institution_verification_touch_updated_at before update on public.institution_verification_queue
for each row execute function private.touch_institution_verification_updated_at();
