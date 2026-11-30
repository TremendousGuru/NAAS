-- Prevent deleting an organizational unit from silently turning its
-- scoped news articles into public articles.
alter table public.news_articles
  drop constraint if exists news_articles_audience_org_id_fkey;
alter table public.news_articles
  add constraint news_articles_audience_org_id_fkey
  foreign key (audience_org_id)
  references public.org_units(id)
  on delete restrict;
