begin;

alter table public.user_notifications
  drop constraint if exists user_notifications_notification_type_check;

alter table public.user_notifications
  add constraint user_notifications_notification_type_check
  check (notification_type in (
    'event_published',
    'event_registration',
    'event_updated',
    'event_cancelled',
    'admin_appointment_approved',
    'admin_appointment_accepted'
  ));

create unique index if not exists user_notifications_admin_appointment_accepted_unique
  on public.user_notifications(user_id, notification_type, href)
  where notification_type = 'admin_appointment_accepted';

create or replace function private.notify_admin_appointment_accepted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status = 'accepted'
     and old.status is distinct from 'accepted'
     and new.nominee_user_id is not null then
    insert into public.user_notifications (
      user_id, notification_type, title, body, href
    )
    values (
      new.nominee_user_id,
      'admin_appointment_accepted',
      'Welcome to your Union Admin workspace',
      'Your Union Admin appointment is active. Start at the Admin Dashboard and use its navigation to review your assigned Union workspace, including members, organizations, leadership, structure, news, events and any administration actions available to your role. Your permissions remain limited to your assigned Union and approval hierarchy. The Member workspace remains available separately.',
      '/admin?appointment_id=' || new.id::text
    )
    on conflict do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.notify_admin_appointment_accepted()
  from public, anon, authenticated;

drop trigger if exists admin_appointment_notify_appointee_welcome
  on public.admin_appointment_requests;

create trigger admin_appointment_notify_appointee_welcome
  after update of status on public.admin_appointment_requests
  for each row
  execute function private.notify_admin_appointment_accepted();

insert into public.user_notifications (
  user_id, notification_type, title, body, href
)
select
  r.nominee_user_id,
  'admin_appointment_accepted',
  'Welcome to your Union Admin workspace',
  'Your Union Admin appointment is active. Start at the Admin Dashboard and use its navigation to review your assigned Union workspace, including members, organizations, leadership, structure, news, events and any administration actions available to your role. Your permissions remain limited to your assigned Union and approval hierarchy. The Member workspace remains available separately.',
  '/admin?appointment_id=' || r.id::text
from public.admin_appointment_requests r
join public.org_admin_seats s on s.id = r.seat_id
join public.org_memberships m
  on m.org_id = s.org_id
 and m.user_id = r.nominee_user_id
 and m.role = s.admin_role
 and m.status = 'active'
where r.status = 'accepted'
  and s.status = 'active'
  and r.nominee_user_id is not null
on conflict do nothing;

commit;
