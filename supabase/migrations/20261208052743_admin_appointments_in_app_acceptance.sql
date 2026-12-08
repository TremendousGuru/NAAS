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
    'admin_appointment_approved'
  ));

create unique index if not exists user_notifications_admin_appointment_unique
  on public.user_notifications(user_id, notification_type, href)
  where notification_type = 'admin_appointment_approved';

drop policy if exists "Nominees and jurisdiction admins read appointment requests"
  on public.admin_appointment_requests;

create policy "Nominees and jurisdiction admins read appointment requests"
  on public.admin_appointment_requests
  for select
  to authenticated
  using (
    requested_by = (select auth.uid())
    or invited_user_id = (select auth.uid())
    or (
      nominee_user_id = (select auth.uid())
      and status in ('approved', 'invited', 'accepted')
    )
    or exists (
      select 1
      from public.org_admin_seats s
      where s.id = admin_appointment_requests.seat_id
        and private.can_administer_org(s.approval_org_id)
    )
  );

create or replace function private.notify_admin_appointment_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status = 'approved'
     and old.status is distinct from 'approved'
     and new.nominee_user_id is not null then
    insert into public.user_notifications (
      user_id, notification_type, title, body, href
    )
    values (
      new.nominee_user_id,
      'admin_appointment_approved',
      'Your administrator nomination was approved',
      'Sign in to NAASCONNECT to review and accept the appointment. Administrator access stays inactive until you accept.',
      '/admin/invitation?request_id=' || new.id::text
    )
    on conflict do nothing;
  end if;
  return new;
end;
$function$;

revoke all on function private.notify_admin_appointment_approved()
  from public, anon, authenticated;

drop trigger if exists admin_appointment_notify_nominee
  on public.admin_appointment_requests;

create trigger admin_appointment_notify_nominee
  after update of status on public.admin_appointment_requests
  for each row
  execute function private.notify_admin_appointment_approved();

insert into public.user_notifications (
  user_id, notification_type, title, body, href
)
select
  r.nominee_user_id,
  'admin_appointment_approved',
  'Your administrator nomination was approved',
  'Sign in to NAASCONNECT to review and accept the appointment. Administrator access stays inactive until you accept.',
  '/admin/invitation?request_id=' || r.id::text
from public.admin_appointment_requests r
where r.status in ('approved', 'invited')
  and r.nominee_user_id is not null
  and not exists (
    select 1
    from public.user_notifications n
    where n.user_id = r.nominee_user_id
      and n.notification_type = 'admin_appointment_approved'
      and n.href = '/admin/invitation?request_id=' || r.id::text
  )
on conflict do nothing;

commit;
