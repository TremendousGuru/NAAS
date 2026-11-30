-- Community participation is based on a completed member profile,
-- not a separate campus/church membership approval.
-- Organization announcements remain restricted to scoped administrators.

create policy "Completed members read global community posts"
on public.community_posts
for select to authenticated
using (
  status='published'
  and audience_org_id is null
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.profile_completed=true
  )
);

create policy "Completed members publish global community posts"
on public.community_posts
for insert to authenticated
with check (
  author_user_id=(select auth.uid())
  and post_type='member_post'
  and author_org_id is null
  and audience_org_id is null
  and status='published'
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.profile_completed=true
  )
);

create policy "Completed members publish personal statuses"
on public.community_statuses
for insert to authenticated
with check (
  author_user_id=(select auth.uid())
  and author_org_id is null
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.profile_completed=true
  )
);
