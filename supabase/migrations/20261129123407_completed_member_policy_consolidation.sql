-- Consolidate community RLS rules so the completed-profile pathway does
-- not create duplicate permissive policies for the same table/action.

drop policy if exists "Completed members read global community posts" on public.community_posts;
drop policy if exists "Completed members publish global community posts" on public.community_posts;
drop policy if exists community_posts_read on public.community_posts;
drop policy if exists community_posts_insert on public.community_posts;

create policy community_posts_read
on public.community_posts
for select to authenticated
using (
  status='published'
  and (
    (
      audience_org_id is null
      and (
        exists (
          select 1 from public.profiles p
          where p.id=(select auth.uid()) and p.profile_completed=true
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
        and private.is_org_descendant_or_self(community_posts.audience_org_id,scoped_m.org_id)
    )
    or private.can_administer_org(audience_org_id)
  )
);

create policy community_posts_insert
on public.community_posts
for insert to authenticated
with check (
  author_user_id=(select auth.uid())
  and status='published'
  and (
    (
      post_type='member_post'
      and author_org_id is null
      and audience_org_id is null
      and exists (
        select 1 from public.profiles p
        where p.id=(select auth.uid()) and p.profile_completed=true
      )
    )
    or
    (
      post_type='announcement'
      and author_org_id is not null
      and audience_org_id=author_org_id
      and exists (
        select 1 from public.org_units o
        where o.id=community_posts.author_org_id and o.status='active'
      )
      and private.can_administer_org(author_org_id)
    )
  )
);

drop policy if exists "Completed members publish personal statuses" on public.community_statuses;
drop policy if exists "Members and scoped admins create statuses" on public.community_statuses;

create policy "Members and scoped admins create statuses"
on public.community_statuses
for insert to authenticated
with check (
  author_user_id=(select auth.uid())
  and (
    (
      author_org_id is null
      and (
        exists (
          select 1 from public.profiles p
          where p.id=(select auth.uid()) and p.profile_completed=true
        )
        or exists (
          select 1 from public.org_memberships m
          where m.user_id=(select auth.uid()) and m.status='active'
        )
      )
    )
    or (
      author_org_id is not null
      and private.can_administer_org(author_org_id)
    )
  )
);
