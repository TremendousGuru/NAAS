# NAASCONNECT Frontend Visual Audit — 8 December 2026

## Status and scope

This is a local, unauthenticated visual audit. It is not a production-site acceptance sign-off.

- Branch: `integration/naasconnect-cumulative`
- Environment: local Next.js development server on port 3000
- Viewports: desktop 1440 × 1000 and mobile 390 × 844
- Public routes visited: `/`, `/login`, `/portals`, `/resources`, `/resources/bible`, `/resources/study-guide`, `/about`, `/community`, `/news`, `/events`, `/organizations`, and `/welcome` (which redirects to `/login`)
- Protected routes were checked without signing in and redirected to `/login`; their authenticated views were not visually audited.
- No production deployment, authenticated account, or live UI data was changed for this audit.

The public pages loaded without JavaScript page errors at the tested sizes. The tested pages had no document-level horizontal overflow. The global Inter font stack was present. A targeted Playwright run completed with 11 passing tests and one expected desktop-only skip.

## Findings

### P1 — Study-guide reader appears blank in the browser audit

The study-guide page lists all 13 lessons and provides download and “open in a new tab” links, but its large embedded-reader area was blank in both desktop and mobile screenshots. The PDF endpoint itself returned HTTP 200 with `Content-Type: application/pdf`; the existing browser test also verified the endpoint and lesson index.

**Impact:** The advertised online-reading experience is not demonstrated by the current browser capture. This may be a limitation of the headless PDF viewer, rather than a failure in normal Chrome; it must be confirmed in a regular desktop and mobile browser before deciding whether the embed needs a compatible viewer or a clearer fallback.

### P1 — Portal and login links are too small

- On `/portals`, each “Continue to sign in” link renders at 10px text and 34px high on both viewports. The “Back to public website” link is 11px and 17px high.
- On `/login`, “Choose a different portal” and “Create a member account” render at 10px with a 12px text box; “Forgot password?” is also 10px.
- Desktop public-navigation links also have small hit areas compared with the main buttons.

**Impact:** These controls are harder to read and tap, especially for low-vision users and on touchscreens. Use the existing Inter styling, but raise secondary link type to a readable size and give interactive targets a consistent, accessible minimum height/padding.

### P1 — Public content destinations are empty

The current public `/news`, `/events`, and `/organizations` pages each show their designed empty state: no public articles, events, or organization profiles are published.

**Impact:** This is not a rendering defect, but it is a visible launch-readiness gap if these pages are expected to demonstrate an active national association. Publish approved content/profiles, or confirm that intentionally empty launch states are acceptable.

### P2 — Visual system varies across public, portal, login, and resource pages

The public header/content pages, portal chooser, login page, and resource pages use noticeably different surface and accent treatments. The login panel is navy/cobalt, while the resources pages use pale green surfaces; the portal chooser uses a distinct multi-accent card treatment. Typography is consistently Inter in the tested public interfaces, but component styling and color hierarchy do not yet read as one product system.

**Recommendation:** Define and apply a shared set of brand color, surface, border, spacing, and control tokens across the public/auth entry points, while keeping role-specific accents only where they communicate real scope.

### P2 — Desktop pages leave substantial unused vertical space

The resources index contains two cards near the top of the desktop viewport with no further visible content. The portal chooser stacks five full-width cards vertically even on desktop. News and organization pages show only a single empty-state block. This makes the desktop experience feel sparse and lengthens portal selection.

**Recommendation:** Consider a responsive two-column portal-card layout at wide breakpoints and use intentional supporting content or a more compact empty state on low-content pages. Keep mobile cards stacked.

### P2 — Bible reader is a long mobile reading column

The Bible reader works and displays the full chapter without horizontal overflow. On mobile, the reader controls occupy the top of the page and the full chapter follows as a long, text-dense column.

**Recommendation:** Preserve the simple book/chapter/search flow, but review verse spacing, reading width, and navigation access on-device. This is a refinement, not a confirmed functional defect.

### P3 — Login decoration overflows its own panel

The decorative login background extends beyond its containing panel: measured `scrollWidth` was 892px against 662px on desktop, and 620px against 390px on mobile. The screenshot shows the rings being cropped as decoration, while the document itself has no horizontal overflow.

**Recommendation:** Keep the visual if intended, but isolate/clip the decorative layer so it cannot create accidental internal scrolling or obscure future content.

## What remains unaudited

The unauthenticated browser is correctly redirected for `/app/community`, `/app/settings`, `/admin`, `/admin/organizations`, and `/admin/onboarding`. This prevented review of the signed-in member workspace and role-specific administration interfaces. In particular, the audit does not verify:

- Member mobile navigation, dashboard, profile/settings, chat, notifications, or media-upload progress.
- National, Union, Zone, Campus, or Church administration screens and responsive sidebars.
- Nomination, appointment, moderation, or organization-profile workflows as rendered to their authorized users.
- Loading, error, empty, and populated states for authenticated data.

To complete those portions without sharing credentials, provide screenshots or a screen recording from an authorized signed-in session at desktop and mobile sizes. Please blur names, email addresses, member IDs, and other personal data. Alternatively, arrange an owner-controlled test account/session in the browser environment; do not send passwords in chat.

## Recommended next actions

1. Verify the study-guide embed in normal desktop Chrome and a mobile browser; retain the direct PDF download/new-tab fallback.
2. Fix the undersized login and portal links and bring desktop navigation hit areas into the shared interaction standard.
3. Decide which approved news, events, and organization profiles must be published before launch.
4. Apply a shared visual-token pass to public, authentication, and resource screens; review desktop density without weakening mobile layouts.
5. Complete authenticated member and each administrator-role audit using owner-controlled test access, then run interaction checks on both viewports.
6. Re-run the visual audit against the exact release candidate and verify the deployment URL/commit before calling the interface production-ready.

## Verification evidence

- `npx playwright test tests/visual/public-navigation.spec.ts tests/visual/resources.spec.ts` — 11 passed, 1 skipped (expected desktop-only skip).
- Public route checks — HTTP 200 at the tested destinations; no page JavaScript errors observed.
- Mobile overflow checks — document scroll width did not exceed viewport width on the tested public pages.
- Study-guide PDF — HTTP 200 and `application/pdf`; embedded PDF rendering remains unconfirmed outside the headless audit browser.
- No code, database, account, or deployment changes were made as part of this audit.

## Visual-polish implementation follow-up — 8 December 2026

The public/auth visual recommendations have since been implemented locally:

- Added shared forest-green primary, hover, and accent tokens and applied them to the public navigation, homepage actions/art, public content-page CTAs, member sign-in, portal selection, organization directory, and resource surfaces. Role-specific portal accents remain.
- Increased public desktop navigation and login/portal supporting links to 14px with 44px minimum interactive heights.
- Changed the portal chooser to a two-column desktop grid and a single-column mobile layout.
- Constrained the decorative login ring to its panel; measured panel `scrollWidth` now matches panel width at 1440px and 390px.
- Added a visible PDF-reader compatibility note, retained the open/download alternatives, and reduced the embedded viewer height slightly.
- Added a narrow 320px organization-header overflow check.

**Remaining:** The embedded PDF still appears blank in headless screenshots; confirm it in normal browsers before considering a viewer replacement. The news, event, and organization empty states remain until approved content is published. Authenticated member/admin views are still unaudited.

**Verification after implementation:** `npm run typecheck` passed; targeted Playwright checks passed 21 tests with one expected desktop-only skip; `git diff --check` passed. Desktop/mobile screenshots showed no document overflow on the reviewed public pages. No content was invented or published, and no database or deployment changes were made.

## Administrator typography follow-up — 8 December 2026

The owner identified text rendering and readability problems across administration pages. Inspection of the shared styles confirmed the concern: many administrator navigation labels, descriptions, table headers/cells, status labels and supporting text were explicitly set to 8–11px. Several admin table cells also had `white-space: nowrap`, allowing long names and organization details to remain on a single line.

The shared authenticated admin shell now normalizes body copy, form controls and table content to readable sizes; keeps supplementary detail at 12px; allows long names/labels/statuses to wrap; and maintains horizontal scrolling at the table container for genuinely wide tables. Administrator sidebar and mobile quick-navigation labels were raised, and the admin forms/actions received 44px minimum button heights.

**Verification limitation:** Protected administrator routes redirect to sign-in without a user-controlled authenticated session, so actual data-populated admin screenshots could not be captured. The shared rules were verified by browser assertions against realistic admin markup; the real member/admin screens still require visual sign-off in an authorized account after deployment.

**Verification:** TypeScript passed; admin/public visual assertions passed on desktop and mobile Playwright projects. Full relevant visual suite: 21 passed, 1 expected desktop-only skip. `git diff --check` passed.
