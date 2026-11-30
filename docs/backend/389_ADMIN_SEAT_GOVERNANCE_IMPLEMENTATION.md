# 389-seat governance implementation — review gate

## Scope

This branch implements the application-side existing-member nomination selector and includes a review-only SQL package for the database changes. It does not apply any production database writes.

## Live read-only verification (30 November 2026)

The connected Supabase project was queried directly:

- Organizational units: 1 national, 3 unions, 20 zones, 365 campuses.
- Approved tertiary institutions: 365.
- Campus units linked to an institution record: 365.
- Campus units with a Zone parent: 365.
- Campus seats currently present: 0.
- Existing administrator seats: 24 (National + 3 Union + 20 Zone).

This confirms the intended 389 total is achieved by adding 365 seats to the existing 24. It does not require recreating or duplicating institutions.

## Application changes in this branch

- Replaces free-text nominee name/email entry with a searchable selector of eligible existing NAAS accounts.
- The selected account is submitted by its immutable Supabase Auth user UUID.
- The server action calls the new overload `submit_admin_appointment(p_seat_id, p_nominee_user_id)`.
- The selector calls `get_admin_appointment_candidates(p_seat_id)`; the database is responsible for scope, verified email, completed profile, and institution/Zone/Union eligibility.
- The existing invitation Edge Function already supports both new invitees and existing confirmed accounts. Existing users receive a sign-in OTP without creating a duplicate account. No shared default password is issued.

## Database migration applied — 30 November 2026

The owner approved the exact SQL and it was applied successfully to the connected Supabase production project as migration `20261130000713_naasconnect_389_admin_seat_and_member_nomination`. The identical SQL is committed at `supabase/migrations/20261130000713_naasconnect_389_admin_seat_and_member_nomination.sql`. A follow-up migration `20261130000754_fix_admin_nominee_candidate_rpc_return_types` corrected PostgreSQL's `varchar` to `text` return-type mismatch discovered during an authenticated RPC test; it is committed at `supabase/migrations/20261130000754_fix_admin_nominee_candidate_rpc_return_types.sql`.

Post-migration verification passed after the follow-up RPC fix: 389 total seats; 1 National, 3 Union, 20 Zone and 365 Campus; all 365 campus seats are `reserved`; no campus seat has been activated or assigned; both new RPC signatures and the nominee account reference exist.

## Database SQL review gate (completed)

The exact proposed SQL is in:

`docs/backend/389_ADMIN_SEAT_AND_EXISTING_MEMBER_NOMINATION_REVIEW_ONLY.sql`

The applied migration is recorded under `supabase/migrations/`; the original review copy remains under `docs/` for provenance. It:
1. Inserts one reserved `campus_admin` seat per active campus linked to an approved institution, with its parent Zone as the approval authority.
2. Adds `nominee_user_id` to appointment requests.
3. Adds a scoped candidate lookup RPC.
4. Adds an account-ID nomination RPC overload.
5. Asserts 365 campus seats and 389 total seats.

The SQL includes a hard precondition that the approved active campus count is exactly 365, and a final assertion that the total seat count is exactly 389. It does not create users, invite anyone, or activate seats.

## Security and operational notes

- The approval authority is explicit: National approves Union seats, Union approves Zone seats, Zone approves institution seats.
- The candidate lookup and nomination RPC both re-check the actor's active administrator membership at the designated approving organization.
- Candidate records are limited to verified-email, completed member profiles whose assigned geography/institution matches the seat.
- The invitation and acceptance lifecycle remains in the existing JWT-protected Edge Function; its service-role key stays server-side.
- The old email/name nomination RPC remains in place for backward compatibility until the new UI and SQL are approved and deployed together.

## Required before merge/deployment

1. Owner reviews and separately approves the exact SQL file.
2. Convert the reviewed SQL into a timestamped Supabase migration using the repository's Supabase CLI workflow.
3. Apply the migration to the intended Supabase project and verify the 389/365 assertions.
4. Run Supabase security advisors and test each level with dedicated accounts (National→Union, Union→Zone, Zone→Institution).
5. Only then merge/deploy the application branch. Until the new RPC exists, the updated selector cannot complete nominations.
6. Perform real invite/accept tests for both an existing account and a newly invited account.

No administrator accounts or passwords have been created. All 365 new institution seats remain reserved until the approved appointment workflow is completed.
