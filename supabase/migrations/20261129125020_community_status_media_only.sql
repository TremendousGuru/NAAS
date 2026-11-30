alter table public.community_statuses
  drop constraint if exists community_statuses_content_length;

alter table public.community_statuses
  add constraint community_statuses_content_length
  check (
    char_length(btrim(content)) between 1 and 2000
    or (
      (media_url is not null or media_path is not null)
      and char_length(btrim(content))=0
    )
  );
