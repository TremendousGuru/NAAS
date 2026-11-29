-- Dedicated editorial news system. Community posts remain social updates;
-- event records remain time-bound programmes.

create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null,
  body text not null,
  category text not null default 'News',
  cover_image_path text,
  audience_org_id uuid references public.org_units(id) on delete set null,
  author_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint news_articles_title_length check (char_length(btrim(title)) between 4 and 180),
  constraint news_articles_excerpt_length check (char_length(btrim(excerpt)) between 10 and 500),
  constraint news_articles_body_length check (char_length(btrim(body)) between 20 and 30000)
);

create index if not exists news_articles_published_at_idx
  on public.news_articles(published_at desc)
  where status='published';
create index if not exists news_articles_audience_status_idx
  on public.news_articles(audience_org_id,status,published_at desc);

alter table public.news_articles enable row level security;
grant select on public.news_articles to anon,authenticated;
grant insert,update,delete on public.news_articles to authenticated;

drop policy if exists news_articles_public_read on public.news_articles;
create policy news_articles_public_read
on public.news_articles
for select to anon
using (status='published' and audience_org_id is null);

drop policy if exists news_articles_read on public.news_articles;
create policy news_articles_read
on public.news_articles
for select to authenticated
using (
  (
    status='published'
    and (
      audience_org_id is null
      or exists (
        select 1 from public.org_memberships m
        where m.user_id=(select auth.uid())
          and m.status='active'
          and private.is_org_descendant_or_self(news_articles.audience_org_id,m.org_id)
      )
      or private.can_administer_org(audience_org_id)
    )
  )
  or author_id=(select auth.uid())
  or private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
);

drop policy if exists news_articles_insert on public.news_articles;
create policy news_articles_insert
on public.news_articles
for insert to authenticated
with check (
  author_id=(select auth.uid())
  and status in ('draft','published')
  and (
    (audience_org_id is null and private.can_administer_org(
      (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
    ))
    or (audience_org_id is not null and private.can_administer_org(audience_org_id))
  )
);

drop policy if exists news_articles_update on public.news_articles;
create policy news_articles_update
on public.news_articles
for update to authenticated
using (
  author_id=(select auth.uid())
  or private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
)
with check (
  author_id=(select auth.uid())
  and (
    (audience_org_id is null and private.can_administer_org(
      (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
    ))
    or (audience_org_id is not null and private.can_administer_org(audience_org_id))
  )
);

drop policy if exists news_articles_delete on public.news_articles;
create policy news_articles_delete
on public.news_articles
for delete to authenticated
using (
  author_id=(select auth.uid())
  or private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
);

create or replace function private.touch_news_article_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

drop trigger if exists news_articles_touch_updated_at on public.news_articles;
create trigger news_articles_touch_updated_at
before update on public.news_articles
for each row execute function private.touch_news_article_updated_at();

drop policy if exists community_news_media_read on storage.objects;
create policy community_news_media_read
on storage.objects
for select to anon,authenticated
using (
  bucket_id='community-media'
  and exists (
    select 1 from public.news_articles a
    where a.cover_image_path=objects.name
      and a.status='published'
      and (
        a.audience_org_id is null
        or (
          (select auth.uid()) is not null
          and (
            exists (
              select 1 from public.org_memberships m
              where m.user_id=(select auth.uid())
                and m.status='active'
                and private.is_org_descendant_or_self(a.audience_org_id,m.org_id)
            )
            or private.can_administer_org(a.audience_org_id)
          )
        )
      )
  )
);
