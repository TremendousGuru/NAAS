begin;

create or replace function private.is_approved_chat_member(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    join public.org_memberships m on m.user_id = u.id and m.status = 'active'
    join public.org_units campus on campus.id = m.org_id
      and campus.org_type = 'campus' and campus.status = 'active'
    join public.tertiary_institutions i on i.id = campus.institution_id
      and i.verification_status = 'approved'
    where u.id = p_user_id
      and u.email_confirmed_at is not null
      and p.profile_completed is true
      and p.institution_id = i.id
  );
$function$;
revoke all on function private.is_approved_chat_member(uuid) from public, anon;
grant execute on function private.is_approved_chat_member(uuid) to authenticated;

create or replace function public.can_use_approved_member_chat()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null and private.is_approved_chat_member(auth.uid());
$function$;
revoke all on function public.can_use_approved_member_chat() from public, anon;
grant execute on function public.can_use_approved_member_chat() to authenticated;

create or replace function private.is_active_national_chat_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.org_units n
    join public.org_memberships m on m.org_id = n.id
    where n.org_type = 'national' and n.status = 'active'
      and m.user_id = auth.uid() and m.role = 'national_admin' and m.status = 'active'
  );
$function$;
revoke all on function private.is_active_national_chat_moderator() from public, anon;
grant execute on function private.is_active_national_chat_moderator() to authenticated;

create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  scope_type text not null check (scope_type in ('national','organization')),
  org_id uuid null references public.org_units(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 500),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chat_rooms_scope_org_check check (
    (scope_type = 'national' and org_id is null)
    or (scope_type = 'organization' and org_id is not null)
  )
);
create unique index if not exists chat_rooms_national_unique
  on public.chat_rooms(scope_type) where scope_type = 'national';
create unique index if not exists chat_rooms_org_unique
  on public.chat_rooms(org_id) where org_id is not null;
create index if not exists chat_rooms_org_active_idx
  on public.chat_rooms(org_id, is_active) where org_id is not null;

create table if not exists public.chat_room_members (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.chat_direct_conversations (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint chat_direct_users_ordered check (user_low < user_high),
  unique (user_low, user_high)
);
create index if not exists chat_direct_high_idx on public.chat_direct_conversations(user_high);

create table if not exists public.chat_user_blocks (
  blocker_user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_user_id, blocked_user_id),
  constraint chat_user_blocks_not_self check (blocker_user_id <> blocked_user_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid null references public.chat_rooms(id) on delete cascade,
  direct_conversation_id uuid null references public.chat_direct_conversations(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  content text null check (content is null or char_length(content) <= 4000),
  attachment_path text null check (attachment_path is null or char_length(attachment_path) <= 500),
  attachment_kind text null check (attachment_kind is null or attachment_kind in ('image','video','audio')),
  moderation_status text not null default 'visible' check (moderation_status in ('visible','hidden')),
  created_at timestamptz not null default now(),
  constraint chat_message_one_destination check (
    (room_id is not null and direct_conversation_id is null)
    or (room_id is null and direct_conversation_id is not null)
  ),
  constraint chat_message_has_content check (
    nullif(btrim(coalesce(content,'')), '') is not null or attachment_path is not null
  ),
  constraint chat_message_attachment_pair check (
    (attachment_path is null and attachment_kind is null)
    or (attachment_path is not null and attachment_kind is not null)
  ),
  constraint chat_message_owner_path check (
    attachment_path is null or split_part(attachment_path, '/', 1) = sender_user_id::text
  )
);
create index if not exists chat_messages_room_feed_idx
  on public.chat_messages(room_id, created_at desc, id desc) where room_id is not null;
create index if not exists chat_messages_direct_feed_idx
  on public.chat_messages(direct_conversation_id, created_at desc, id desc)
  where direct_conversation_id is not null;

do $publication$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'Required Supabase Realtime publication is unavailable';
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    execute 'alter publication supabase_realtime add table public.chat_messages';
  end if;
end
$publication$;

create table if not exists public.chat_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','hate_or_abuse','inappropriate','other')),
  details text null check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  reviewer_user_id uuid null references auth.users(id) on delete set null,
  reviewer_note text null check (reviewer_note is null or char_length(reviewer_note) <= 1000),
  reviewed_at timestamptz null,
  created_at timestamptz not null default now(),
  unique (message_id, reporter_user_id)
);
create index if not exists chat_message_reports_queue_idx
  on public.chat_message_reports(status, created_at desc);

create or replace function private.can_join_chat_room(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_approved_chat_member(p_user_id)
    and exists (
      select 1
      from public.chat_rooms r
      left join public.org_units o on o.id = r.org_id and o.status = 'active'
      join public.profiles p on p.id = p_user_id
      where r.id = p_room_id
        and r.is_active
        and (
          r.scope_type = 'national'
          or o.org_type = 'national'
          or (o.org_type = 'union' and p.assigned_union_id = o.id)
          or (o.org_type = 'zone' and p.assigned_zone_id = o.id)
          or (o.org_type = 'campus' and p.institution_id = o.institution_id)
        )
    );
$function$;
revoke all on function private.can_join_chat_room(uuid, uuid) from public, anon;
grant execute on function private.can_join_chat_room(uuid, uuid) to authenticated;

create or replace function private.can_read_chat_message(p_message_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_approved_chat_member(p_user_id)
    and exists (
      select 1 from public.chat_messages m
      where m.id = p_message_id
        and m.moderation_status = 'visible'
        and (
          (m.room_id is not null and exists (
            select 1 from public.chat_rooms r
            where r.id = m.room_id and r.is_active
              and (
                r.scope_type = 'national'
                or (exists (
                  select 1 from public.chat_room_members rm
                  where rm.room_id = r.id and rm.user_id = p_user_id
                ) and private.can_join_chat_room(r.id, p_user_id))
              )
          ))
          or
          (m.direct_conversation_id is not null and exists (
            select 1
            from public.chat_direct_conversations d
            where d.id = m.direct_conversation_id
              and p_user_id in (d.user_low, d.user_high)
              and private.is_approved_chat_member(d.user_low)
              and private.is_approved_chat_member(d.user_high)
              and not exists (
                select 1 from public.chat_user_blocks b
                where (b.blocker_user_id = d.user_low and b.blocked_user_id = d.user_high)
                   or (b.blocker_user_id = d.user_high and b.blocked_user_id = d.user_low)
              )
          ))
        )
    );
$function$;
revoke all on function private.can_read_chat_message(uuid, uuid) from public, anon;
grant execute on function private.can_read_chat_message(uuid, uuid) to authenticated;

create or replace function public.join_chat_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.can_join_chat_room(p_room_id, auth.uid()) then
    raise exception 'This room is not available to your approved member account'
      using errcode = '42501';
  end if;
  insert into public.chat_room_members(room_id, user_id)
  values (p_room_id, auth.uid())
  on conflict (room_id, user_id) do nothing;
end;
$function$;
revoke all on function public.join_chat_room(uuid) from public, anon;
grant execute on function public.join_chat_room(uuid) to authenticated;

create or replace function public.create_organization_chat_room(p_org_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_id uuid;
  v_name text;
  v_type text;
begin
  if auth.uid() is null or not private.can_administer_org(p_org_id) then
    raise exception 'Only an assigned organization administrator can create its room'
      using errcode = '42501';
  end if;
  select name, org_type into v_name, v_type
  from public.org_units where id = p_org_id and status = 'active';
  if not found or v_type not in ('national','union','zone','campus') then
    raise exception 'Only an active National, Union, Zone or institution can have an official room'
      using errcode = '22023';
  end if;
  insert into public.chat_rooms(scope_type, org_id, name, description, created_by)
  values ('organization', p_org_id, v_name || ' Community',
    'An optional space to connect with members in this organization.', auth.uid())
  on conflict (org_id) where org_id is not null do update set org_id = excluded.org_id
  returning id into v_room_id;
  return v_room_id;
end;
$function$;
revoke all on function public.create_organization_chat_room(uuid) from public, anon;
grant execute on function public.create_organization_chat_room(uuid) to authenticated;

create or replace function public.start_direct_chat(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_low uuid;
  v_high uuid;
  v_id uuid;
begin
  if auth.uid() is null or p_other_user_id is null or p_other_user_id = auth.uid()
    or not private.is_approved_chat_member(auth.uid())
    or not private.is_approved_chat_member(p_other_user_id) then
    raise exception 'Direct chat is available only between approved members'
      using errcode = '42501';
  end if;
  if exists (
    select 1 from public.chat_user_blocks b
    where (b.blocker_user_id = auth.uid() and b.blocked_user_id = p_other_user_id)
       or (b.blocker_user_id = p_other_user_id and b.blocked_user_id = auth.uid())
  ) then
    raise exception 'Direct chat is unavailable'
      using errcode = '42501';
  end if;
  v_low := least(auth.uid(), p_other_user_id);
  v_high := greatest(auth.uid(), p_other_user_id);
  insert into public.chat_direct_conversations(user_low, user_high)
  values (v_low, v_high)
  on conflict (user_low, user_high) do update set user_low = excluded.user_low
  returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.start_direct_chat(uuid) from public, anon;
grant execute on function public.start_direct_chat(uuid) to authenticated;

create or replace function public.get_chat_contacts(p_search text default null)
returns table(user_id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id, p.display_name, p.avatar_url
  from public.member_public_profiles p
  where p.id <> auth.uid()
    and private.is_approved_chat_member(auth.uid())
    and private.is_approved_chat_member(p.id)
    and (nullif(btrim(p_search), '') is null or p.display_name ilike '%' || btrim(p_search) || '%')
    and not exists (
      select 1 from public.chat_user_blocks b
      where (b.blocker_user_id = auth.uid() and b.blocked_user_id = p.id)
         or (b.blocker_user_id = p.id and b.blocked_user_id = auth.uid())
    )
  order by p.display_name
  limit 50;
$function$;
revoke all on function public.get_chat_contacts(text) from public, anon;
grant execute on function public.get_chat_contacts(text) to authenticated;

create or replace function public.block_chat_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or p_user_id is null or p_user_id = auth.uid() then
    raise exception 'Choose another member to block';
  end if;
  insert into public.chat_user_blocks(blocker_user_id, blocked_user_id)
  values (auth.uid(), p_user_id)
  on conflict do nothing;
end;
$function$;
revoke all on function public.block_chat_member(uuid) from public, anon;
grant execute on function public.block_chat_member(uuid) to authenticated;

create or replace function public.review_chat_message_report(
  p_report_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_report public.chat_message_reports%rowtype;
begin
  if auth.uid() is null or p_decision not in ('reviewed','dismissed')
    or char_length(coalesce(p_note,'')) > 1000 then
    raise exception 'Invalid moderation decision'
      using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.org_units n
    join public.org_memberships m on m.org_id = n.id
    where n.org_type = 'national' and n.status = 'active'
      and m.user_id = auth.uid() and m.role = 'national_admin' and m.status = 'active'
  ) then
    raise exception 'Only an active National administrator can review chat reports'
      using errcode = '42501';
  end if;
  select * into v_report
  from public.chat_message_reports
  where id = p_report_id and status = 'open'
  for update;
  if not found then
    raise exception 'This report is no longer open';
  end if;
  if p_decision = 'reviewed' then
    update public.chat_messages set moderation_status = 'hidden'
    where id = v_report.message_id;
  end if;
  update public.chat_message_reports
  set status = p_decision, reviewer_user_id = auth.uid(),
      reviewer_note = nullif(btrim(p_note), ''), reviewed_at = now()
  where id = p_report_id;
end;
$function$;
revoke all on function public.review_chat_message_report(uuid,text,text) from public, anon;
grant execute on function public.review_chat_message_report(uuid,text,text) to authenticated;

create or replace function public.get_chat_moderation_queue()
returns table(
  report_id uuid,
  message_id uuid,
  reason text,
  details text,
  reported_at timestamptz,
  message_content text,
  attachment_path text,
  attachment_kind text,
  sender_user_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.is_active_national_chat_moderator() then
    raise exception 'Only an active National administrator can review chat reports'
      using errcode = '42501';
  end if;
  return query
    select r.id, m.id, r.reason, r.details, r.created_at,
      m.content, m.attachment_path, m.attachment_kind, m.sender_user_id
    from public.chat_message_reports r
    join public.chat_messages m on m.id = r.message_id
    where r.status = 'open'
    order by r.created_at asc
    limit 100;
end;
$function$;
revoke all on function public.get_chat_moderation_queue() from public, anon;
grant execute on function public.get_chat_moderation_queue() to authenticated;

alter table public.chat_rooms enable row level security;
alter table public.chat_room_members enable row level security;
alter table public.chat_direct_conversations enable row level security;
alter table public.chat_user_blocks enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_message_reports enable row level security;

revoke all on public.chat_rooms, public.chat_room_members, public.chat_direct_conversations,
  public.chat_user_blocks, public.chat_messages, public.chat_message_reports from anon, public;
grant select on public.chat_rooms, public.chat_room_members, public.chat_direct_conversations,
  public.chat_messages, public.chat_message_reports to authenticated;
grant insert on public.chat_messages, public.chat_message_reports to authenticated;
grant select, insert, delete on public.chat_user_blocks to authenticated;

create policy chat_rooms_read on public.chat_rooms for select to authenticated
using (is_active and private.can_join_chat_room(id, (select auth.uid())));
create policy chat_room_members_read on public.chat_room_members for select to authenticated
using (user_id = (select auth.uid()));
create policy chat_room_members_join on public.chat_room_members for insert to authenticated
with check (user_id = (select auth.uid()) and private.can_join_chat_room(room_id, (select auth.uid())));
create policy chat_direct_participant_read on public.chat_direct_conversations for select to authenticated
using (
  (select auth.uid()) in (user_low, user_high)
  and private.is_approved_chat_member(user_low)
  and private.is_approved_chat_member(user_high)
  and not exists (
    select 1 from public.chat_user_blocks b
    where (b.blocker_user_id = user_low and b.blocked_user_id = user_high)
       or (b.blocker_user_id = user_high and b.blocked_user_id = user_low)
  )
);
create policy chat_blocks_read_own on public.chat_user_blocks for select to authenticated
using (blocker_user_id = (select auth.uid()));
create policy chat_blocks_insert_own on public.chat_user_blocks for insert to authenticated
with check (blocker_user_id = (select auth.uid()) and blocked_user_id <> (select auth.uid()));
create policy chat_blocks_delete_own on public.chat_user_blocks for delete to authenticated
using (blocker_user_id = (select auth.uid()));

create policy chat_messages_read on public.chat_messages for select to authenticated
using (private.can_read_chat_message(id, (select auth.uid())));
create policy chat_messages_send on public.chat_messages for insert to authenticated
with check (
  sender_user_id = (select auth.uid())
  and private.is_approved_chat_member((select auth.uid()))
  and (room_id is null or private.can_join_chat_room(room_id, (select auth.uid())))
  and (direct_conversation_id is null or exists (
    select 1 from public.chat_direct_conversations d
    where d.id = direct_conversation_id
      and (select auth.uid()) in (d.user_low, d.user_high)
      and private.is_approved_chat_member(d.user_low)
      and private.is_approved_chat_member(d.user_high)
      and not exists (
        select 1 from public.chat_user_blocks b
        where (b.blocker_user_id = d.user_low and b.blocked_user_id = d.user_high)
           or (b.blocker_user_id = d.user_high and b.blocked_user_id = d.user_low)
      )
  ))
);
create policy chat_message_reports_create on public.chat_message_reports for insert to authenticated
with check (
  reporter_user_id = (select auth.uid())
  and exists (
    select 1 from public.chat_messages m
    where m.id = message_id and m.sender_user_id <> (select auth.uid())
  )
  and private.can_read_chat_message(message_id, (select auth.uid()))
);
create policy chat_message_reports_read on public.chat_message_reports for select to authenticated
using (
  reporter_user_id = (select auth.uid())
  or exists (
    select 1 from public.org_units n
    join public.org_memberships m on m.org_id = n.id
    where n.org_type = 'national' and n.status = 'active'
      and m.user_id = (select auth.uid()) and m.role = 'national_admin' and m.status = 'active'
  )
);

insert into public.chat_rooms(scope_type, name, description)
select 'national', 'NAASCONNECT Community', 'One nationwide space to connect, encourage and share ideas.'
where not exists (select 1 from public.chat_rooms where scope_type = 'national');

create table if not exists public.organization_public_profiles (
  org_id uuid primary key references public.org_units(id) on delete cascade,
  slug text not null unique,
  organization_name text not null,
  org_type text not null,
  org_status text not null,
  logo_path text null,
  cover_path text null,
  about text not null default '' check (char_length(about) <= 3000),
  contact_email text null check (contact_email is null or char_length(contact_email) <= 254),
  website_url text null check (website_url is null or char_length(website_url) <= 2048),
  whatsapp_url text null check (whatsapp_url is null or char_length(whatsapp_url) <= 2048),
  is_published boolean not null default false,
  updated_by uuid null references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint organization_public_logo_owner_path check (
    logo_path is null or split_part(logo_path, '/', 1) = org_id::text
  ),
  constraint organization_public_cover_owner_path check (
    cover_path is null or split_part(cover_path, '/', 1) = org_id::text
  )
);
create index if not exists organization_public_profiles_visible_idx
  on public.organization_public_profiles(is_published, org_type, organization_name);
alter table public.organization_public_profiles enable row level security;
revoke all on public.organization_public_profiles from public;
grant select on public.organization_public_profiles to anon, authenticated;

create or replace function private.sync_organization_public_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'DELETE' then
    delete from public.organization_public_profiles where org_id = old.id;
    return old;
  end if;
  insert into public.organization_public_profiles(org_id, slug, organization_name, org_type, org_status)
  values (new.id, new.slug, new.name, new.org_type, new.status)
  on conflict (org_id) do update
    set slug = excluded.slug,
        organization_name = excluded.organization_name,
        org_type = excluded.org_type,
        org_status = excluded.org_status;
  return new;
end;
$function$;
revoke all on function private.sync_organization_public_identity() from public, anon, authenticated;
drop trigger if exists org_units_sync_public_profile on public.org_units;
create trigger org_units_sync_public_profile
after insert or update of slug, name, org_type, status or delete on public.org_units
for each row execute function private.sync_organization_public_identity();

insert into public.organization_public_profiles(org_id, slug, organization_name, org_type, org_status)
select id, slug, name, org_type, status from public.org_units
on conflict (org_id) do update
  set slug = excluded.slug,
      organization_name = excluded.organization_name,
      org_type = excluded.org_type,
      org_status = excluded.org_status;

create policy organization_public_profiles_read on public.organization_public_profiles
for select to anon, authenticated
using (is_published and org_status = 'active');
create policy organization_public_profiles_admin_read on public.organization_public_profiles
for select to authenticated
using (private.can_administer_org(org_id));

create or replace function public.save_organization_public_profile(
  p_org_id uuid,
  p_logo_path text,
  p_cover_path text,
  p_about text,
  p_contact_email text,
  p_website_url text,
  p_whatsapp_url text,
  p_is_published boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.can_administer_org(p_org_id) then
    raise exception 'You are not authorized to update this organization profile'
      using errcode = '42501';
  end if;
  if p_about is null or char_length(p_about) > 3000
    or (p_contact_email is not null and char_length(p_contact_email) > 254)
    or (p_logo_path is not null and split_part(p_logo_path, '/', 1) <> p_org_id::text)
    or (p_cover_path is not null and split_part(p_cover_path, '/', 1) <> p_org_id::text)
    or (p_website_url is not null and p_website_url !~ '^https?://')
    or (p_whatsapp_url is not null and p_whatsapp_url !~ '^https?://') then
    raise exception 'Organization profile contains invalid values'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.org_units where id = p_org_id and status = 'active') then
    raise exception 'Only active organizations can publish a profile'
      using errcode = '22023';
  end if;
  update public.organization_public_profiles
  set logo_path = p_logo_path,
      cover_path = p_cover_path,
      about = btrim(p_about),
      contact_email = nullif(lower(btrim(p_contact_email)), ''),
      website_url = nullif(btrim(p_website_url), ''),
      whatsapp_url = nullif(btrim(p_whatsapp_url), ''),
      is_published = coalesce(p_is_published, false),
      updated_by = auth.uid(),
      updated_at = now()
  where org_id = p_org_id;
end;
$function$;
revoke all on function public.save_organization_public_profile(uuid,text,text,text,text,text,text,boolean) from public, anon;
grant execute on function public.save_organization_public_profile(uuid,text,text,text,text,text,text,boolean) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars','profile-avatars',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists profile_avatar_owner_upload on storage.objects;
create policy profile_avatar_owner_upload on storage.objects for insert to authenticated
with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists profile_avatar_owner_update on storage.objects;
create policy profile_avatar_owner_update on storage.objects for update to authenticated
using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists profile_avatar_owner_delete on storage.objects;
create policy profile_avatar_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('organization-public-media','organization-public-media',false,10485760,
  array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;
grant select on storage.objects to anon, authenticated;
drop policy if exists organization_public_media_published_read on storage.objects;
create policy organization_public_media_published_read on storage.objects for select to anon, authenticated
using (
  bucket_id = 'organization-public-media'
  and exists (
    select 1 from public.organization_public_profiles p
    where p.is_published and p.org_status = 'active'
      and (p.logo_path = objects.name or p.cover_path = objects.name)
  )
);
drop policy if exists organization_public_media_admin_read on storage.objects;
create policy organization_public_media_admin_read on storage.objects for select to authenticated
using (
  bucket_id = 'organization-public-media'
  and exists (
    select 1 from public.organization_public_profiles p
    where p.org_id::text = (storage.foldername(objects.name))[1]
      and private.can_administer_org(p.org_id)
  )
);
drop policy if exists organization_public_media_owner_upload on storage.objects;
create policy organization_public_media_owner_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'organization-public-media'
  and exists (
    select 1 from public.org_units o
    where o.id::text = (storage.foldername(name))[1]
      and o.status = 'active'
      and private.can_administer_org(o.id)
  )
);
drop policy if exists organization_public_media_owner_delete on storage.objects;
create policy organization_public_media_owner_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'organization-public-media'
  and exists (
    select 1 from public.org_units o
    where o.id::text = (storage.foldername(name))[1]
      and private.can_administer_org(o.id)
  )
);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media','chat-media',false,26214400,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/webm','audio/mp4','audio/mpeg','audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = 26214400,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists chat_media_owner_upload on storage.objects;
create policy chat_media_owner_upload on storage.objects for insert to authenticated
with check (
  bucket_id = 'chat-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.is_approved_chat_member((select auth.uid()))
);
drop policy if exists chat_media_owner_read on storage.objects;
create policy chat_media_owner_read on storage.objects for select to authenticated
using (
  bucket_id = 'chat-media'
  and (
    private.is_active_national_chat_moderator()
    or
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.chat_messages m
      where m.attachment_path = objects.name
        and private.can_read_chat_message(m.id, (select auth.uid()))
    )
  )
);
drop policy if exists chat_media_owner_delete on storage.objects;
create policy chat_media_owner_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'chat-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
