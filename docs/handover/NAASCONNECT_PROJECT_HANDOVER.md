# NAASCONNECT Nigeria — Project Handover & Safe Continuation Guide

**Document status:** Maintainer handover baseline  
**Prepared:** 5 December 2026  
**Product:** NAASCONNECT Nigeria (always spell **NAASCONNECT**, not NASCONNECT/NAS Connect)  
**Product baseline:** NAASCONNECT Nigeria V1.0  
**Repository:** https://github.com/TremendousGuru/NAAS  
**Current cumulative branch:** `integration/naasconnect-cumulative`  
**Deployment destination:** Vercel team `Tredex-Texh`, project `naasconnect-tech`  
**Database:** Supabase project `NAAS`, ref `csytneubatlaakpmnsfk`

> This document is an operational handover, not a declaration that the product is finished. It separates what exists in code/database from what has been deployed, verified, and accepted by the owner. Read this document together with `docs/operations/NAASCONNECT_EXECUTION_LEDGER.md` before changing anything.

---

## 1. Executive summary

NAASCONNECT is intended to be the unified digital operating platform for the Nigeria Association of Adventist Students (NAAS). It combines the public website, member experience, institutional directory, regional organizational hierarchy, administrative workspaces, membership governance, community publishing, status stories, news, events, notifications, and leadership/appointment workflows.

The project has a substantial application and database foundation. The live Supabase project is healthy and has a long migration history covering member onboarding, organizational hierarchy, membership review/transfer, community/status, events, news, institutional verification, regional directories, and administrator appointment governance. The current repository branch is a cumulative integration line intended to preserve the previously developed features in one place.

**It is not yet safe to call the platform production-complete.** A Vercel deployment is READY, and the latest recorded nomination-function correction is applied to Supabase, but a READY deployment does not prove all authenticated journeys, role scopes, responsive screens, or approval chains work end-to-end. The next maintainer must finish controlled browser acceptance testing, inspect the member/admin UI against the approved design references, and verify the real nomination-to-appointment workflow with owner-controlled accounts before production promotion.

### Current verified anchors

| Area | Current anchor | Status / qualification |
|---|---|---|
| GitHub | `TremendousGuru/NAAS` | Source of truth for code, migrations-as-source, documentation and history |
| Working branch | `integration/naasconnect-cumulative` | Maintained as the single cumulative integration line; verify branch HEAD before work |
| Latest deployment | `dpl_2zAvmK4aT8WV131bF597gJLwq2Xd` | Vercel state **READY** |
| Deployed source | `4497ad12338c5c0d4e166c3650c9022ffb2d9a76` | `integration/naasconnect-cumulative` |
| Preview URL | https://naasconnect-tech-redvjykd0-tredex-texh.vercel.app | Preview deployment URL; team SSO protection may apply |
| Project domain | https://naasconnect-tech.vercel.app | Configured project domain; do not assume production promotion from this alone |
| Vercel project | `naasconnect-tech` / `prj_FgwdaIsZYFLiXFBvR9dDLUMSpvH5` | Team `Tredex-Texh` |
| Supabase | `NAAS` / `csytneubatlaakpmnsfk` | Region `eu-west-1`, status `ACTIVE_HEALTHY` |
| Latest recorded migration | `20261208052743_admin_appointments_in_app_acceptance` | Applied to live Supabase on 8 Dec 2026 |
| Latest recorded application commit | `4497ad12338c5c0d4e166c3650c9022ffb2d9a76` | Deployment source; re-check GitHub HEAD before new work |

The live deployment record says `READY`; the deployment target field is null (preview/non-production). Do not describe it as a production release or production promotion unless the Vercel deployment record explicitly says so.

---

## 2. Product vision and intended operating model

The goal is one connected system—not separate mini-sites or disconnected admin tools.

### 2.1 Public-facing experience
- NAASCONNECT public landing pages and organizational information.
- Publicly available, appropriately approved news, announcements and events.
- Owner-confirmed Bible and study-guide literature is readable without signing in; future published literature belongs in this same public resources library.
- Clear entry points for member registration/sign-in and administrative sign-in.
- Public content must be driven by approved/published records, not hardcoded demo content.

### 2.2 Member workspace
- A single member identity and profile.
- Member home should be the community feed (canonical route: `/app/community`; `/app` redirects there according to the execution ledger).
- Discover institutions, fellowships/organizations, events, news and relevant community updates.
- Create permitted posts/status updates, interact with content, report content and manage account/profile.
- A member who is also an administrator remains a member and must be able to access the member workspace; admin privileges are checked independently.
- The approved mobile shortcut pattern is **Home, Explore, Create, Updates, More**. Secondary destinations belong in the More destination/sheet rather than duplicating every destination in the primary bar.

### 2.3 Administrative workspaces
Role-scoped workspaces are intended for:
- National administration
- Union administration
- Zonal administration
- Campus/institution administration (the institution is the campus record)
- Church administration where supported by the organizational model
- Executive/leadership management and handover workflows

Administrators must only see and act within their assigned jurisdiction. A visible navigation item is not authorization; server-side role checks and Supabase RLS remain authoritative.

### 2.4 Organizational hierarchy
The approved national hierarchy is:
- 1 National organization
- 3 Unions: Eastern Nigerian Union Conference, Northern Nigerian Union Conference, Western Nigerian Union Conference
- 20 Zones distributed under the three Unions
- 365 approved tertiary institutions, each mapped to its Zone and Union
- Individual student and non-student members classified by their institution or preferred administrative region

The institution and campus are the same underlying institutional identity in this product. Do not create a second independent institution list or duplicate a tertiary institution merely to create a campus workspace. Existing institution records should be linked to their corresponding campus organizational units.

### 2.5 Approved and pending institution registers
These registers are intentionally separate:
- **365 approved institutions**: authoritative directory for member selection, campus identity and regional classification.
- **98 pending institution verification records**: separate review queue, not eligible to be silently mixed into the approved directory.

The pending register uses a verification workflow. Its intended review chain is Zone investigation/recommendation → Union review/endorsement → National final decision. A pending institution must not be represented as approved until the workflow reaches its authorized final state.

### 2.6 Membership and classification model
A member account/profile, an institution identity, a regional classification, an organization membership and an administrative appointment are different concepts:
1. Supabase Auth establishes the user identity.
2. The member profile stores personal details and classification.
3. The selected approved institution identifies the member's campus and its Zone/Union.
4. Organization membership records affiliation/status and controls specific participation workflows.
5. Administrator seats and appointment requests govern administrative privileges separately.

The desired UX is that a student selects an approved institution during registration/profile completion and the system resolves institution, state, Zone and Union automatically. The same institution directory must be used consistently; avoid free-text institution duplication. A non-student is classified through the permitted preferred-region flow. An incomplete profile must not be manually assigned to a jurisdiction simply to make the user appear eligible.

---

## 3. Architecture and technology

### 3.1 Application stack
The checked repository `package.json` identifies:
- Next.js `^15.5.6`
- React / React DOM `^19.1.1`
- TypeScript `^5.7.2`
- Supabase JS `^2.57.0`
- Supabase SSR `^0.7.0`
- Lucide React `^0.468.0`
- Tailwind CSS `^4.0.0`
- Playwright `1.55.0`

Scripts:
- `npm run dev` — local development
- `npm run build` — Next.js production build
- `npm run typecheck` — TypeScript check
- `npm run test:e2e` — Playwright end-to-end suite

Use the lockfile committed in the repo and the package manager indicated by it. Do not casually upgrade Next.js, React, Supabase packages, Node runtime or Playwright during a feature task. Confirm the Vercel Node runtime and local CI runtime are compatible before changing runtime settings.

### 3.2 High-level architecture
- **Next.js application**: public routes, authenticated member routes, administrative routes, server actions and shared UI components.
- **Supabase Auth**: authentication, sessions and email confirmation.
- **Supabase Postgres**: profiles, organizations, institution directory, memberships, governance, community, news, events and notifications.
- **RLS and server-side authorization**: enforce member/admin scope. Never trust client-provided role, org ID, jurisdiction or seat eligibility.
- **Vercel**: build, preview deployments, project domains and runtime hosting.
- **GitHub**: canonical source repository, PR history, migrations source and execution documentation.

### 3.3 Key application route families
These are known route families from the execution ledger and previous implementation records; inspect the current branch before assuming a route has not changed:
- Public: `/`, `/login`, `/portals`, `/community`, `/events`, `/news`, About/organization pages.
- Member: `/app`, `/app/community`, `/app/settings`, member directory/discovery, notifications, news, events, resources and profile pages.
- Administration: `/admin`, `/admin/structure`, `/admin/onboarding`, organization management, leadership/executives, verification, news desk and events management.

Use the current route tree and navigation components as the definitive list; the above is a guide, not a substitute for inspection.

---

## 4. Current data and database state

**Last detailed row-count snapshot recorded in the execution ledger: 30 November 2026.** The Supabase project and migration history were re-checked on 5 December 2026; exact row counts below are not newly re-counted on 5 December and should be refreshed read-only before operational decisions.

### 4.1 Last recorded live snapshot (30 Nov 2026)

| Dataset | Last recorded value |
|---|---:|
| Approved tertiary institutions | 365 |
| Pending institution verification queue | 98 |
| Approved institutions missing Zone/Union mapping | 0 |
| Approved institutions without linked campus org unit | 0 |
| Duplicate campus org-unit links for approved institutions | 0 |
| Organizational units: National | 1 |
| Organizational units: Union | 3 |
| Organizational units: Zone | 20 |
| Organizational units: Campus | 365 |
| Total administrator seats | 389 |
| Reserved seats | 388 |
| Active seats | 1 (National) |
| Pending appointment requests | 0 |
| Profiles | 4 |
| Completed/classified profiles | 3 |
| Profiles without regional classification | 1 |
| Active org memberships | 3 (1 National Admin, 2 campus members) |
| Active Union administrators | 0 |
| Active Zone administrators | 0 |
| Community statuses | 1 |
| Community posts | 2 |
| Published events | 0 |
| Published news articles | 0 |
| Notifications | 0 |

Counts are a dated snapshot, not hardcoded constants. Always run read-only SQL before relying on them. Do not manufacture content or member records to make empty states look populated.

### 4.2 Administrator seat structure (owner-approved)
The seat model is 389 total:
- 1 National seat
- 3 Union seats
- 20 Zone seats
- 365 Campus/institution seats

The last recorded state was 1 active National seat + 388 reserved seats. Campus seats are reserved positions, not 365 active campus administrators. Seat creation is not the same as appointment or invitation.

### 4.3 Migration history
The live Supabase migration ledger includes (grouped):
- Stage 5 provisional geography and admin seats
- Member onboarding/profile and organization application foundations
- Admin appointment approval engine and RPC hardening
- Leadership handover, executive directories and term management
- Membership transfer, lifecycle, scoped directory and review queues
- Global community statuses and policy hardening
- Batch 1 onboarding eligibility and review
- Batch 2C community
- Batch 2C/2D events, regional hierarchy, event audience scope and notifications
- Institution verification workflow and pending-institution seed batches
- Admin nominee eligibility and exact approval hierarchy
- Institution-to-profile linkage, campus affiliation and verified signup
- Completed-member community participation
- Media stories, public member identity projection and media-only status
- Public calendar and editorial news
- Registration scope enforcement and policy cleanup
- 389-seat governance and nominee RPC return-type correction
- `20261130070517_fix_admin_nomination_valid_candidate_control_flow`

The full live migration ledger is accessible in the Supabase dashboard and through the Supabase migration listing. The checked-in migration source is under `supabase/migrations/`. **Never assume every historical migration file is present or that every checked-in migration is unapplied.** Compare exact versions against the live Supabase migration history before any migration operation.

### 4.4 Latest applied database correction
Migration:
`20261130070517_fix_admin_nomination_valid_candidate_control_flow`

Function:
`private.submit_admin_appointment(uuid,uuid)`

Purpose:
- Fixes the valid Union/Zone nominee control-flow defect.
- Branches first on the seat's target organization type, then checks the nominee's eligibility within that branch.
- Prevents a valid Union/Zone nominee from falling through to the unsupported-seat exception.

Preserved safeguards:
- Authentication is mandatory.
- Seat row is locked and seat availability checked.
- Seat target/approver hierarchy is checked.
- Active administrator membership at the approving organization is checked.
- Nominee must have verified email and completed profile.
- Nominee must match the assigned Union/Zone/institution jurisdiction.
- Successful submission creates a pending approval request; it does not immediately activate the seat.
- Existing security-definer/private-schema boundary and grants were not intentionally changed.

The migration is recorded in live Supabase history and its source is committed at:
`supabase/migrations/20261130070517_fix_admin_nomination_valid_candidate_control_flow.sql`

A real authenticated National Admin nomination and the full downstream approval/invitation/acceptance chain still require end-to-end testing. Do not claim the fix has passed that workflow until tested.

---

## 5. Administrator appointment and invitation model

The approved model does **not** use shared/default passwords or manually created duplicate Auth identities.

### Intended appointment flow
1. An authorized administrator opens the reserved seat in their jurisdiction.
2. The candidate picker searches existing, eligible NAAS member profiles.
3. The administrator selects the existing member account (immutable Auth user ID, not a free-text email/name).
4. The server/database rechecks authority, seat status, confirmed email, completed profile, active membership in an approved ASF/chapter campus, approved institution status and matching jurisdiction (DEC-018).
5. A nomination request is created and the seat moves to pending approval.
6. The designated higher authority reviews and approves/rejects according to the hierarchy.
7. Approval creates an in-app notification for the nominee. An optional passwordless email sign-in link may supplement it, but email is not required for acceptance.
8. The nominee signs in to their existing confirmed account, reviews the appointment in-app and explicitly accepts it. Their existing password, member profile and member access remain unchanged.
9. The seat becomes active only after the required final transition.
10. Every state change should be auditable.

### Approval chain
- National Admin nominates Union Admin appointees.
- Union Admin nominates Zone Admin appointees.
- Zone Admin nominates Campus/institution (ASF/chapter) Admin appointees.
- The designated authority in each approval scope reviews the request; secure invitation and acceptance are still required before activation.

Each organization's authorized Admin/President may configure its EXCO and nominate eligible ASF members to positions. The immediate parent authority reviews EXCO appointments before activation: National reviews Union EXCO, Union reviews Zone EXCO, and Zone reviews Campus/ASF EXCO. National EXCO and future National leadership transitions are deferred until the authorized National oversight body is formally named; no National Admin may self-approve or bypass this boundary (DEC-019/020).

Do not bypass the approval hierarchy. Do not create a seat ad hoc if the approved seat already exists. Do not activate a seat at nomination time. Do not email or store a shared password. Invite the existing member identity and let the person authenticate with their existing credentials.

### Current known operational limitation
The database function defect was corrected on 30 November 2026. The previous UI error text (“The nomination could not be submitted. Confirm your authority and that the seat is still reserved”) was generic and obscured the real RPC failure. The follow-up migration `20261208004723_admin_appointments_require_active_asf_membership.sql` is applied to the connected Supabase project. It enforces confirmed email, completed profile, active membership in an approved ASF/chapter campus and matching jurisdiction in both candidate lookup and nomination submission. The functions and authenticated execute grants were verified after application. If a candidate list is empty, inspect membership, classification and eligibility rather than relaxing security checks.

The onboarding UI must disambiguate its `org_units` embeds with the `org_admin_seats_org_id_fkey` relationship. `org_admin_seats` also references `org_units` through `approval_org_id`; omitting the target-seat foreign key causes PostgREST `PGRST201` and prevents the reserved-seat and appointment-request lists from loading. This selector fix was recorded on 8 December 2026.

The owner approved applying the forward-only in-app acceptance migration. Supabase applied version `20261208052743_admin_appointments_in_app_acceptance`; the migration adds nominee-only read access, creates an approval notification, and backfills the notice for existing eligible requests. The `admin-appointment` Edge Function is deployed as version 10 with JWT verification enabled.

Migration `20261208060017_admin_appointment_acceptance_welcome_notification` is also applied. It adds a deduplicated in-app welcome notice after the database records acceptance, seat activation and matching active membership. It does not send an active-access welcome for an appointment that is merely approved.

The owner confirmed Supabase's built-in SMTP is in use during development, with custom SMTP deferred until public-launch preparation or Church Leaders' approval. Supabase's built-in SMTP sends only to pre-authorized Supabase organization team addresses; NAASCONNECT/ASF membership does not grant this access, and members must not be added to the Supabase team to bypass the restriction. See [Supabase Auth custom SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp).

The Union Admin nominee has now accepted successfully through the refreshed local preview. Supabase confirms the appointment is `accepted`, the seat is `active`, and the nominee's matching `union_admin` membership is `active`. Edge Function version 10 returned HTTP 200 at 06:06:27 UTC. The acceptance trigger created the deduplicated “Welcome to your Union Admin workspace” notification with a dashboard link and guidance about navigation, Union scope and the separate Member workspace. This controlled nominee acceptance is verified; the Next.js frontend remains local and is not deployed to Vercel.

The local implementation also avoids changing an existing member's profile when an Auth link returns and replaces the separate profile/password form with one appointment confirmation. Email delivery is optional for this workflow and remains constrained by the current built-in SMTP setup. Do not claim the live end-to-end appointment works until the migration/function are deployed and a controlled nominee acceptance test passes.

---

## 6. UI/UX design decisions that must be preserved

The owner explicitly approved two related visual systems. They should be consistent across every page in their workspace, not applied only to one landing page.

### 6.1 Member workspace design
- Forest green primary brand: approximately `#1A4331` / `#1E4D38`.
- Warm mustard gold accent: approximately `#C4A449` / `#D4AF37`.
- White cards/navigation; cool light-gray workspace canvas.
- Clean geometric sans-serif typography.
- Desktop: top brand/search/utility bar, left primary navigation, central community feed and right contextual rail where appropriate.
- Mobile: community header, horizontally scrollable story/status strip, post composer, social feed cards, fixed bottom shortcuts.
- Stories should feel familiar to WhatsApp-style status: circular avatars/rings, grouped updates, full-screen media viewer, progress, next/previous, pause and close interactions where implemented.
- Post cards should support readable author/time/caption, media/flyer presentation and actions.
- Events and news should use editorial visual cards and detail pages rather than plain placeholder lists.

**Member navigation standard:** Home, Explore, Create, Updates, More. Home is the canonical community feed. Do not add both Home and Community as duplicate primary destinations. More is the home for secondary routes (directories, settings, resources, etc.) where appropriate.

### 6.2 National Admin design
- Sidebar: deep forest green (`#153827` / `#1A4331`) with white/sage text and gold active accents.
- Main canvas: soft gray-green/off-white with white cards.
- Top header: role context, search, notifications/messages and administrator identity.
- Desktop: one fixed/shared sidebar and one shared header; no repeated page-level menus.
- Mobile: responsive top bar, role hero/context, category pills/sections and fixed bottom admin shortcuts (National, Orgs, Queue, More) where appropriate.
- Cards for scope, queues, lifecycle, KPI summaries and empty states should be consistent.
- Empty states must display actual database counts and clear explanations, not demo values.

### 6.3 Cross-workspace rules
- Use one shared shell/navigation system per workspace.
- Do not repeat menu links across page headers, sidebars, bottom bars and cards unless a contextual action genuinely requires it.
- Use fluid/responsive sizing rather than fixed desktop dimensions; avoid horizontal overflow.
- Respect mobile safe areas and fixed bottom navigation.
- Maintain accessible labels, focus states, keyboard navigation, contrast and touch targets.
- Use Lucide icon style consistently.
- Do not replace the official NAASCONNECT logo or Adventist/NAAS emblem assets. These are distinct identities and should not be conflated or stretched.
- Avoid clutter, excessive gradients/glow, decorative brush effects and unnecessary animation.
- A successful build does not prove the visual pattern is consistent. Inspect each route at narrow mobile, tablet and desktop breakpoints.

### 6.4 UI status and caution
The execution ledger records shared navigation, canonical member feed routing, mobile shortcut patterns, member/admin workspace shells, admin emblem correction and navigation cleanup. However, the owner previously reported that the approved member design did not appear consistently across the member workspace. Treat visual consistency across **all** member pages and **all** admin pages as an acceptance task until verified in an authenticated browser. Do not assume the design is complete merely because the shared shell exists.

---

## 7. Feature inventory: built foundation vs completion work

The following is a cautious status assessment based on the execution ledger, live migration history and recorded deployment evidence.

| Feature/domain | Foundation present | Still required before calling complete |
|---|---|---|
| Public website and portal entry | Yes | Route-by-route visual/functional checks; verify links and production domain |
| Supabase authentication | Yes | Test signup, email confirmation, login, logout, reset, session expiry and redirect allowlist |
| Member profile/onboarding | Yes | Verify institution picker, incomplete profile handling, classification and directory propagation |
| 365 institution directory | Yes | Verify search/filter and consistency in signup, profile, directories and admin |
| 98 pending institutions | Yes | Test state/Zone grouping, assignment, Zone→Union→National review and approval outcomes |
| National/Union/Zone hierarchy | Yes | Verify actual mappings, scoped views, parent-child navigation and no cross-scope leakage |
| 389 admin seats | Yes | Recount live, verify all 365 campus seats and 24 higher-level seats, test each status transition |
| Admin nomination RPC correction | Applied | Test with authorized National/Union/Zone accounts and eligible member accounts |
| Approval/invitation/acceptance | Foundation present | Complete end-to-end secure invitation, acceptance, role activation and audit trail |
| Member workspace shared shell | Present in cumulative history | Verify every member route uses approved design and navigation |
| National Admin shared shell | Present in cumulative history | Verify every admin route and mobile navigation; inspect logo/brand alignment |
| Membership directory/reviews/transfers | Database and route foundation | Test create/review/approve/reject/transfer/history with scoped accounts |
| Community posts/moderation | Foundation present | Test permissions, media, report/review/moderation and audience distribution |
| 24-hour statuses/stories | Database and UI foundation | Test uploads, story grouping/viewer, expiry, author identity, audience and mobile controls |
| News/editorial publishing | Database and route foundation | Test create/edit/submit/approve/publish/unpublish/public article and audience permissions |
| Events/calendar/registration | Database and route foundation | Test submissions, approval, capacity/deadlines, registrations, attendance and notifications |
| Notifications | Schema/workflow foundation | Test delivery, audience, deduplication, read/unread, navigation and failure states |
| Leadership/executive management | Foundation present | Test term lifecycle, nominations, handover, role revocation and audit |
| Security/RLS | Many hardening migrations present | Run Supabase advisors and role-based negative tests; verify no unauthorized read/write |
| Production release | Not established by current preview | Production deployment, domain/auth redirects, backups, smoke tests and owner acceptance |

---

## 8. Known limitations, major risks and how to resolve them

### P0 — Authenticated end-to-end verification is incomplete
**Risk:** A green build or Vercel READY status can coexist with login, profile, RLS or role-workflow failures.

**Resolution:**
- Use owner-controlled test identities for ordinary student, non-student, National Admin, Union Admin, Zone Admin and campus admin.
- Run a scripted browser journey for each role.
- Record screenshots, console errors, failed requests and exact deployment commit.
- Test both allowed and denied access.
- Do not create fake users or alter real member data to make tests pass.

### P0 — Member workspace UI consistency
**Risk:** The owner has observed older/inconsistent UI across member pages.

**Resolution:**
- Audit every route under the member workspace.
- Ensure the shared shell is the only primary navigation owner.
- Compare the Community route and all secondary pages against the approved green/gold design.
- Test Home/Explore/Create/Updates/More at mobile widths and desktop.
- Fix duplicated links and page-specific navigation, preserving contextual breadcrumbs only where useful.

### P0 — Administrator nomination acceptance
**Risk:** The database control-flow bug is fixed, but the complete workflow has not been proven with a real authorized account.

**Resolution:**
- Refresh live seat counts and authority assignments read-only.
- Confirm the National account has an active National approving membership.
- Confirm nominee email verified, profile completed, institution/region classification correct and matching the target seat.
- Test a Union nomination first; confirm pending approval and no premature activation.
- Test Zone and Campus only with the corresponding higher-level approver.
- Test invitation/acceptance and role activation after approval.
- Preserve the exact database error in protected server logs; never expose SQL/internal error details to end users.

### P0 — Single source of truth and branch safety
**Risk:** Previous work was split across feature branches/PRs. Starting from a stale branch can remove UI, institution integration or governance features.

**Resolution:**
- Continue from `integration/naasconnect-cumulative`.
- Before any change, fetch current branch HEAD and read this handover plus the execution ledger.
- Do not create another branch unless necessary; if one is necessary, branch from the latest cumulative HEAD and merge back after review.
- Compare PR/file ancestry and inspect conflicting files manually.
- Do not delete source branches until all work is verified in the cumulative branch and deployment.
- Do not blindly merge stale PRs or choose “ours/theirs” for complex conflicts.
- Record commit SHA, changed paths, checks and deployment in the ledger.

### P1 — Production release and environment alignment
**Risk:** Latest deployment is READY but is not proof of production promotion. Auth redirect allowlists and environment targets must align.

**Resolution:**
- Verify Vercel deployment target and project domain settings.
- Confirm Supabase Auth Site URL and redirect allowlist include intended project domain and required preview callback patterns.
- Confirm required environment variables exist for each target (Production/Preview).
- Trigger deployment only from the cumulative branch and record exact commit.
- Run public and authenticated smoke tests against the exact deployment.
- Promote to production only after owner acceptance and backup readiness.

### P1 — Supabase security advisor warning
The latest recorded security review identified **leaked-password protection disabled**. Recheck current Supabase Auth security settings. Enable only after reviewing the desired password policy and user impact. Do not claim it has been fixed without a fresh advisor check.

### P1 — Empty real data in communication modules
Last detailed snapshot recorded zero published events and zero news articles, with very small community volume. Empty states are legitimate. Do not seed invented public content. Test publishing with clearly marked controlled test content and remove it through approved cleanup after acceptance.

### P1 — Media consistency and upload limits
Prior audit found client-side media size labels and server-side limits did not always match (community/event upload policy). Establish one documented limit per media type and enforce it consistently in client, server action, storage policy and UI. Validate MIME type, file size and ownership; do not rely on filename extension alone.

### P1 — Bible and lesson-study reading experience
The member Resources route previously linked to `/kjv.pdf` and the lesson-study PDF at URLs that returned 404. The current branch now has a public KJV reader at `/resources/bible`, with generated data for the approved 66-book canon, chapter navigation and scripture search; `/resources` is also in the public navigation.

The supplied KJV edition includes the Apocrypha, but the reader exposes the standard 66-book canon only. The owner confirms distribution rights for the supplied literature. The Q4 2026 study guide is now available publicly at `/resources/study-guide` as an embedded, downloadable PDF with a 13-lesson index. New guide publications still follow the National preparation and two-distinct-Union approval process in DEC-017, and all published resources must be publicly readable without an account. The Inter typography specification is applied globally from the root application layout.

### P1 — Institution organization integration
The last recorded snapshot reported all 365 approved institutions mapped and linked to campus org units, correcting the earlier separation. Reconfirm no missing/duplicate mappings. Maintain one canonical institution ID across profile, campus org unit, directories and admin seat.

### P2 — Observability and operational support
Add/verify structured logs for auth errors, RPC failures, notifications, storage uploads, moderation and appointment transitions. Include correlation IDs and safe error codes; never log passwords, access tokens, service-role keys or full sensitive profile details.

---

## 9. Repository map and files to read first

At handover preparation, the root `README.md` and `docs/NAASCONNECT_V1.0.md` were absent. A root README has since been added as a short maintainer entry point. The V1.0 dossier `docs/NAASCONNECT_NIGERIA_COMPLETE_PROJECT_DOSSIER.md` is present and was compiled on 22 November 2026. Read it as the historical product/architecture baseline, alongside this handover and the execution ledger; it is not a current implementation-status report.

| Path / area | Purpose |
|---|---|
| `docs/handover/NAASCONNECT_PROJECT_HANDOVER.md` | This document; maintainer orientation and safe continuation |
| `docs/operations/NAASCONNECT_EXECUTION_LEDGER.md` | Authoritative chronological instruction/action/approval/verification record; read every session |
| `docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql` | Historical review proposal for nomination fix; the applied migration source is in `supabase/migrations/` |
| `supabase/migrations/` | Versioned SQL migration source; compare against live Supabase migration history before any operation |
| `package.json` | Runtime dependencies and scripts |
| `app/` | Next.js route pages, layouts and server actions |
| `components/` | Shared UI, workspace shells, navigation and feature components |
| `public/brand/` and other public asset directories | Approved brand/logo/media assets; preserve names and distinctions |
| `tests/` | Playwright/browser test suites; inspect actual test coverage and configuration |
| `.github/workflows/` | CI and pre-deployment quality gate workflows |
| `scripts/` | Build/deployment and QA scripts |

The above folder names are orientation pointers. Verify exact current files with the GitHub tree before editing. Do not infer that a path exists simply because it is listed as an expected area.

### Important brand assets
- NAASCONNECT wordmark/logo is distinct from the NAAS/Seventh-day Adventist emblem.
- Do not substitute one for the other.
- Keep the approved file names and original assets unless the owner authorizes replacement.
- Use the actual image asset in shared shells; do not replace it with plain text where the approved design calls for the emblem/logo.

---

## 10. External tools and what each one does

### 10.1 GitHub — source control and project memory
**Repository:** https://github.com/TremendousGuru/NAAS  
**Purpose:** application source, PRs, cumulative branch, migration source, documentation, execution ledger and CI checks.

Access:
- The project owner must grant the maintainer GitHub repository access with the least privilege needed.
- For code changes, use a personal GitHub account with repository write access; for protected branch/PR merge, request the appropriate owner permission.
- Never share GitHub passwords, personal access tokens or recovery codes in chat or repository files.
- Use GitHub's approved authentication flow (browser authorization/SSH key or organization-approved credential manager).
- Protect the cumulative branch and default branch with review/status checks where possible.

### 10.2 Supabase — database, Auth and storage
**Project name:** NAAS  
**Project ref:** `csytneubatlaakpmnsfk`  
**Region:** `eu-west-1`  
**Dashboard:** https://supabase.com/dashboard/project/csytneubatlaakpmnsfk

Purpose:
- Postgres database and schema
- Supabase Auth and email confirmation
- RLS and database functions/RPCs
- Storage for approved media (where configured)
- Migration history and database health/security advisors

Access:
- The owner should invite the maintainer through Supabase organization/project access.
- Prefer an individual account and least-privilege role; do not share the owner's login.
- Database password, service-role key, JWT secret and access tokens are secrets. Never put them in this document, GitHub, screenshots, logs or chat.
- Use read-only SQL for inspection. Any production schema/data write must have exact SQL, impact/security review and explicit owner approval, unless it is a previously approved exact migration.
- Before destructive or high-risk work, verify a restorable backup/export and rollback plan. Do not reset or reseed production.

### 10.3 Vercel — build and hosting
**Team:** `Tredex-Texh` (team ID: `team_fdiEyVOQScUiQy6oY4yJKXEx`)  
**Project:** `naasconnect-tech`  
**Project ID:** `prj_FgwdaIsZYFLiXFBvR9dDLUMSpvH5`  
**Dashboard:** https://vercel.com/tredex-texh/naasconnect-tech  
**Project domain:** https://naasconnect-tech.vercel.app

Purpose:
- Deploy Next.js from GitHub
- Preview builds for branches/PRs
- Production deployments and domain aliases
- Environment variables, build logs, runtime logs and deployment status

Latest verified deployment:
- ID: `dpl_2zAvmK4aT8WV131bF597gJLwq2Xd`
- State: `READY`
- Commit: `4497ad12338c5c0d4e166c3650c9022ffb2d9a76`
- Branch: `integration/naasconnect-cumulative`
- Preview: https://naasconnect-tech-redvjykd0-tredex-texh.vercel.app

Access:
- Owner must add the maintainer to the Tredex-Texh team/project.
- Do not use the legacy Vercel projects as substitutes.
- Keep production and preview variables appropriately scoped.
- Never paste decrypted environment values into GitHub or handover documents.

### 10.4 Figma — design reference and collaboration
Previously used Figma file: https://www.figma.com/design/EZE4gU3d6iDRjd0b1adqko  
Purpose: design reference and collaborative UI work. The owner shifted implementation toward direct Vercel/GitHub development due to Figma workflow delays. Figma is not the source of truth for code or live data. Grant access through Figma's own sharing controls; do not share passwords or tokens.

### 10.5 Local development and QA
- Node/npm environment matching the repository and Vercel runtime.
- Playwright for browser-based regression/functional checks.
- GitHub Actions for pre-deployment checks.
- Browser devtools and Vercel logs for console/network/runtime diagnosis.
- Use separate test accounts and clearly marked test data; never use real member accounts for destructive test scenarios.

---

## 11. Environment variables and credential handling

**Never commit actual secrets.** This handover intentionally lists variable names only. The project owner/maintainer should inspect the Vercel Environment Variables screen and local secret manager to obtain/set values.

### Variables observed in the Vercel project (names only)
The Vercel project variable listing included:
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET`
- `SUPABASE_PROJECT_REF`
- `POSTGRES_URL`
- `POSTGRES_PRISMA_URL`
- `POSTGRES_URL_NON_POOLING`
- `POSTGRES_USER`
- `POSTGRES_HOST`
- `POSTGRES_PASSWORD`
- `POSTGRES_DATABASE`
- `POSTGRES_POOLER_HOST)

This list is based on the Vercel environment-variable listing; it does **not** guarantee every variable is required by application code. Search the code for `process.env` references and compare with actual targets/values before adding/removing anything. Some variables were listed only for Production; do not assume Preview has the same complete set.

The canonical URL variable was configured as:
- Key: `NEXT_PUBLIC_SITE_URL`
- Value: `https://naasconnect-tech.vercel.app`
- Targets: Production and Preview
- Comment: canonical NAASCONNECT site URL for authentication callbacks and redirects

Before changing Auth URL configuration, check Supabase Auth Site URL and redirect allowlist. A Vercel environment variable alone does not update Supabase Auth redirect policy.

### Credential access procedure
1. Owner invites maintainer to GitHub, Supabase and Vercel using each provider's own user/team controls.
2. Maintainer signs in using their own identity and MFA.
3. Owner/maintainer stores secret values in Vercel environment variables and an approved password manager/secret manager.
4. Local development uses an ignored `.env.local` populated from the authorized secret store; never commit it.
5. Rotate credentials if they are pasted into chat, committed, logged, or exposed to an unauthorized person.
6. Do not ask the owner to paste passwords, service-role keys or access tokens into the handover document.

**There are no passwords, API keys, tokens, service-role secrets, database passwords or recovery codes in this handover.** A successor must be granted access by the project owner; this document is not an access credential.

---

## 12. Safe developer workflow

### Before making any change
1. Read this handover and the full `docs/operations/NAASCONNECT_EXECUTION_LEDGER.md`.
2. Confirm the active branch and current HEAD in GitHub. The deployment SHA is not automatically the current branch HEAD.
3. Inspect open PRs, branch ancestry and changed paths.
4. Search the relevant route/component/server action/database function before editing.
5. Identify the existing behavior and preserve it unless a requirement explicitly changes it.
6. For database work, inspect live schema, RLS, function definitions and migration history read-only first.

### Branching and merging
- Continue on `integration/naasconnect-cumulative` for ordinary maintenance unless the owner changes the policy.
- If a feature branch is essential, create it from the latest cumulative HEAD, never from an old feature branch or stale main.
- Keep the change focused; merge it back through a reviewed PR.
- Resolve conflicts by understanding both behaviors. Do not use blind conflict resolution.
- Do not delete old branches until their changes are confirmed present in the cumulative branch and the relevant release.
- Update the execution ledger at the start/end of meaningful work.

### Database change safety
- Never run `db reset`, reseed production, delete/recreate tables, or replay historical migrations against the live project.
- Treat applied migrations as immutable history.
- Compare the migration version list in Supabase with checked-in `supabase/migrations/` before applying anything.
- Use new forward-only migration files for approved changes.
- Present exact SQL, affected objects, RLS/security implications and rollback/recovery approach for owner approval.
- No owner approval for one SQL change should be interpreted as blanket permission for future schema/data changes.
- Preserve all 365 approved and 98 pending source records and all existing member data.

### Deployment safety
1. Run typecheck and production build.
2. Run relevant Playwright tests.
3. Inspect GitHub quality gate.
4. Deploy the exact cumulative commit to the Tredex-Texh `naasconnect-tech` project.
5. Verify Vercel READY and exact Git commit SHA.
6. Run public route smoke checks and authenticated role journeys.
7. Verify logs and database side effects.
8. Only then request owner review and production promotion.
9. Record deployment ID, URL, commit, tests and outstanding defects in the ledger.

### Minimum local commands
```bash
npm ci
npm run typecheck
npm run build
npm run test:e2e
```
Use the actual lockfile/package manager; do not run migrations merely as part of a local build.

---

## 13. Recommended completion roadmap

### Phase 1 — Establish a trustworthy release baseline (P0)
- Confirm current cumulative branch HEAD and deployment SHA.
- Confirm latest build, typecheck and GitHub quality gate on the same SHA.
- Confirm environment variables for Preview and Production without exposing values.
- Confirm Supabase Auth URL/redirect allowlist.
- Re-run public route smoke tests and inspect runtime logs.

**Exit condition:** one known commit, one known preview, green build/typecheck/quality gate, documented environment alignment.

### Phase 2 — Complete member identity and institutional workflows (P0)
- Test signup/email confirmation/login and incomplete-profile behavior.
- Search/select institution from the 365 approved list.
- Verify automatic campus, state, Zone and Union classification.
- Verify National/Union/Zone/institution member directory visibility.
- Verify non-student preferred-region classification.
- Verify the 98 pending institutions remain separate and reviewable.

**Exit condition:** a test member is correctly classified and visible only in the expected jurisdictional directories; no duplicate institutions or fabricated data.

### Phase 3 — Complete administration governance (P0)
- Recount all 389 seats and verify status distribution.
- Test National→Union, Union→Zone, Zone→Campus nomination and approval.
- Verify the nominee is an existing eligible member.
- Test secure invitation, acceptance and scoped role activation.
- Verify seat state and audit trail at every stage.
- Verify a lower-level admin cannot act outside scope.

**Exit condition:** full lifecycle passes with controlled test accounts and no premature activation or privilege escalation.

### Phase 4 — Complete UI/UX consistency (P0/P1)
- Audit every member route for the shared member shell.
- Audit every admin route for the shared admin shell.
- Preserve mobile shortcuts and eliminate repeated navigation.
- Test 320/360/390/430px mobile widths, tablet and desktop.
- Verify story viewer, post composer, feed cards, news/event cards and admin empty states.
- Fix logo asset sizing/alignment and keyboard/accessibility issues.

**Exit condition:** owner-approved designs are consistent across every page in their respective workspace, with no mobile overflow or dead controls.

### Phase 5 — Complete communications and event journeys (P1)
- Stories: upload, author identity, expiry, sequential viewer and permissions.
- Posts: create, media, like/comment/share/save where supported, report and moderation.
- News: editorial workflow, scope, publish, public detail and sharing.
- Events: submit, review, publish, register, capacity/deadline and notifications.
- Notifications: correct targeting, deduplication, read state and navigation.

**Exit condition:** each workflow succeeds end-to-end for the intended audience and fails safely for unauthorized users.

### Phase 6 — Security, operations and release (P1)
- Re-run Supabase security/performance advisors.
- Address leaked-password protection warning after policy review.
- Verify RLS with positive and negative tests for every role.
- Check media upload validation and storage policies.
- Confirm backups/export and restore procedure.
- Add monitoring/logging and operational incident notes.
- Obtain owner acceptance and promote a verified deployment.

**Exit condition:** documented security review, recoverable data, complete smoke tests, accepted production release.

---

## 14. Acceptance checklist

A successor should not mark the product complete until these are evidenced:

- [ ] Current code is on the approved cumulative branch and all approved feature history is preserved.
- [ ] Build and TypeScript checks pass on the exact deployed commit.
- [ ] Public routes render and all links/actions work.
- [ ] Member signup, email confirmation, login, logout and reset work.
- [ ] Member profile can be completed and institution/region is classified automatically.
- [ ] 365 approved institutions are searchable and consistently represented.
- [ ] 98 pending institutions remain a separate verification queue and follow the approval chain.
- [ ] Member appears in correct National/Union/Zone/institution directories.
- [ ] Ordinary member cannot access admin-only routes/actions.
- [ ] National, Union, Zone and Campus admin scopes are enforced.
- [ ] 389 seats are present with correct seat types, parent approval orgs and status.
- [ ] National→Union nomination and approval work.
- [ ] Union→Zone nomination and approval work.
- [ ] Zone→Campus nomination and approval work.
- [ ] Secure invitation/acceptance activates the correct existing identity.
- [ ] Member and admin workspace shells are consistent across every page.
- [ ] Mobile bottom navigation works without overlap/overflow.
- [ ] Stories/status, posts, news and events pass full workflows.
- [ ] Notifications target the correct members and organizations.
- [ ] RLS and server actions pass negative authorization tests.
- [ ] No placeholder/sample data is presented as live organizational data.
- [ ] Supabase backup/restore plan is documented and tested where possible.
- [ ] Owner has inspected and accepted the exact production deployment.

---

## 15. Immediate next actions for the incoming maintainer

1. Read the execution ledger from top to bottom, especially the working rules, 389-seat governance, branch reconciliation, current defects and latest journal entries.
2. Confirm `integration/naasconnect-cumulative` HEAD and compare it with deployment commit `4497ad12338c5c0d4e166c3650c9022ffb2d9a76`.
3. Run read-only Supabase checks to refresh the 365/98/389/profile/member counts and verify the latest migration remains applied.
4. Run a fresh typecheck/build and inspect the GitHub quality gate for the same commit.
5. Use an owner-provided authenticated test session to validate member login/workspace first, then National Admin onboarding/nomination.
6. Record every result in `docs/operations/NAASCONNECT_EXECUTION_LEDGER.md` before making broad changes.

**Do not start by redesigning the database, creating a new branch from main, replaying migrations, reseeding institutions, creating shared admin passwords, or replacing the workspace shell.** First establish the exact current state, then close the acceptance gaps in dependency order.

---

## 16. Maintainer handover record

The owner should transfer access directly through GitHub, Supabase, Vercel and Figma. The incoming maintainer should acknowledge:
- They have read this handover and the execution ledger.
- They understand GitHub/Supabase/Vercel have different sources of truth.
- They will not expose or commit credentials.
- They will preserve the 365 approved and 98 pending institution registers and the 389-seat model.
- They will not replay applied migrations or alter production data without the documented approval process.
- They will maintain the cumulative branch and append evidence to the execution ledger.

**End of handover document.**
