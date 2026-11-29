-- Expose only safe member identity fields for story/feed author rendering.
-- The base profiles table remains row-scoped to the signed-in member.
create or replace view public.member_public_profiles
with (security_barrier=true)
as
select id,display_name,avatar_url
from public.profiles
where profile_completed=true;

grant select on public.member_public_profiles to authenticated;

-- Keep the public RPC as SECURITY INVOKER. The private SECURITY DEFINER helper
-- derives the actor from auth.uid(), so callers cannot submit on another user's behalf.
create or replace function private.submit_member_institution_request(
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

revoke all on function private.submit_member_institution_request(text,text,text,text,text,text)
  from public,anon;
grant execute on function private.submit_member_institution_request(text,text,text,text,text,text)
  to authenticated;

create or replace function public.submit_member_institution_request(
  p_official_name text,
  p_institution_category text,
  p_ownership text,
  p_state_name text,
  p_city_town text,
  p_reason text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.submit_member_institution_request(
    p_official_name,p_institution_category,p_ownership,p_state_name,p_city_town,p_reason
  );
$function$;

revoke all on function public.submit_member_institution_request(text,text,text,text,text,text)
  from public,anon;
grant execute on function public.submit_member_institution_request(text,text,text,text,text,text)
  to authenticated;
