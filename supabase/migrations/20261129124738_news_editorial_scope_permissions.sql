-- Only administrators who currently control the article's scope may edit
-- or archive it. National administrators retain oversight of public articles.
drop policy if exists news_articles_update on public.news_articles;
create policy news_articles_update
on public.news_articles
for update to authenticated
using (
  private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
)
with check (
  private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
);

drop policy if exists news_articles_delete on public.news_articles;
create policy news_articles_delete
on public.news_articles
for delete to authenticated
using (
  private.can_administer_org(coalesce(
    audience_org_id,
    (select id from public.org_units where org_type='national' and status='active' order by created_at limit 1)
  ))
);
