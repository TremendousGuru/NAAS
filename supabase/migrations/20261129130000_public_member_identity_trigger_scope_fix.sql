-- Profile completion can be recomputed by the regional trigger when an
-- institution/category/region field changes. Include those columns so the
-- public identity projection remains synchronized after approval.
drop trigger if exists profiles_sync_public_identity on public.profiles;
create trigger profiles_sync_public_identity
after insert
or update of display_name,avatar_url,profile_completed,institution_id,member_category,state_of_admission,residential_state,preferred_region_state
or delete
on public.profiles
for each row execute function private.sync_member_public_profile();
