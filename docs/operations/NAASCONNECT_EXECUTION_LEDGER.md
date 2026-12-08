# NAASCONNECT Execution Ledger

**Purpose:** Persistent working record for owner instructions, approved decisions, implementation actions, verification evidence, defects, and next steps. Update this file whenever work is started, changed, verified, blocked, or handed off. Do not rely on chat history as the only record.

**Product baseline:** NAASCONNECT Nigeria V1.0  
**Repository:** https://github.com/TremendousGuru/NAAS  
**Authoritative cumulative integration branch (30 Nov 2026):** `integration/naasconnect-cumulative` (created from latest `main`; currently integrating approved PRs in dependency order).  
**Integrated PRs:** [#12 foundation — merged](https://github.com/TremendousGuru/NAAS/pull/12); [#13 workspace UI — merged](https://github.com/TremendousGuru/NAAS/pull/13); [#11 389-seat governance — changes manually reconciled into cumulative branch; PR closed as superseded](https://github.com/TremendousGuru/NAAS/pull/11).  
**Current cumulative branch base:** `main` at `75b100f22eb6af72a1ec4207ced43504eaa556b1`, then PR #12 merge `be96602d3d0933b6978773f488d0bae23d2a7fa6`, then PR #13 merge `81e3ff92608c24fbe86925d94f578c4c4190288d`.

## 1. Working rules — preserve these across sessions

1. The product name is **NAASCONNECT** (N-A-A-S-C-O-N-N-E-C-T). Never write NASCONNECT.
2. GitHub is the source of truth for application code and project documentation. Supabase is the source of truth for live database structure/data. Vercel is the deployment/runtime evidence.
3. Before changing an existing feature, inspect the current branch, related PRs, prior approved instructions, and existing implementation. Do not assume a previous PR or branch is already integrated.
4. Keep a clear distinction between **requested**, **approved**, **implemented**, **committed**, **deployed**, and **verified**. Never mark work complete based on code presence alone.
5. Preserve the existing backend behavior, Supabase queries, authorization, RLS, roles, jurisdiction and data unless a separately reviewed and approved change explicitly requires otherwise.
6. No Supabase schema/data/migration writes without presenting the exact SQL/change and security implications and obtaining the owner's explicit approval. Previously approved/applied changes are recorded in the relevant entry below; that is not blanket permission for future writes.
7. Do not invent organizations, memberships, people, approval records, or successful test results. Distinguish real data from placeholders and empty states.
8. Do not replace approved NAASCONNECT/Adventist assets or alter established product naming without approval.
9. Do not merge, promote to production, or claim deployment success without checking the exact commit, build/deployment status and required smoke tests.
10. At the start of each work session, read this ledger and the current open PR/branch state. At the end, append the work performed, exact files/commit, evidence, unresolved items and next action.
11. **Single cumulative branch policy (owner-approved 30 Nov 2026):** Maintain one authoritative integration branch containing every approved and verified feature, setup, migration source, asset and instruction. Before creating any feature branch, branch from the latest authoritative integration commit. Do not create a parallel branch from an old base. Merge completed work back through a reviewed PR and update the authoritative branch pointer in this ledger. A branch is not authoritative merely because it has the newest commit.
12. **No-loss integration policy:** Before integrating branches, compare ancestry and file-level changes, identify missing commits/assets/migrations and overlapping files, and make a backup/tag or preserve the source refs. Integrate in dependency order; resolve conflicts by preserving both required behaviors, not by blindly choosing ours/theirs. Run repository quality gates and verify exact deployed commit before promoting. Never delete source branches until their changes are confirmed present in the authoritative branch and deployment.
13. **Database safety:** Git branch consolidation must not reset, reseed, or replay Supabase migrations. Treat already-applied migrations as immutable history; add only forward corrective migrations. Take/verify a data backup where supported before any destructive database operation. Never use Git history reconciliation as a reason to alter live data.
14. **Deployment target:** The intended Vercel destination is team **Tredex-Texh**, project **naasconnect-tech**. Do not deploy to the legacy `naasconnect` or `naasconnect-nigeria` projects as a substitute. Verify team/project identity and deployment commit before reporting success.

## 2. Approved workspace design instructions

**Owner instruction (29 Nov 2026):** Apply the newly implemented design pattern consistently across all member-workspace and National Admin pages. Simplify navigation, remove repeated menus/links, place UI elements and icons consistently, and use responsive relative dimensions. Audit before implementation. Preserve the existing backend.

**Approved visual references and scope:**
- The **Community workspace** is the visual reference for member pages.
- The **National Admin workspace** is the visual reference for administrator pages.
- Use one shared shell/navigation system per workspace; do not reintroduce independent page-level navigation or duplicate menus.
- Preserve all existing Supabase queries, authorization, RLS, role scopes, workflow behavior and data semantics while applying the UI.
- Member mobile bottom shortcuts must remain: **Home, Explore, Create, Updates, More**. The More destination sheet contains secondary destinations including Community, membership, directories, events, news, resources and settings.
- Apply the same responsive mobile-navigation approach to administration pages, with role-appropriate destinations. Desktop administration uses one persistent sidebar.
- Use consistent Lucide icons, fluid/responsive dimensions, safe-area-aware mobile navigation and no narrow-screen horizontal overflow.
- The approved Community page is a reference, not permission to redesign or remove its functional workflows.

**Implementation evidence and branch reconciliation:**
- PR #9, `feature/naasconnect-workspace-ui` at `918cd463728ad003825ac7906bbabae27e4b5c31`, contains the forest-green/gold Community refresh, 24-hour stories strip, desktop feed/right rail and National Admin redesign. PR #9 remains open; its base is `feature/naasconnect-institution-affiliation`.
- PR #10, merged at `03043e4ced2d9d8ab3ad9c0cb74f02707cb30c75`, adds the shared member/admin navigation and responsive shell. Its base is `feature/naasconnect-workspace-ui`, and its head was `feature/naasconnect-unified-workspace-system`.
- Current branch graph (30 Nov 2026, rechecked): PR #8 head `feature/naasconnect-institution-affiliation` is based on `main`; PR #9 head `feature/naasconnect-workspace-ui` is 17 commits ahead of PR #8 head; PR #11 head `feature/naasconnect-389-admin-seat-governance` is 23 commits ahead of `integration/naasconnect-safe-integration-20261129` but 113 commits behind PR #8 head, with a shared merge base at `be93f577d78c56a80230fc23ac5b61907a71e2bc`. PR #11 changes overlap with the workspace branch in `app/admin/actions.ts`, `app/admin/layout.tsx`, `app/admin/onboarding/page.tsx`, `app/layout.tsx`, `app/workspace-system.css`, and `components/AdminWorkspaceShell.tsx`, so a blind merge or base retarget is unsafe. PR #8 and #9 represent the cumulative institution/community + UI line; PR #11 contains the 389-seat nominee work and its migrations. Integrate PR #8 → PR #9 → PR #11 (or an equivalent reviewed cumulative branch), preserving main's 8 newer commits and inspecting all overlaps. PR #5, #4 and #2 are historical lines whose functionality must be verified in the cumulative result; do not merge them blindly.
- **Open defect:** Member workspace still displays the older interface in the user's live test. This is not accepted as complete. Reconcile PR #9's approved visual work and PR #10's shared navigation into the active integration path without losing the later Batch 2C/2D, institution directory, authentication, intro, or 389-seat work. Inspect diffs and resolve conflicts deliberately; do not merge stale branches wholesale.

## 3. 389 administrator-seat and nomination governance

**Owner-approved scope:** Preserve the 24 existing National/Union/Zone seats and add 365 reserved Campus seats, for 389 total:
- 1 National
- 3 Union
- 20 Zone
- 365 Campus

**Approval chain:**
- National authority approves Union appointments.
- Union authority approves Zone appointments.
- Zone authority approves Campus/institution appointments.
- A nomination does not itself grant administrator access. Approval, a secure sign-in link and the nominee's confirmation remain separate steps; the existing member account and password are retained.
- Existing NAAS member accounts may be nominated; candidates must have a completed profile, verified email and membership/geographic/institution eligibility matching the seat.
- Do not create duplicate Auth accounts or issue shared/default passwords.

**Applied database work recorded by PR #11 (30 Nov 2026):**
- Migration `20261130000713_naasconnect_389_admin_seat_and_member_nomination` added the 365 campus seats, nominee account reference and scoped candidate/nomination RPCs.
- Follow-up migration `20261130000754_fix_admin_nominee_candidate_rpc_return_types` corrected a PostgreSQL varchar/text return-type mismatch in the candidate RPC.
- PR #11 reports post-migration verification: 389 total seats; 1 National, 3 Union, 20 Zone, 365 Campus; all 365 Campus seats reserved, none activated or assigned.
- The candidate RPC was authenticated-tested after the return-type correction. PR #11 reports zero eligible profiles for the selected Union at that test time because no completed profiles were classified in that Union's jurisdiction.
- No new administrator accounts, passwords, invitations or active appointments were created by this seat-provisioning work.
- The existing Supabase leaked-password-protection warning remains an operational follow-up; do not represent it as fixed.

**Current user-reported defect (30 Nov 2026):**
- From the National Admin onboarding interface, submitting a selected nominee returns: “The nomination could not be submitted. Confirm your authority and that the seat is still reserved”.
- In `app/admin/actions.ts`, `submitAdminAppointment` currently maps every RPC error to `result=submit-failed`, hiding the actual database error from the UI.
- The UI uses `get_admin_appointment_candidates(p_seat_id)` and submits `submit_admin_appointment(p_seat_id, p_nominee_user_id)`.
- The SQL RPC checks seat status, target/approver hierarchy, active administrator membership at the approval organization, nominee verified email, completed profile, and assigned Union/Zone/institution eligibility.
- **Not yet diagnosed:** the exact RPC/database error for the user's failed submission. Do not guess that it is an authority or reserved-seat problem. Inspect Supabase logs and the relevant seat, authority membership and nominee profile using read-only queries first. Improve safe server-side error observability (without exposing sensitive database details to end users), then fix the demonstrated cause.
- Do not alter the 389-seat counts, authority chain, RLS, or production schema while diagnosing. Any further database change requires a separate SQL/security review and explicit owner approval.

## 4. Current PR and deployment state

- PR #11: open draft; head branch `feature/naasconnect-389-admin-seat-governance`; head commit `c8dc886410d2b86ca034db2438fac73a90cecfdd`; base branch `integration/naasconnect-safe-integration-20261129`.
- GitHub combined status for PR #11 head was reported successful for the Vercel checks and `naasconnect/predeploy-quality-gate` at the time of this ledger creation.
- PR #11 describes the requested Vercel team/project as `Tredex-Texh / naasconnect-tech`. Verify the exact current deployment URL and READY status before asking the owner to test or calling it deployed.
- PR #9 remains open and contains the workspace visual redesign; PR #10 is merged into the workspace UI branch, not automatically into PR #11's integration base.
- No merge to `main` or production promotion is implied by the successful PR #11 checks.

## 5. Active work queue (ordered)

### P0 — Diagnose failed National Admin nomination
- [x] Inspect Supabase Postgres logs. Three failed submissions were recorded around 2026-11-30 00:39–00:40 UTC.
- [x] Read the live function definition and group all live seats by target organization type, role, approval organization type and status (read-only).
- [x] Identify the exact control-flow defect: the UNION and ZONE branches combine the organization-type test with the *invalid nominee* predicate in the same IF/ELSIF chain. When a nominee is valid, that condition is false, execution continues through the ELSIF chain, and the ELSE incorrectly raises `This administrator seat type is not supported by this appointment workflow`. The campus branch is structured differently and does not have this specific fall-through.
- [x] Prepare exact corrected function SQL as review-only documentation at `docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql`.
- [x] Owner approved all necessary work and explicitly authorized the nomination correction and safe project recovery on 30 Nov 2026. Apply only a forward migration after preserving the exact proposed SQL and checking the active database migration history.
- [ ] Improve server-side observability so future RPC failures retain actionable error context in protected logs while the user-facing message remains safe.
- [ ] Verify with the same authorized National account and an eligible test nominee; do not create/activate appointments without owner direction.

### P0 — Restore the approved UI across the member workspace
- [x] Compare PR #8, PR #9 and PR #11 ancestry and changed files; identified six overlapping admin/layout/CSS files requiring deliberate reconciliation.
- [ ] Integrate PR #8, then PR #9, then the 389-seat work into one cumulative authoritative branch; preserve the 8 newer main commits and audit historical PR #2/#4/#5 functionality before retiring any branch.
- [ ] Integrate the Community visual reference into the active member workspace, not only the Community route.
- [ ] Ensure all member pages use the shared shell and approved navigation; preserve Home/Explore/Create/Updates/More mobile shortcuts.
- [ ] Ensure the National Admin visual reference and shared responsive admin navigation remain consistent across admin subpages.
- [ ] Preserve current Batch 2C/2D, 365 institution records, 98 pending-verification records as a separate section, authentication, intro and 389-seat work.
- [ ] Run build/type checks and responsive/browser checks on the exact integrated commit; then verify the preview.

### P1 — Release and governance checks
- [ ] Verify preview deployment URL and READY state for the exact commit.
- [ ] Perform authenticated member visual/interaction smoke tests on mobile and desktop.
- [ ] Perform National Admin nomination/approval/invitation checks with controlled accounts; Union/Zone tests remain pending where no active administrators exist.
- [ ] Confirm all 98 imported pending-verification institutions remain separate from the 365 approved institutions and grouped by state/Zone as instructed.
- [ ] Keep the production migration-preservation restrictions and backup gates documented in the V1.0 dossier.

## 6. Work-session journal

### 2026-11-30 — Ledger initialized from recovered project instructions and GitHub evidence
- Retrieved the prior owner instructions for shared workspace design and mobile navigation.
- Confirmed PR #9 contains the approved Community/National Admin visual refresh, PR #10 contains the shared workspace navigation, and PR #11 is based on a different integration branch. This explains why the member workspace may still be showing the older design.
- Inspected PR #11 nomination action, nominee picker, onboarding page and migration SQL. Confirmed the UI currently hides the underlying RPC error behind a generic failure message.
- Confirmed the production error from Postgres logs: `This administrator seat type is not supported by this appointment workflow` (three events at 00:39:02, 00:39:40 and 00:40:55 UTC).
- Read the live `private.submit_admin_appointment(uuid,uuid)` definition. The Union and Zone branches test the seat type and nominee mismatch in one combined IF/ELSIF condition. For a valid nominee the mismatch predicate is false, so execution falls through the chain to the unsupported-seat ELSE. This blocks valid Union and Zone nominations. It is a confirmed control-flow bug, not evidence of missing National authority or an unreserved seat.
- Read-only seat inventory shows 389 seats: 365 reserved Campus seats (approval type Zone), 1 active National seat, 3 reserved Union seats (approval type National), and 20 reserved Zone seats (approval type Union).
- Created review-only SQL proposal `docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql` on this branch. It branches by seat organization type first, then validates nominee eligibility within each branch. It preserves the authorization checks, security-definer/private-schema boundary, grants, approval chain and seat status transition. This proposal has not been applied.
- No production database function/schema/data/migration was changed. No nomination, appointment, invitation or role was created. No deployment was triggered by this investigation.
- Ledger commit: `acb85ad1fcc32cc97e66478b2f2acf086cd4218e`; SQL proposal commit: `4bc002753d9c7c6bde5c414f3fa0fb2caab7118b`.
- Compared branch ancestry: the unified-workspace branch is 129 commits ahead of the integration base; the 389-seat branch is 22 commits ahead of that base. The two feature branches are diverged and require a controlled integration, not an assumption that PR #10's merged navigation automatically reached PR #11.
- Next: owner reviews/approves the exact SQL proposal; separately, reconcile the unified-workspace branch into the active 389-seat implementation without losing either branch's changes.

## 7. Update protocol

For every future task, add a dated journal entry with:
- Owner instruction / approval (quote only the operative decision, not unnecessary conversation).
- Branch, base branch and starting commit.
- Files/components/database objects touched.
- Exact implementation and rationale.
- Database writes/migrations, if any, with approval and verification evidence.
- Tests run and exact results; distinguish automated checks from authenticated/manual browser tests.
- Commit SHA, PR and deployment URL/status.
- Remaining defects, risks and the single next action.

Keep the active work queue current. Never silently remove an unfinished item; mark it complete only with evidence, or mark it blocked/deferred with the reason.


### 2026-11-30 — Owner-approved cumulative branch and no-loss policy
- Owner explicitly directed that all feature branches be consolidated into one cumulative authoritative branch and that future branches must inherit the latest integrated state; owner authorized necessary corrective work provided data, existing features and prior updates are not lost.
- Added permanent rules 11–14 above: one authoritative branch, no-loss branch integration, immutable/forward-only Supabase migration policy, and mandatory deployment target Tredex-Texh / `naasconnect-tech`.
- Rechecked open PR graph and exact ancestry: PR #8 → PR #9 is the cumulative application/UI sequence; PR #11 is a diverged 389-seat change set based on an older safe-integration commit. Six overlapping admin/layout/CSS files require deliberate conflict resolution. Do not merge PR #11 blindly or simply change its base.
- GitHub quality gate status is SUCCESS for PR #8 head `f863d4c`, PR #9 head `918cd46`, and PR #11 head `6017aea`. However, Vercel checks include legacy project/build-rate-limit failures on PR #8/#9; PR #11 has READY checks for legacy `naasconnect` and `naasconnect-nigeria`, not verified evidence for the requested `naasconnect-tech` project.
- Vercel API access to the Tredex-Texh team could not be verified with the current team scope; an authorization request using the error-reported team ID returned Team not found. Do not substitute a different team/project. Discover the exact connected project/team context before deployment.
- No branch was merged, deleted, rebased or force-pushed in this session. No Supabase data/schema was changed. Existing branches and PRs remain preserved while the integration sequence is prepared.
- Next action: obtain the exact Vercel team authorization context and perform the controlled PR #8 → PR #9 → PR #11 cumulative integration with CI/preview gates.


### 2026-11-30 — Cumulative branch established; foundation and workspace UI integrated
- Owner approved consolidating all approved work into one cumulative branch and authorized necessary corrective work while preserving data and prior updates.
- Created `integration/naasconnect-cumulative` from the latest `main` commit `75b100f22eb6af72a1ec4207ced43504eaa556b1`. This is now the sole intended integration target; future work branches must be created from its latest verified commit.
- Merged PR #12 (source: PR #8 / `feature/naasconnect-institution-affiliation`) into the cumulative branch. Merge commit: `be96602d3d0933b6978773f488d0bae23d2a7fa6`. This brings in the approved institution directory/affiliation, member/community, news/events, and Batch 2C/2D implementation line while retaining latest main changes.
- Merged PR #13 (source: PR #9 / PR #10 workspace UI line, `feature/naasconnect-workspace-ui`) into the cumulative branch. Merge commit: `81e3ff92608c24fbe86925d94f578c4c4190288d`. This brings in the approved responsive member and National Admin workspace design.
- Retargeted PR #11 (389-seat existing-member nomination) to `integration/naasconnect-cumulative`. GitHub reports it is not mergeable due to conflicts. No merge was attempted. The 389-seat work remains preserved on its source branch and PR; the overlapping admin actions/layout/onboarding/CSS files must be reconciled with the new workspace shell deliberately.
- PR #12 and #13 merges are to the cumulative integration branch only, not `main` and not production. No production deployment was performed.
- GitHub predeploy quality gate had passed on the original PR #8/#9/#11 heads; this is not a substitute for running it on the cumulative merge commit.
- Vercel team/project discovery confirmed team `Tredex-Texh` (`tredex-texh`, team ID `team_fdiEyVOQScUiQy6oY4yJKXEx`) and project `naasconnect-tech` (project ID `prj_FgwdaIsZYFLiXFBvR9dDLUMSpvH5`). Current Vercel connector access requires team authorization; generated a single-use consent link for the owner to approve. No deployment to a legacy project is being treated as satisfying the requested target.
- No Supabase data/schema was changed during this branch integration. Previously applied migrations were carried as source files only; no migrations were replayed.
- Next: resolve PR #11's six overlapping source files and preserve the 389-seat migrations/docs, apply the approved forward-only nomination RPC correction after migration-history verification, run the quality gate on the cumulative branch, then deploy to the verified `naasconnect-tech` project.


### 2026-11-30 — PR #11 conflicts reconciled into cumulative branch
- Owner requested a fresh Vercel team authorization link and asked to resolve PR #11 file conflicts.
- Generated a new single-use Vercel team consent link for team `team_fdiEyVOQScUiQy6oY4yJKXEx`; user action is still required. Project target remains `naasconnect-tech`.
- Compared PR #11 against the cumulative branch. PR #11 was 24 commits ahead / 141 behind its common ancestor and reported non-mergeable. The conflict-sensitive files included `app/admin/actions.ts`, `app/admin/onboarding/page.tsx`, and the execution ledger. Shared workspace shell/layout/CSS files were already present in the cumulative branch and were byte-identical to PR #11's versions.
- Reconciled `app/admin/actions.ts` by preserving the cumulative branch's existing leadership and admin actions while changing only `submitAdminAppointment` to accept `nominee_user_id` and call the account-ID RPC. This avoids overwriting the longer cumulative actions file with the older/shorter PR version.
- Reconciled `app/admin/onboarding/page.tsx` by preserving the current cumulative page/header/layout and replacing the old free-text name/email nomination form with the scoped `AdminNomineePicker` component. Added the picker component from PR #11. The picker selects an existing eligible NAAS member and submits the immutable Auth user UUID.
- Confirmed the admin layout, shared AdminWorkspaceShell, global workspace CSS and root CSS import were already present and identical; did not overwrite them.
- Added PR #11's two migration source files and its governance/review SQL and documentation to the cumulative branch. These are repository artifacts only. No Supabase migration was applied or replayed during this reconciliation.
- Preserved the cumulative branch's newer execution ledger rather than replacing it with the older PR #11 copy. This journal entry records the reconciliation.
- The PR #11 migration filename for the follow-up return-type fix is `20261130000754_...`; its PR description refers to version `20261130000714`. Treat this as a migration-history discrepancy requiring read-only comparison against Supabase's migration ledger before any deployment/replay. Do not replay either migration based solely on repository files.
- The nomination control-flow correction remains a review-only SQL proposal in `docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql`. No live database function was changed. A forward-only production migration requires the exact SQL to be presented and separately approved, plus migration-history verification.
- All 13 PR #11 changed paths are now represented in the cumulative branch: 6 existing/shared files preserved, 2 app files reconciled, the nominee picker added, 2 migrations added, 3 governance/review docs added; the older ledger copy intentionally not imported.
- PR #11 is now superseded by the cumulative branch integration. No branch was deleted or force-pushed. The source feature branch remains preserved.
- Current commits from reconciliation: action handler `6ad7ed76d5d40445316d2ee4e8f9823eb57b5f8a`; onboarding page `de278fce392fc90bb2917a8328c7c66faf70ad83`; picker `f2ac49f8c2619992fdfa1c6d0089128263e93bf`; migration/docs additions follow these commits.
- Next: close superseded PR #11, run CI/build on the cumulative head, check the 389-seat workflow for TypeScript/SQL interface consistency, verify migration history read-only, and deploy only after the new Vercel team authorization is completed.


### 2026-11-30 — Post-reconciliation checks
- PR #11 is closed as superseded (not merged); its source branch remains available. Its implementation has been reconciled into the cumulative branch without a merge commit or force-push.
- Latest recorded reconciliation commit: `f15d1fc892fb95d55bc81c89385f34803c43278d`.
- GitHub combined status for that commit: legacy Vercel contexts `naasconnect` and `naasconnect-nigeria` report build-rate-limit failures; `naasconnect/predeploy-quality-gate` remains pending. These do not establish a successful build for the requested `naasconnect-tech` project. No deployment to either legacy project is authorized as a substitute.
- The current GitHub connector has not yet run a successful Next.js build or authenticated browser test on this exact cumulative head. Do not mark the UI/nominations flow production-verified until those checks pass.
- Vercel team authorization remains user-action-required. After approval, inspect the `naasconnect-tech` project configuration, then trigger a deployment from this cumulative branch/verified commit.
- The PR #11 SQL migration files were added to GitHub only. The PR description's follow-up migration version (00714) does not match the checked-in filename (00754); compare both against the live Supabase migration history before any deployment or replay. No database changes were made in this session.
- The nomination RPC control-flow defect remains a separate live-database correction task. The exact forward-only SQL must be reviewed and separately approved before applying; the review-only proposal is not an applied fix.
- Next: obtain Vercel consent; run CI/build on the cumulative branch using `naasconnect-tech`; verify RPC and seat workflows against read-only production state; present the forward-only SQL correction for approval before any Supabase write.


---

## 2026-11-30 — Full-system recovery and release verification session

### Authoritative source and preservation
- Continued on the existing `integration/naasconnect-cumulative` branch; no new branch created.
- Cumulative baseline at session start: `ea0356217719ebc9af2e23837ef27b067d280f47`.
- Current working head before this ledger update: `e1727b1a35b53d26691542f471208822c2a56813`.
- No Supabase table data, institution records, seats, memberships, RLS policies, or migration history were modified in this session.

### Live Supabase facts (read-only verification)
- Approved institution directory: 365.
- Pending institution verification queue: 98 (96 pending zonal review; 2 under zonal review).
- Approved institutions missing Zone/Union mapping: 0.
- Approved institutions without linked campus org unit: 0.
- Duplicate campus org-unit links for approved institutions: 0.
- Active org units: National 1, Union 3, Zone 20, Campus 365.
- Administrator seats: 389 total (365 campus, 20 zone, 3 union, 1 national); 388 reserved, 1 active national, 0 pending appointments.
- Profiles: 4 total, 3 completed/classified, 1 still without regional classification. Do not manually classify the incomplete account; classification must follow the member's completed profile workflow.
- Active org memberships: 1 National Admin and 2 campus members; no active Union or Zone administrators yet.
- Community data: 1 status, 2 posts, 0 events, 0 news articles, 0 notifications, 0 pending membership requests, 3 active memberships, 0 appointment requests. Empty UI states must not be filled with invented content.

### Confirmed appointment defect and safe remediation boundary
- Live `private.submit_admin_appointment(uuid,uuid)` contains the Union/Zone control-flow defect: eligibility tests are combined with the organization-type branches, causing valid Union/Zone nominees to fall through to the unsupported-seat exception.
- Exact proposed correction remains in `docs/backend/ADMIN_NOMINATION_VALIDATION_BRANCH_FIX_REVIEW_ONLY.sql`.
- The correction preserves the existing hierarchy, approver check, verified-email check, completed-profile check, jurisdiction checks, seat lifecycle and grants. It changes only the function's branch structure.
- This SQL is review-only and has NOT been applied. Per the owner's data-safety boundary, obtain explicit approval of this exact SQL before applying a production database migration.
- Current RLS policy on `org_admin_seats` scopes visibility to administrators of the target or approval organization. `private.can_administer_org` recursively checks the active role in the organizational ancestry. The intended authority chain remains National→Union, Union→Zone, Zone→Campus.
- Added protected server-side diagnostics to the nomination server action and administrator onboarding page so RPC, seat-query, request-query and authority-query failures are recorded without exposing database internals in the UI.

### UI correction made
- Restored the distinct NAAS emblem in the shared administration workspace header on desktop and mobile; preserved the NAASCONNECT member brand as a separate asset.
- Added responsive alignment rules so the mobile admin emblem and label remain in one row.
- Shared member navigation continues to use the approved Home / Explore / Create / Updates / More mobile shortcut pattern.

### Vercel validation
- Correct Vercel destination confirmed: team `tredex-texh`, project `naasconnect-tech`.
- A preview build of commit `63d32a64073752fc5a22337be3a92ecbea6d898d` reached READY; its Next.js production compilation, type-check stage, static generation and route build completed.
- A newer preview build is being run for the current recovery head `e1727b1a35b53d26691542f471208822c2a56813`; its final READY state must be recorded before declaring the release candidate build-verified.
- Preview environment metadata includes Supabase public connection variables; the preview `NEXT_PUBLIC_SITE_URL` value still points to an older feature-branch URL and must be corrected to the approved stable project URL only after verifying the Supabase Auth redirect allowlist. Do not change it blindly.
- No production promotion has been performed.

### Outstanding acceptance items
1. Obtain explicit approval for the exact review-only SQL above; apply through a new forward migration, then verify National→Union and Union→Zone nomination cases with real authenticated test identities.
2. Confirm whether the single incomplete profile belongs to a real user who must finish their profile; do not fabricate profile or jurisdiction data.
3. Complete authenticated browser testing of member and admin workspaces using owner-provided test sessions. Source build success alone does not prove login, RLS or interaction success.
4. Verify the new cumulative preview's READY state and run the available public/mobile QA suite; the GitHub pre-deployment quality status must be checked separately from Vercel's build result.
5. Verify Supabase Auth redirect allowlist and then align `NEXT_PUBLIC_SITE_URL` with the Tredex project URL for preview/production as appropriate.
6. Enable Supabase leaked-password protection after confirming the chosen Auth policy; current security advisor reports it disabled.
7. Promote only after the above critical acceptance items pass.

### Operating rule
Continue from this ledger and the cumulative branch. Do not create another branch, replay historical migrations, rewrite the 365/98 source registers, or change the 389-seat structure without explicit, documented approval.


### Additional member-home consolidation (2026-11-30)
- Confirmed that the member design's Community feed was implemented at `/app/community`, while `/app` still showed a separate overview dashboard and navigation exposed both Home and Community. This duplicated the main destination and did not match the approved design where the community feed is the member home.
- Updated the shared member navigation so Home points to `/app/community`; removed the duplicate Community navigation item; kept Explore, Create, Updates and More as the mobile quick actions.
- Changed `/app` to redirect to `/app/community` and removed the duplicate Overview link from the community header.
- This aligns the route structure with the approved member workspace pattern. The new cumulative commit must pass a fresh Vercel build and public route smoke test before release.


### Member access and navigation correction (2026-11-30)
- Found that member sign-in explicitly rejected any account with an active administrator assignment. This contradicted the unified identity model: an administrator remains a member and must be able to use both workspaces.
- Updated member sign-in to require the existing member profile only; active admin assignment no longer blocks member portal access. Admin access remains independently checked by the dedicated admin portal sign-in and server-side role/jurisdiction checks.
- Updated member logo/home links to point directly to `/app/community`; removed the duplicate Community destination from the mobile More sheet. Home is the single canonical feed destination.
- The member feed is now the canonical post-login landing page, including the 24-hour Stories strip and community feed; `/app` redirects there.
- No data or database permissions were changed. Authenticated sign-in and role-switching still require a real browser test with owner-controlled accounts.


### Community home action routing (2026-11-30)
- Updated legacy text-status publishing redirects and cache revalidation to target `/app/community`, so success and validation messages are not lost through the new `/app` redirect.


### Dual member/admin workspace navigation (2026-11-30)
- Added an RLS-scoped lookup in the shared member navigation for active administrator assignments. Members who also hold an active admin role now see one contextual `Administration workspace` link in the desktop account navigation and mobile More sheet.
- The admin link is not shown to ordinary members; the member workspace remains their default landing area. Admin permissions continue to be enforced server-side.


### Latest build correction (2026-11-30)
- The first build of the optional admin-workspace switch caught a TypeScript narrowing error in the member primary-navigation map (`rest.exact` was typed as unknown after the old exact-match flag was removed).
- Removed the obsolete flag check and use the shared path matcher directly. The failed build was caught before production promotion; a fresh build is required for the corrected commit.


### Member page navigation cleanup (2026-11-30)
- Removed repeated `Overview` links from the member settings, directory, notifications, news, events and resources headers. The shared Home navigation is now the single route back to the member feed; page-level back links remain only where a specific parent context is useful.


### Release-candidate verification (2026-11-30)
- Latest application release candidate deployed to Tredex-texh / `naasconnect-tech`: deployment `dpl_CPvfViWMJwLQ7qxiC8Mx3D7wCZFf`, state READY, source commit `9a28156588d59c8c4f2205917317d2c3a075d5f3`.
- GitHub `naasconnect/predeploy-quality-gate`: SUCCESS for the release commit.
- Public smoke checks returned HTTP 200 for `/`, `/login`, `/portals`, `/community`, `/events`, and `/news`. Protected `/app`, `/app/community`, `/app/settings`, `/admin`, and `/admin/onboarding` correctly routed unauthenticated requests to the login page.
- Vercel runtime error/fatal log query for the release deployment returned no matching entries.
- Two legacy Vercel project checks still report build-rate-limit failures; the new `naasconnect-tech` deployment itself is READY and is the intended release target.
- Supabase security advisor reports one remaining warning: leaked-password protection is disabled. No health lints were reported.
- Production was not promoted. The nomination-function migration remains unapplied pending explicit approval of the exact review-only SQL file.
- Authenticated browser journeys were not claimed as passed: no user test session was supplied to this session. They remain a required acceptance test after the database correction.


### Admin nomination control-flow correction — applied (2026-11-30)
- Owner approved the exact review-only SQL correction for `private.submit_admin_appointment`.
- Applied to live Supabase project `csytneubatlaakpmnsfk` as migration `20261130070517_fix_admin_nomination_valid_candidate_control_flow`.
- The change is function-only. It preserves `SECURITY DEFINER`, empty search_path, authentication check, reserved-seat row lock, active approver membership check, configured National→Union→Zone→Campus approval hierarchy, verified nominee email, completed-profile check, jurisdiction checks, and pending-approval transition.
- No tables, rows, seats, institutional mappings, roles, grants, RLS policies, or approval hierarchy were intentionally changed.
- Post-apply verification: migration is recorded; function definition matches the approved corrected body; seat counts remain 1 active + 388 reserved; approved institutions remain 365; pending institution verification queue remains 98.
- Added canonical Vercel environment variable `NEXT_PUBLIC_SITE_URL=https://naasconnect-tech.vercel.app` for both Production and Preview targets. Existing Preview-only value was updated in place.
- Matching migration source committed at `supabase/migrations/20261130070517_fix_admin_nomination_valid_candidate_control_flow.sql`.


### 2026-12-05 — Comprehensive maintainer handover created
- Owner requested a detailed handover document for a successor maintainer, including product vision, architecture, completed/incomplete work, known risks, safe continuation steps, repository map, external tools and access/credential handling.
- Created `docs/handover/NAASCONNECT_PROJECT_HANDOVER.md` on `integration/naasconnect-cumulative`.
- Handover commit: `4eb236d5fb01d1c128d262cafe03e5e64cf249b4`.
- The document records the latest verified Vercel deployment `dpl_2zAvmK4aT8WV131bF597gJLwq2Xd` as READY for commit `4497ad12338c5c0d4e166c3650c9022ffb2d9a76`; it explicitly does not call this production-promoted or authenticated-workflow-accepted.
- Reconfirmed Supabase project `csytneubatlaakpmnsfk` is `ACTIVE_HEALTHY` and that migration `20261130070517_fix_admin_nomination_valid_candidate_control_flow` is present in the live migration history.
- Recorded the last detailed database row-count snapshot as 30 Nov 2026, clearly labelled as dated and requiring read-only refresh before new operational decisions.
- Included tool purpose/access instructions for GitHub, Supabase, Vercel and Figma. No passwords, API keys, service-role secrets, database passwords, tokens or recovery codes were included. Successor access must be granted through each provider's official user/team invitation process.
- Added a warning that the root README and `docs/NAASCONNECT_V1.0.md` were not found on the inspected branch; the handover and execution ledger should be read first until the original V1.0 source-of-truth dossier is located/restored.
- No application code, live database schema/data, RLS policies, seat records, institution records or Vercel environment values were changed by this documentation task.
- Important deployment distinction: the documentation commit is newer than the currently READY deployment. A fresh deployment is required before this handover commit is present in the deployed application repository snapshot; documentation-only change does not itself require production promotion.
- Next: verify this file and the ledger commit in GitHub, then have the incoming maintainer follow the handover's immediate next actions and acceptance checklist.


### 2026-12-06 — Single-branch reconciliation and first cleanup stage
- Owner directed that current project abnormalities be reconciled before further feature development, with one authoritative working branch unless a separate branch is absolutely necessary.
- Confirmed GitHub `integration/naasconnect-cumulative` at `7a172391d8416c907ce29c9606db7aaaf2681e92` is the authoritative working line recorded in this ledger. GitHub `main` is still the default branch at `75b100f22eb6af72a1ec4207ced43504eaa556b1`; the local checkout had been an older `main` snapshot at `416d32a`.
- Created local safety refs `backup/pre-reconciliation-main-416d32a-20261206` and `backup/pre-reconciliation-cumulative-7a172391-20261206`, then switched the active checkout to `integration/naasconnect-cumulative`. The untracked `naasconnect-repository-history.bundle` was preserved. No new feature branch was created and no remote ref was changed.
- Compared all 16 remote branches to cumulative. Cumulative contains all `main` history and the ancestry of most feature branches. Diverged branches were not merged wholesale: the visual-QA workflow, member-auth separation, community UI/actions and 389-seat implementation are represented in cumulative; the community schema/index source files were the missing file-level exception restored below. Source branches remain preserved for provenance; no source branch was deleted or merged wholesale.
- Found that cumulative community code and later migrations reference `community_posts`, `community_post_reports` and `community-media`, but the original Batch 2C schema and FK-index migration sources existed only on the preserved community feature branch. Restored those exact files from that branch (`7729b98` and `a789c88`; blob hashes verified identical). This is repository-source restoration only; no Supabase schema, data or migration ledger was changed. The live ledger must be checked before any future migration command.
- Found application upload validation/UI allowing 10 MB for stories and some covers, contrary to the approved 3 MB application limit recorded in `docs/backend/STAGE5_7_COMMUNITY_SOCIAL.md` and `docs/backend/BATCH2C_2D_COMPLETION_IMPLEMENTATION.md`; the global Server Action cap is 4 MB. Updated story, news-cover and event-cover enforcement/copy to 3 MB. Organization post media already used 3 MB.
- Corrected this handover's repository map: the V1.0 dossier exists at `docs/NAASCONNECT_NIGERIA_COMPLETE_PROJECT_DOSSIER.md` (compiled 22 November), despite the root README and `docs/NAASCONNECT_V1.0.md` being absent.
- Updated `supabase/migrations/README.md` to label the Nov. 27 ledger count as historical and warn that restored community migration files are not proof of live application.
- Added `package-lock.json`; changed the predeploy workflow to `npm ci`; updated the visual-QA workflow and package to patched Playwright 1.55.1; added a PostCSS 8.5.34 override for the vulnerable Next.js transitive dependency. `npm audit` and `npm audit --omit=dev` both report zero vulnerabilities.
- Added a root `.gitignore` because none existed; generated dependency/build/test artifacts are now ignored, and the repository-history bundle remains untouched. `next-env.d.ts` was generated by Next.js and is included as its TypeScript declaration input.
- Validation: `npm ci`, `npm run typecheck`, `npm run build` (with CI placeholder Supabase variables), `npm audit`, and `git diff --check` succeeded. The first Playwright attempt was blocked by missing browser libraries; installed Chromium and required host libraries, then re-ran the suite: 13 passed, 1 skipped across desktop/mobile (the existing suite still covers only public and unauthenticated flows). The hosted CI gate has not yet run on these unpushed changes.
- Files changed: `.gitignore`, `.github/workflows/naasconnect-predeploy-qa.yml`, `.github/workflows/naasconnect-visual-qa.yml`, `app/admin/actions.ts`, `app/admin/news/page.tsx`, `app/app/actions.ts`, `app/app/community/page.tsx`, `docs/handover/NAASCONNECT_PROJECT_HANDOVER.md`, `docs/operations/NAASCONNECT_EXECUTION_LEDGER.md`, `next-env.d.ts`, `package.json`, `package-lock.json`, `supabase/migrations/README.md`, `supabase/migrations/20261128110000_batch2c_community.sql`, and `supabase/migrations/20261128110001_batch2c_community_fk_indexes.sql`.
- No migration was applied, no deployment was made, and no open PR or remote branch was changed. The live migration ledger still requires owner-authorized read-only reconciliation before any migration tooling is run. Owner later confirmed both resource PDFs are cleared for this product, while directing that they remain as GitHub source assets and be converted into in-app reading experiences rather than served only as raw PDFs.
- This entry corrects the earlier handover note that implied the V1.0 dossier was missing; it is present at `docs/NAASCONNECT_NIGERIA_COMPLETE_PROJECT_DOSSIER.md`, compiled 22 November 2026.
- Next: implement the approved reader experience and present the exact lesson workflow/schema/security plan for approval before any migration is authored or applied.



### 2026-12-06 — Maintainer entry point restored
- Added a root `README.md` linking the handover, execution ledger, historical dossier, architecture and approved decisions; it identifies the intended cumulative branch, local validation commands, environment/secret handling, migration safety and the current non-production status.
- Updated the handover repository map to reflect that the root README is now present and that the V1 dossier exists but is historical.
- No application behavior, database, remote branch, PR, Vercel project or deployment was changed in this documentation step.
- Next: continue with resource reader design; do not move the PDFs into public hosting as the sole user experience.

### 2026-12-06 — Owner-approved Bible and lesson-study direction
- Owner confirmed that the KJV and lesson-study PDFs remain source assets in the repository; the goal is to deliver readable, navigable in-app experiences rather than simply link to raw PDFs.
- Bible experience requirement: book/chapter/verse navigation and scripture search, using the supplied KJV source.
- Lesson-study requirement: accept new guide uploads and organize their extracted content into ordered weeks, days and topics for easy navigation.
- Lesson publication governance approved: a National Admin uploads and prepares the guide; at least two distinct Union Admins must approve it before publication is enabled. Until approval requirements are met, the publish action must remain unavailable.
- Implementation must enforce uploader, approver identity/count, publication state and authorization on the server/database boundary as well as reflecting the state in the UI. Do not trust a disabled client button as access control. A parse/upload should remain a draft until ready and approved.
- Owner clarified the two required Union Admin approvals must represent two different Union organizations. The Bible reader must expose the standard 66-book canon only; although the supplied source edition includes the Apocrypha, do not expose those books in the reader.
- Recorded this as DEC-017 in `docs/decisions/NAASCONNECT_Nigeria_Approved_Decisions_v1.0.md` and documented the reader/approval gap in the handover.
- No Bible/lesson-study reader, upload workflow, schema or deployment was changed in this decision-recording step. Continue on `integration/naasconnect-cumulative`; do not create a feature branch unless isolation becomes necessary.
- Read-only source inspection: the supplied KJV PDF contains 2,786 pages and extractable text; its edition includes the Apocrypha. The supplied 2026 Q4 guide contains 177 pages with a table of contents for 13 lessons and detectable day/topic structure. Keep both PDFs at their current repository paths; use them as source inputs, not direct public route URLs.
- Next: design the content extraction/index pipeline and present the exact lesson workflow/schema/security plan for approval before any migration is authored or applied.


### 2026-12-07 — Social, public-content and literature direction
- Owner clarified the intended product is both a social platform and a scoped administrative workspace for organizational public affairs.
- Communication direction: members should be able to communicate publicly and privately. Public organizational communication may have institution, Zone, Union and National contexts, while private one-to-one chat should not expose personal details unless a member chooses to share them.
- Product principle: avoid designing scope-specific spaces in a way that creates cliques or divisions. Group/context boundaries should support coordination, but the wider member community should remain discoverable and connected. The exact group membership, discovery and privacy model still requires product/design review before implementation.
- Public website direction: highlight significant upcoming fellowship/organizational events across Nigeria and expose approved public resources. Resource roadmap includes the 66-book Bible reader, lesson studies, Seventh-day Adventist Hymnal, NAAS Constitution, Robert's Rules, SDA Church Manual, PCM manual and other relevant organizational literature.
- Publishing direction: Union/institution content may be published publicly; members should be able to choose public vs. member-only visibility for posts and statuses. Public member content should appear on the public-facing site; member-only content should be limited to the approved member audience. The authoritative definition of "approved member", moderation gate, and exact RLS/visibility model remain open design questions.
- Advertising is a future consideration only, not current scope. Any future ad proposal must be reviewed against organizational Christian standards and prevent unsuitable categories/content (including gambling and sexual imagery); do not add ad networks or programmatic placements without a separately approved policy and controls.
- Before adding additional manuals, hymnal content or other third-party literature, verify authoritative source and distribution rights. The owner has specifically cleared the existing KJV and 2026 Q4 lesson-study PDFs for this product.
- No messaging, public publishing, library, advertising, database, or deployment behavior was added by this discussion. These requirements should inform future design and be implemented through explicit privacy, scope, moderation and access rules rather than assumed from UI.


### 2026-12-07 — Local cumulative-branch preview
- Started the local Next.js development server from `integration/naasconnect-cumulative` at commit `fd327f4` on port 3000, bound to `0.0.0.0`; public routes `/`, `/events`, `/news`, `/community`, `/about` and `/portals` returned HTTP 200.
- Preview is available at the Codespaces forwarded port for this workspace. The tunnel requires workspace authentication; a direct unauthenticated HTTPS request receives 401 as expected.
- No Supabase environment files are present in this workspace. The public pages render, but authenticated member/admin pages and live data workflows are not a connected authenticated preview; do not enter production credentials into chat or local preview configuration without the owner's approved setup.
- The preview server is a local development process, not a deployment. No remote branch, PR, database or production service was changed.
- Next: review the preview visually, then continue with the agreed Bible reader and present a separately approved lesson-upload schema/security design before database implementation.


### 2026-12-07 — Forwarded-preview sign-in failure diagnosed and corrected
- Owner reported `Invalid Server Actions request.` when submitting the membership portal login form in the forwarded preview.
- Reproduced the exact Next.js rejection in the dev server logs: Codespaces supplied `x-forwarded-host` for the forwarded host while the browser request `Origin` was `localhost:3000`; Next.js rejected the Server Action before `signIn` executed.
- Added `localhost:<port>` and `127.0.0.1:<port>` to `experimental.serverActions.allowedOrigins` only when `NODE_ENV` is `development`. The production config does not add these origins.
- The same reproduction then passed Next's Server Action origin validation and reached `signIn`. Authentication still cannot complete in this workspace because no Supabase URL/publishable key are configured; the action reports `Supabase public environment is not configured.` No credentials or Supabase requests were used.
- Browser testing exposed a related fail-open condition: when Supabase env was absent, middleware bypassed authentication and allowed protected route handlers to render. Updated middleware to redirect `/app` and `/admin` paths to login when the required public Supabase configuration is absent. This preserves public preview routes while failing closed for protected workspaces.
- Updated the login page to show an explicit preview-configuration warning and disable sign-in, signup, reset and confirmation-resend actions when Supabase is not configured, instead of letting users submit a form that can only fail.
- Verification: `npm run typecheck` passed; `BASE_URL=http://127.0.0.1:3000 npm run test:e2e` passed 13 tests with 1 existing desktop-only skip. A Playwright reproduction with a fake, non-routable account confirmed the forwarded-origin request no longer triggers `Invalid Server Actions request`; browser inspection confirmed the no-config warning is visible and the sign-in button disabled. Direct smoke checks returned 200 for `/` and `/login?portal=member`, and 307 to login for `/app`, `/app/community` and `/admin/organizations`.
- Files changed: `next.config.ts`, `lib/supabase/middleware.ts` and `app/login/page.tsx`. The preview server remains running on port 3000 and hot-reloaded the changes.
- No production environment, Supabase project, user account, database, deployment, remote branch or PR was touched.
- Next: provide a local Supabase-connected preview only through owner-managed environment setup (never paste keys into chat); continue app work after the owner can inspect the current public preview.

### 2026-12-07 — Successful local login and staged production approach
- Owner confirmed that member login succeeded in the forwarded local preview after configuring `.env.local`. The local preview loads the configured Supabase URL and publishable key; no environment values are recorded here.
- Local Supabase Auth health check returned HTTP 200. This verifies endpoint reachability, not production readiness or every account/role workflow.
- Owner selected a staged rollout: first a controlled core pilot, followed by the remaining messaging and resource-library releases. These capabilities remain in the full completion scope; this decision does not remove them. Advertising remains outside the current release scope.
- Production readiness is defined as: an exact reviewed commit deployed to the production target; passing build, typecheck, E2E and role-based positive/negative authorization tests; reconciled migration state; verified backup/restore and operational recovery; correct production domain/Auth redirects; no unresolved critical security or data-integrity findings; and owner acceptance.
- Current branch snapshot: `integration/naasconnect-cumulative` at `2b27d31`, five commits ahead of `origin/integration/naasconnect-cumulative` at `7a172391`. These commits have not been pushed. The untracked `naasconnect-repository-history.bundle` remains preserved.
- No production deployment or Supabase schema/data write was performed as part of this verification or scope decision.
- Next: establish a fresh release baseline on the cumulative branch, then build a role-by-role acceptance matrix and close gaps in dependency order. Keep the approved Bible canon and two-Union lesson approval rule, social privacy/moderation decisions, resource rights review, backup tags and this ledger current.

### 2026-12-07 — Approved-member, administrator hierarchy and release baseline
- Owner defined an approved member as a verified account holder who has joined/is a member of an ASF. After clarification, the enforceable eligibility rule is: confirmed Supabase email, completed profile, and active membership in an approved ASF/chapter campus organization. Target Union, Zone and chapter jurisdiction must match the candidate.
- Owner confirmed the administrator chain: National Admin nominates Union Admin; Union Admin nominates Zone Admin; Zone Admin nominates chapter/ASF (campus) Admin. The appointee's own verified invitation acceptance is required before activation.
- Owner confirmed each authorized organization's Admin/President can configure EXCO positions and nominate eligible members, with approval by the immediate parent authority before activation. National EXCO and future National leadership transitions are deferred until the authorized National oversight body is formally named; do not allow self-approval or bypass this boundary.
- Recorded these owner decisions as DEC-018 through DEC-020 in the approved decision register. Existing social, public/private visibility, anti-clique, literature-rights, 66-book Bible, two-distinct-Union lesson approval, and no-ads-currently requirements remain in scope.
- Read-only Supabase baseline: latest listed migration is `20261130070517_fix_admin_nomination_valid_candidate_control_flow`; this matches the latest migration source and recorded applied migration. 389 organization units comprise 1 National, 3 Unions, 20 Zones and 365 campuses; all 365 tertiary institutions are approved. Administrator seats: 389 total (365 campus, 20 Zone, 3 Union, 1 National), with 1 active National seat and 388 reserved seats.
- Read-only identity/membership counts: 4 Auth users, 4 profiles (3 completed), 2 active campus/ASF memberships and 1 active National Admin membership; no active Union or Zone administrator memberships were returned. These are aggregate counts only; no personal identifiers were queried or recorded.
- Current nomination limitations confirmed by source inspection: candidate listing and submission check verified email, completed profile and regional/institution classification but do not require active campus/ASF membership for Union/Zone candidates. Leadership nomination UI lists active memberships at the exact organization, which does not provide jurisdiction-wide ASF candidates for Union/Zone EXCO; the database submit/review implementation must be inspected and aligned before claiming this workflow complete.
- The existing campus-affiliation trigger automatically creates an active `member` membership when a student profile selects an approved institution; this is the current system representation of ASF membership used by DEC-018. Owner explicitly confirmed this automatic affiliation is intended; no separate chapter approval is needed for baseline membership status.
- Security advisor still reports leaked-password protection disabled (WARN); this is unresolved and needs an owner-approved password-policy change. Performance advisor reported unused indexes (INFO); do not remove indexes solely from this advisory. Health advisor returned no findings.
- Supabase branch listing returned a non-persistent branch named `main` with status `MIGRATIONS_FAILED` while its preview project status is `ACTIVE_HEALTHY`. This is not treated as proof that the primary live database is broken; identify the branch/environment represented and reconcile it before any migration operation.
- Git baseline after fetch: local `integration/naasconnect-cumulative` is exactly five commits ahead of `origin/integration/naasconnect-cumulative` and has no remote-only commits. HEAD is `2b27d31`; no push, merge, production deployment, or live database write was performed. The untracked repository-history bundle remains preserved.
- Next: prepare a role-scoped acceptance matrix and a forward-only migration proposal for ASF membership eligibility plus EXCO candidate/approval behavior. Test in an isolated Supabase development branch first; present exact SQL, tests, impact and rollback/forward-fix plan before any production apply. Do not start National EXCO implementation until the oversight body is resolved.

### 2026-12-07 — ASF eligibility enforcement draft
- Added forward-only migration source `supabase/migrations/20261208004723_admin_appointments_require_active_asf_membership.sql`. It tightens both the admin-seat candidate RPC and the authoritative nomination RPC to require confirmed email, completed profile, an active membership in an active campus/ASF organization linked to an approved institution, and matching Union/Zone/chapter jurisdiction. It preserves the existing appointment hierarchy, seat locking, approval, invitation and activation flow.
- Updated `/admin/onboarding` copy so the displayed eligibility rule matches DEC-018. No member identifiers or environment values were added to documentation.
- Migration source is **not applied** to Supabase. It compiled and passed positive/negative eligibility cases against a disposable local PostgreSQL database using a minimal schema fixture: matching active ASF members were listed and accepted for Union/Zone/chapter seats; a non-member was omitted and rejected; a member from another Union was omitted. The fixture is not a substitute for testing against the full project schema. Supabase development-branch creation was declined, so no remote branch or database was changed. Do not apply this draft to the primary project until it has been tested against the actual schema in an isolated development environment and the exact migration/impact is reviewed with the owner.
- Validation of application changes: `npm run typecheck`, `npm run build`, and `BASE_URL=http://127.0.0.1:3000 npm run test:e2e` passed; 13 browser tests passed and one existing desktop-only test was skipped. The E2E run required the production build first, as configured by Playwright.
- No migration execution, Auth setting change, user/account mutation, push or deployment occurred.
- Next: test the migration against the actual Supabase schema in an isolated environment, then address jurisdiction-wide EXCO candidate discovery and approval/activation behavior. Keep the National EXCO gate deferred pending a formally designated oversight authority.

### 2026-12-08 — ASF eligibility migration applied to Supabase
- Owner explicitly approved applying the exact ASF eligibility migration to the connected primary NAAS Supabase project.
- Before applying, read-only inspection captured the current definitions of both private RPCs and confirmed the expected schema columns and current migration head. Applied migration version `20261208004723`, recorded by Supabase with name `20261207024400_admin_appointments_require_active_asf_membership`.
- Post-apply verification: the new migration appears in the live history; both `private.get_admin_appointment_candidates(uuid)` and `private.submit_admin_appointment(uuid,uuid)` contain the active ASF membership gate; authenticated execute privileges remain enabled. Calling the live candidate RPC under the active National Admin authority returned 2 eligible Northern Union candidates and 0 Eastern/Western candidates.
- No candidate names were selected or retrieved in the verification output. No nomination, approval, invitation, account, seat, or membership row was changed by this migration. The existing National Admin can use the normal secure nomination/review/invitation flow for the two eligible Northern candidates; no eligible candidate currently appears for the other Unions.
- The applied SQL contains function replacements only; it creates no tables and changes no member/seat data. The local migration source is renamed to match the applied Supabase migration version.
- The local app page copy is not deployed to Vercel; the local forwarded preview uses the updated copy. The database-side eligibility enforcement is live for all callers.
- Next: the owner should sign into the National Admin portal in the forwarded preview, inspect the candidate list, and nominate only a candidate they have independently selected. Then validate approval, invitation delivery and acceptance with the appointee’s consent. Continue ExCo candidate discovery/approval as separate work; do not extend National EXCO authority before the oversight body is established.

### 2026-12-08 — Appointment portal relationship selector fix
- Signed-in preview logs exposed PostgREST `PGRST201` on both the reserved-seat query and the appointment-request query. `org_admin_seats` has separate foreign keys to `org_units` for the target organization and the approving organization, so the unqualified nested `org_units(...)` embed was ambiguous.
- Updated both selectors in `/admin/onboarding` to explicitly use `org_admin_seats_org_id_fkey`, preserving the target organization display and avoiding the approver relationship. No database rows or Supabase settings were changed.
- Validation: `npm run typecheck` passed. `next build` compiled successfully once but its build worker was terminated with `SIGTERM`; subsequent build attempts also terminated, so a complete production build was not verified in this pass. Anonymous PostgREST selector probes were denied by row/table permissions (`42501`) before returning data; no protected records were exposed. The desktop E2E attempt could not connect because the local Next.js dev server exited during route compilation; its connection failures do not constitute application assertions.
- Next: resolve the preview/build worker termination, then reload `/admin/onboarding` in the authenticated National Admin preview and confirm the seat list and appointment queue load without `PGRST201` before creating any nomination.

### 2026-12-08 — Union appointment invitation reconciliation
- The authorized National Admin submitted and approved one Union appointment through the UI. Candidate identity is intentionally omitted from this ledger.
- A read-only check found a recent appointment request still `approved`, its seat `awaiting_appointee`, and both `invited_at` and `accepted_at` null. The deployed `admin-appointment` Edge Function is active at version 7. The local app's Supabase host matches the project inspected. No matching function invocation or Auth invitation/OTP log appeared in the checked 01:30–01:45 UTC log window.
- The UI had reported “Invitation sent,” which conflicts with the persisted request state. No invitation was resent and no data was changed during investigation. The flow sends email, not an in-app notification; existing members must use the emailed passwordless link and complete secure account setup before administrator access activates.
- Hardened `inviteAdminAppointee` to require both the function's `invited` response and a persisted `invited` status/timestamp before reporting success. Failures now log only actor/request identifiers and non-PII status/error metadata; the user-facing failure copy warns against retrying before reconciliation. `npm run typecheck` passed.
- Next: reconcile the approved request and verify Auth email delivery/configuration before any resend. Do not use the nominee's normal credentials or send another link until it is clear whether the first email was delivered.
- Owner confirmed that Supabase built-in SMTP is the current development setup and custom SMTP (e.g. Resend) is deferred until public-launch preparation or Church Leaders' approval. Supabase's built-in SMTP is restricted to pre-authorized Supabase organization team addresses; NAASCONNECT membership is separate, and members must not be added to the project team as a workaround. See https://supabase.com/docs/guides/auth/auth-smtp.
- This restriction explains why a non-team member may receive no Auth invitation, but not the earlier UI success message; the request remains approved with no invitation timestamp, and no matching function/Auth email event appeared in the checked logs. Keep the request pending and do not retry until the email path is reconciled.

### 2026-12-08 — Appointee access and simplified acceptance (local implementation)
- A read-only live check confirmed the recent request remains `approved`, its seat `awaiting_appointee`, and no invitation or acceptance timestamp or matching active administrator membership exists.
- Inspected the live RLS policy `Nominees and jurisdiction admins read appointment requests`. Despite its name, the predicate allowed only the request creator or an administrator who can administer the approval organization; it did not allow the invited appointee to read their own request. This blocks the invitation page from verifying the nominee after email authentication.
- Prepared forward-only migration `supabase/migrations/20261208025315_admin_appointment_invitee_read_access.sql`, adding SELECT access only when `invited_user_id = auth.uid()` while preserving requester/approver access. Owner explicitly approved applying this exact policy and deploying the matching Edge Function.
- Simplified existing-member invitation to a passwordless sign-in link and one appointment-confirmation action; removed the extra password/profile setup step. The acceptance action verifies the returned organization membership is active before routing to `/admin`.
- Updated the Auth callback to leave an existing member profile untouched when processing an invitation link. This prevents a magic-link callback without profile metadata from replacing the member's name and institutional details.
- Updated the Edge Function to target the nominee's stored Auth user ID, verify the existing account's confirmed email matches the nominated address, and issue a non-account-creating OTP link. It no longer attempts to invite/create a second account or provision a pending administrator membership before acceptance.
- TypeScript check and `git diff --check` passed. Deno is not installed locally, so the Edge Function was not locally type-checked. No live migration, function deployment, email send, or member/seat/membership mutation was performed.
- SMTP remains the external blocker: the project uses Supabase built-in SMTP, which is not a general delivery service for NAAS members outside the Supabase organization team. Do not add appointees to that team. Configure an approved custom SMTP provider before testing delivery to a real appointee.
- Applied live migration version `20261208025315_admin_appointment_invitee_read_access`; verified the live policy includes requester, invited user ID, and existing jurisdiction-admin access.
- Deployed `admin-appointment` Edge Function version 8 with `verify_jwt=true`. Deployment did not send an email or change the pending appointment/member/seat rows. The Next.js app changes are committed locally but not deployed to Vercel.

### 2026-12-08 — Community chat, avatars and public organization profiles (local implementation)
- Implemented the owner-approved feature slice for a nationwide member room, optional National/Union/Zone/Institution rooms with Realtime message updates, eligible-member direct chats, private media, image/video/voice-note attachments, blocking/unblocking, report submission and National Admin moderation.
- Added profile-avatar upload in the settings form and narrow public organization profile routes for explicitly published, active organizations. Active assigned administrators can edit descriptions, logo/cover and public contact links; official identity/governance fields remain synchronized from `org_units`.
- Media uploads use Supabase Storage directly from the browser to avoid Next Server Action body-size limits. Chat attachments remain private, organization images are served through short-lived signed URLs only while the profile is published (or to its assigned administrator), and member avatars use the existing public member-identity projection.
- Added forward-only migration source `supabase/migrations/20261208044237_chat_avatars_organization_profiles.sql` for eligibility/RLS, rooms, direct messages, blocks, reports, media buckets/policies, moderation routines and public organization profiles.
- Recorded DEC-022 through DEC-024 in the approved decisions register. Updated public/member navigation and organization administration screens.
- Verification: `npm run typecheck`, `npm run build`, `npm run test:e2e` (13 passed, one existing desktop-only skip), and `git diff --check` passed. The browser suite validates existing desktop/mobile public/auth boundaries; it does not exercise authenticated chat/profile workflows because the migration is not applied.
- No invitation email was sent; no appointment, member, seat or membership record changed. No deployment, push or commit occurred. The unrelated untracked `naasconnect-repository-history.bundle` was preserved.

### 2026-12-08 — Chat and avatar upload failure diagnosed
- Owner reported `/app/chat` showing a generic load failure and avatar uploads failing.
- Read-only Supabase inspection confirmed the feature migration is absent from applied history; the expected chat tables and `profile-avatars`, `chat-media`, and `organization-public-media` buckets are also absent. This explains both runtime failures. No database changes were made.
- Improved chat's missing-schema message so it distinguishes an uninstalled setup from transient service errors.
- Changed avatar flow to upload on file selection with byte-progress reporting, preview, a clear “uploaded; save profile to apply” state, and an option to remove an unsaved staged image. Upload errors now distinguish missing bucket and denied storage permissions. Progress uses the signed-in user's session token and the existing owner-path storage policies.
- Owner subsequently authorized applying the exact migration to the connected Supabase project. Applied as version `20261208044237`; verified all seven feature tables, all three storage buckets, the seeded active nationwide room, 389 unpublished organization-profile rows, storage policies and `chat_messages` membership in `supabase_realtime`. No profile was published, and no appointment, seat, member or membership data was changed.
- Post-DDL security advisory flags the new `SECURITY DEFINER` RPCs because authenticated callers can execute them; each RPC is intentionally exposed to authenticated users and performs its own eligibility, organization-admin or National-moderator authorization checks. The existing leaked-password-protection warning remains unresolved and is unrelated.
- Validation: `npm run typecheck`, `npm run build`, and `git diff --check` passed. The browser suite against the already-running preview had five failures in existing login/public-navigation assertions (8 passed, 1 skipped); these do not verify chat/avatar workflows. Avoid rebuilding while the user's dev server is using the shared `.next` directory.
- The database setup is now installed and the preview responds on port 3000. Authenticated chat and avatar upload still need a browser check with an eligible account; the feature is not deployed to production.

### 2026-12-08 — In-app appointment acceptance, resources and typography
- Owner requested that an approved Union Admin nominee be able to accept inside NAASCONNECT, with an in-app notification and optional email notice/sign-in link. Added DEC-025; nomination eligibility and the National-to-Union approval boundary remain unchanged.
- Local application changes now let the exact confirmed nominee account open `/admin/invitation` from an in-app notification and accept an approved request without first receiving an email. The Edge Function validates the confirmed user ID/email, active approved seat and approval record before activating membership. Optional email sign-in links remain available and no longer gate acceptance.
- Added forward-only migration source `supabase/migrations/20261208050640_admin_appointments_in_app_acceptance.sql`. It adds nominee-only RLS access after approval, an in-app notification on approval, and a duplicate-safe notice for already-approved/invited nominees. It has **not** been applied; applying it writes notification rows and changes RLS/function-trigger state, so explicit owner approval is required.
- Added public `/resources` and `/resources/bible` routes. Generated the reader dataset from the supplied KJV source with 66 books, 1,189 chapters and 31,102 verses; the generation script rejects incomplete chapter/verse sequences and excludes Apocrypha books. The reader supports book/chapter navigation and text search.
- The supplied Sabbath School PDF carries a “All rights reserved” notice. No PDF text was copied or exposed in the public app; `/resources/study-guide` links to the official Adult Bible Study Guide website and explains the existing rights and two-distinct-Union approval gates. The structured in-app guide/upload/review workflow remains outstanding pending rights verification and implementation.
- Replaced the previous DM Sans/Manrope font stacks with Inter and applied the requested base font variables, sizes, weights, feature settings and wrapping/line-height safeguards. A browser screenshot/visual pass is still needed to confirm the reported overlap is fixed on the exact pages/devices.
- Validation: `npm run typecheck`, `git diff --check`, and the KJV extraction checks passed. Authenticated acceptance and in-app notification behavior remain unverified until the migration is explicitly approved/applied; no migration, email send, account/seat/membership mutation, deployment or commit occurred.

### 2026-12-08 — Public literature, global typography and live nominee acceptance
- Owner confirmed distribution rights for the supplied KJV and study guide, and future literature selected for NAASCONNECT; all published resources must be publicly accessible without sign-in. DEC-026 records this public-access decision and DEC-027 records the global Inter specification. DEC-017's dual-Union approval workflow remains for additional guide publications.
- Added the supplied Q4 2026 Teachers Edition PDF at `public/literature/adult-sabbath-school-study-guide-2026-q4.pdf`. `/resources/study-guide` now embeds and links to the PDF and indexes all 13 lessons; `/resources` links directly to the reader. Rights confirmation is from the owner; the PDF itself retains its publisher copyright notice.
- Added root-imported `app/typography.css` applying Inter to all interface elements, the requested body and h1/h2/h3 metrics, medium-weight buttons and monospace code. Browser assertions cover computed typography and horizontal overflow on desktop/mobile.
- Applied the appointment acceptance migration to the connected Supabase project as version `20261208052743_admin_appointments_in_app_acceptance`; verified the live migration ledger and the nominee's deduplicated in-app approval notification. Deployed `admin-appointment` Edge Function version 9 with `verify_jwt=true`.
- The existing Union Admin request remains `approved`, the seat remains `awaiting_appointee`, and the nominee has not accepted. No membership or seat was activated by this work. The nominee must sign in to their existing confirmed account and accept; the owner or maintainer must not accept on their behalf.
- Validation: 4 targeted Playwright tests passed on desktop and mobile, including 13 lesson entries, public PDF response/content type, Inter body and heading metrics, Bible navigation/search and no horizontal overflow. `npm run typecheck` and `git diff --check` passed.
- The frontend changes remain local to `integration/naasconnect-cumulative` and are not deployed to Vercel. No email was sent, commit was made, or production app deployment performed.

### 2026-12-08 — Nominee acceptance failure and visual polish
- Owner reported acceptance returned a generic failure. Supabase logs show two authenticated POSTs to `admin-appointment` (05:40:10 and 05:40:51 UTC) returned HTTP 400. Read-only DB checks confirm the request remains `approved`, seat `awaiting_appointee`, the logged-in user is the linked nominee, no matching admin membership exists, and the approval notification exists. No database state was changed by the failed attempts.
- Deployed `admin-appointment` version 10, retaining JWT verification and adding safe diagnostics/codes for invalid JSON, malformed request IDs and unsupported actions. Updated the server action to parse only the response code/status (not tokens or profile data) and render a clearer retry message. The endpoint log does not retain request bodies, so the exact early rejection is not yet provable; a new nominee-initiated retry is needed to capture the new safe diagnostic.
- Applied a first shared visual-polish pass: readable 14px/20px body text, 12px supplementary text, Inter controls/buttons at the requested weight, wrapping safeguards, more spacious responsive appointment cards, subtle forest/gold surfaces, and reduced-motion support. This improves core interface consistency; a full route-by-route product redesign and visual audit remain ongoing.
- Validation: `npm run typecheck`, `git diff --check`, and 6 desktop/mobile Playwright tests passed, including font family/metrics, Bible search/navigation, public study guide PDF delivery, and horizontal overflow checks. The local frontend remains undeployed to Vercel.

### 2026-12-08 — Appointment success discrepancy and welcome notice
- User reported seeing a success message after accepting. Rechecked Supabase after that report: request `687a5c10-874c-483c-9bfe-4b386ab3b9b4` is still `approved`, `accepted_at` is null, its seat is `awaiting_appointee`, and no active matching `union_admin` membership exists. There are no version-10 function invocation logs after deployment. The exact success message is absent from the current repository. The frontend success claim is therefore not verified against the authoritative database and may be from stale/different UI state; no access was granted by this check.
- Added DEC-028 and forward migration source `supabase/migrations/20261208060017_admin_appointment_acceptance_welcome_notification.sql`. It adds a deduplicated welcome notification only after an appointment status transitions to `accepted`, and safely backfills only requests whose seat and matching administrator membership are active. It does not create an active notification for the currently pending nominee.
- Updated the member notification inbox to label accepted-appointment notices as “Welcome.” Applied the migration to Supabase as `20261208060017_admin_appointment_acceptance_welcome_notification`; verified the live migration entry and confirmed no welcome notice was sent because the appointment has not reached accepted/active state.
- User confirmed the local port-3000 UI displayed its success text, although the database had not yet transitioned. After a hard refresh and retry, Supabase recorded a successful `admin-appointment` version-10 invocation (HTTP 200 at 06:06:27 UTC).
- Verified the request is `accepted` with `accepted_at` recorded; the Union Admin seat is `active`; the nominee has a matching `union_admin` membership with `status='active'`. The acceptance trigger created exactly one “Welcome to your Union Admin workspace” notification linking to the Admin Dashboard. The welcome explains the scoped workspace navigation, Union authority boundary and separate Member workspace.
- The candidate now confirms access to the Union Admin interface. Acceptance and the welcome notification are verified end-to-end. No manual membership activation or email was used.

### 2026-12-08 — Public frontend visual audit
- Captured and reviewed the public website at desktop (1440 × 1000) and mobile (390 × 844), covering 12 destinations including homepage, sign-in/portal selection, public pages, Bible reader and study guide. `/welcome` redirects to `/login`.
- Public routes loaded without JavaScript page errors or document-level horizontal overflow. Inter was present across the tested public interfaces. Targeted Playwright verification: 11 passed, 1 expected desktop-only skip.
- Recorded the findings and priorities in `docs/audits/NAASCONNECT_FRONTEND_VISUAL_AUDIT_2026-12-08.md`. Most actionable: portal/login links render at 10–11px with undersized hit areas; the PDF endpoint is healthy but the embedded reader appeared blank in headless screenshots; public news/events/organization destinations have no published records; the public/auth/resource surfaces need a more unified visual system.
- Unauthenticated requests to member and admin routes correctly redirect to `/login`, so signed-in member and role-specific admin screens remain unaudited. No credentials were requested. Finish those areas with owner-controlled test access or privacy-redacted screenshots/screen recording.
- No application, database, account, or deployment changes were made. The working tree was already dirty; no existing changes were reverted.

### 2026-12-08 — Public visual-polish implementation
- Owner asked to implement the visual audit recommendations. Preserved the existing Inter typography and forest-green/gold brand direction; reused the existing workspace color tokens rather than introducing a separate palette.
- Updated the public header and home/marketing/news/event/community/about/resources entry points to use shared forest-green actions and neutral/brand surfaces. Unified organization-directory/profile links, member sign-in, and resource surfaces while preserving distinct administrator-role accents.
- Increased public navigation and login/portal support links to 14px and 44px minimum hit areas. Changed the portal selector to two columns on desktop and a stacked layout on mobile. Kept the decorative login rings within their panel.
- Added a visible compatibility instruction and accessible description for the embedded guide PDF, retained its direct open/download links, and reduced viewer height modestly. The guide still appears blank in the headless screenshot; standard-browser rendering remains to be confirmed before selecting a replacement viewer.
- Added responsive visual tests for brand color consistency, link sizes/tap targets, portal grid columns, study-guide fallback text, and organization header overflow at 320px.
- Verification: `npm run typecheck`, `git diff --check`, and targeted Playwright suite passed (21 passed, 1 expected desktop-only skip). Local screenshot checks reported HTTP 200, no JavaScript errors, no document horizontal overflow at 1440px/390px, and no login-panel overflow; portal cards are now two-column desktop/one-column mobile.
- Public news/events/organization records were not created or published because no approved content was provided. Authenticated member and administrator visual audits remain outstanding. No database changes, deployment, or commit occurred.

### 2026-12-08 — Administration typography and text wrapping
- Owner pointed out serious text presentation issues across admin portals. Inspected shared admin CSS and found many role navigation labels, table headers/cells, status text, form labels and supporting content explicitly reduced to 8–11px; table cells also forced `white-space: nowrap`.
- Added shared rules under the authenticated admin shell: body text/form controls/table cells at 14px, secondary details at 12px, category/kicker text at 12px, wrapping for long labels/records, readable navigation labels, and 44px admin action targets. Kept table-level horizontal scrolling for wide datasets rather than shrinking content.
- Added browser assertions using realistic admin markup for body copy, metadata, table cells, and desktop/mobile navigation typography. Protected real admin routes still require the account session and redirect to sign-in in this audit browser; no credentials were requested.
- Verification: `npm run typecheck`; targeted `tests/visual/visual-polish.spec.ts` passed on desktop and mobile (10 passed); complete relevant visual suite passed 21 tests with one expected skip; `git diff --check` passed.
- User requested commit/push/deployment. The branch is 11 commits ahead of origin and the worktree contains many unrelated, uncommitted product/database changes. No local Vercel project link or CLI is present. Do not deploy or push the entire dirty worktree indiscriminately; first stage only the intended visual changes and validate the target preview/deployment path. No commit/push/deployment occurred in this step.
