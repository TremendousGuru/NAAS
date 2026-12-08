begin;

drop policy if exists "Nominees and jurisdiction admins read appointment requests"
  on public.admin_appointment_requests;

create policy "Nominees and jurisdiction admins read appointment requests"
  on public.admin_appointment_requests
  for select
  to authenticated
  using (
    requested_by = (select auth.uid())
    or invited_user_id = (select auth.uid())
    or exists (
      select 1
      from public.org_admin_seats s
      where s.id = admin_appointment_requests.seat_id
        and private.can_administer_org(s.approval_org_id)
    )
  );

commit;
