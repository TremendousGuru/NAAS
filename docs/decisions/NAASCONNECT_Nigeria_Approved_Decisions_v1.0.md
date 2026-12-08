# NAASCONNECT Nigeria — Approved Decision Register

**Version:** 1.0  
**Date:** 2026-11-21

| ID | Decision | Approved rule |
|---|---|---|
| DEC-001 | Product name | The software name is **NAASCONNECT Nigeria**. Do not abbreviate or alter the spelling to NASCONNECT. |
| DEC-002 | Organizational approach | The platform connects existing NAAS/ASF and church structures; it does not replace or compete with them. |
| DEC-003 | Infrastructure | Supabase backend, GitHub source repository, Vercel hosting/deployment. |
| DEC-004 | Identity | One person has one account and may hold multiple organizational memberships and scoped roles. |
| DEC-005 | Organizational types | National, union, zone, campus/ASF, and local church are supported organization types. |
| DEC-006 | Organization onboarding | Organizations may apply; authorized administrators may also onboard organizations within their jurisdiction. Approval is required before administrative authority is granted. |
| DEC-007 | Campus transition | Campus/ASF leadership handover requires approval by the responsible zone authority. |
| DEC-008 | Zone transition | Zone leadership handover requires approval by the responsible union authority. |
| DEC-009 | Union transition | Union leadership handover requires approval by the national authority. |
| DEC-010 | National transition | The designated national oversight authority remains to be formally established. |
| DEC-011 | Event authority | Executives may create events within their organization; event editing/removal is limited to authorized administrators in that scope and higher authorized oversight. Peer administrators cannot manage each other's events. |
| DEC-012 | Membership records | Membership-record management follows the previously approved restricted campus/organizational administrative model; ordinary executives do not automatically receive unrestricted record access. |
| DEC-013 | Global Status | Individual members and authorized organizational publishers can publish status updates. All authenticated members can view active global statuses regardless of organization. |
| DEC-014 | Status lifecycle | Statuses default to 24-hour expiry; persistent posts and announcements are separate. |
| DEC-015 | Developer independence | Authorized administrators must operate the platform through its UI without developer/backend access for routine tasks. |
| DEC-016 | Institutional handover | Ownership, credentials, documentation, and operational control must be transferable to NAAS. |

## Change control

Any change to an approved decision must be recorded with:
- decision ID,
- proposed change,
- reason,
- affected modules/data/security,
- approval authority,
- effective version/date.

Do not silently change approved product naming, organizational authority, transition approval chains, or global status visibility.

## Additional owner-approved product decision — 2026-12-06

| ID | Decision | Approved rule |
|---|---|---|
| DEC-017 | Bible and lesson-study experience | Keep the KJV Bible and lesson-study guide PDFs as repository source assets and provide navigable in-app reading experiences. Bible reading uses the standard 66-book canon and supports book/chapter/verse navigation and scripture search. Lesson content must be organized into ordered weeks, days and topics. A National Admin uploads and prepares a guide; at least two distinct Union Admin users from two different Unions must approve additional guide publications. All published literature must be accessible from the public, logged-out resources library. |

The lesson approval implementation must enforce publisher and approver identity, count, Union scope and publication state server-side/database-side, not only in the user interface. A National Admin is not a Union approver.

## Additional owner-approved product decisions — 2026-12-07

| ID | Decision | Approved rule |
|---|---|---|
| DEC-018 | Approved member eligibility | For member-only access and administrator/EXCO nomination eligibility, an approved member has a confirmed Supabase email, a completed member profile, and an active membership in the approved ASF/chapter (campus) organization. The owner confirmed the existing automatic affiliation from an approved institution selection is the intended way to establish this campus membership; no separate chapter approval is required for this baseline membership state. An account or profile alone is not sufficient. The target role's Union, Zone, or chapter jurisdiction must also match. |
| DEC-019 | Administrator and EXCO hierarchy | National Admins nominate eligible members for Union Admin seats; Union Admins nominate eligible members for Zone Admin seats; Zone Admins nominate eligible members for chapter/ASF (campus) Admin seats. The nominee must complete the existing secure invitation/acceptance process before the role activates. Each organization’s authorized Admin/President may configure its EXCO and submit eligible members for positions; the immediate parent authority must approve before activation (Union EXCO by National, Zone EXCO by Union, chapter/ASF EXCO by Zone). All checks must be enforced server-side/database-side. |
| DEC-020 | National-level oversight | National has no parent organization in the current hierarchy. National EXCO appointments and future National leadership transitions are deferred until the authorized National oversight body and process are formally established. No National Admin may self-approve or bypass this boundary. This does not undo the already provisioned initial National Admin account. |

These decisions clarify the previously recorded product direction; they do not authorize a live database write or change migration history. Preserve the existing one-person/one-account model, member access for people who also hold administrator roles, and the requirement that administrative authority is separate from ordinary ASF membership.

## Additional owner-approved product decision — 2026-12-08

| ID | Decision | Approved rule |
|---|---|---|
| DEC-021 | Staged Auth email delivery | Use Supabase's built-in SMTP during development. The owner intends to configure a custom SMTP provider (for example, Resend or another approved service) when preparing for public launch or after Church Leaders approve the launch. The built-in SMTP is restricted to pre-authorized Supabase organization team addresses; NAASCONNECT/ASF membership does not confer Supabase project-team access. Do not add members to the Supabase team merely to deliver Auth emails. Do not treat invitations to non-team member addresses as deliverable until custom SMTP is configured. |

Supabase documents the built-in SMTP restrictions at [Auth custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Until custom SMTP is configured, keep non-team appointment requests pending at the approved/awaiting-invite stage rather than attempting to bypass email delivery.

## Additional owner-approved product decisions — 2026-12-08

| ID | Decision | Approved rule |
|---|---|---|
| DEC-022 | Member chat and media | Provide a nationwide community room and optional official National, Union, Zone and Institution rooms with real-time updates. Chat access requires a confirmed Supabase email, completed profile and active approved ASF/campus membership. Support private member-to-member conversations, blocking, message reporting and National-level moderation. Store shared media privately and limit images, video and voice recordings to 25 MB. |
| DEC-023 | Member avatars | Allow account holders to upload a JPG, PNG or WebP profile avatar up to 5 MB. Continue using the existing public member identity projection; expose only the chosen avatar with the member's public identity. |
| DEC-024 | Organization public profiles | National, Union, Zone and Institution administrators may edit the public description, logo, cover and contact links only for organizations they actively administer. Publishing is explicit; profile text and media are exposed publicly only while the profile is published and the organization is active. Official name, hierarchy, jurisdiction, verification and status remain controlled by the authoritative organization records. |
| DEC-025 | In-app administrator appointment acceptance | After the designated authority approves an existing-member nomination, notify the nominee in their NAASCONNECT inbox with a link to review and accept the appointment while signed in to their confirmed account. An optional email sign-in link may supplement the in-app notice, but email is not required for acceptance. Administrator access remains inactive until the nominee explicitly accepts and the database activates the approved role. |

DEC-025 changes only how an already-approved appointment reaches and is accepted by the nominee. The nomination eligibility, approval hierarchy and scope restrictions in DEC-018/DEC-019 remain unchanged.

| DEC-026 | Public availability of confirmed literature | The owner confirms distribution rights for the supplied Bible and study-guide literature and future literature selected for NAASCONNECT. Publish these works in public, logged-out reading routes with source attribution; do not make access dependent on an account. The existing guide preparation/approval process for additional publications in DEC-017 remains in force. |
| DEC-027 | Global interface typography | Apply the owner's Inter font stacks and supplied body, heading, button and code typography across public, member and administrative interfaces. No interface may retain a separate font family. |
| DEC-028 | Administrator appointment welcome notice | After the database records a nominee's acceptance and activates the assigned administrator membership, send a deduplicated in-app welcome notification linking to the Admin Dashboard and summarizing navigation, scope boundaries and the separate Member workspace. Never send an active-access welcome based only on a client success message. |
