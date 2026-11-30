-- Support first-party image/video uploads for 24-hour member stories.
alter table public.community_statuses
  add column if not exists media_path text;

create index if not exists community_statuses_media_path_idx
  on public.community_statuses(media_path)
  where media_path is not null;

-- Consolidate story and post media visibility in the existing owner/read policy.
drop policy if exists community_media_read on storage.objects;
create policy community_media_read
on storage.objects
for select to authenticated
using (
  bucket_id='community-media'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or exists (
      select 1 from public.community_statuses s
      where s.media_path=objects.name
        and s.expires_at>now()
    )
    or exists (
      select 1 from public.community_posts p
      where p.media_path=objects.name
        and p.status='published'
        and (
          (
            p.audience_org_id is null
            and (
              exists (
                select 1 from public.profiles profile
                where profile.id=(select auth.uid()) and profile.profile_completed=true
              )
              or exists (
                select 1 from public.org_memberships own_m
                where own_m.user_id=(select auth.uid()) and own_m.status='active'
              )
            )
          )
          or exists (
            select 1 from public.org_memberships scoped_m
            where scoped_m.user_id=(select auth.uid())
              and scoped_m.status='active'
              and private.is_org_descendant_or_self(p.audience_org_id,scoped_m.org_id)
          )
          or private.can_administer_org(p.audience_org_id)
        )
    )
  )
);
