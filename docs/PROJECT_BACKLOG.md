# Project preparation and documentation backlog

**Snapshot:** 17 December 2026 | Proposed priorities for owner review

## 1. Documentation audit

Inspected GitHub `main`: root `README.md` contains only the project title; `frontend/README.md` is the Vite template; `backend/README.md` was not found at that path. This is a targeted audit, not an exhaustive repository-wide inventory. Preserve any existing documents elsewhere and reconcile rather than overwrite them.

| Deliverable | Current state | Next action |
| --- | --- | --- |
| OOAD baseline and strict reversal addendum | Existing proposed design and recorded reversal decision | Preserve as design history; reconcile with implementation evidence |
| Dashboard/sidebar v1.2 addendum | Referenced in v1.3; source not supplied here | Retrieve and register FR-34–42 |
| Bilingual addendum v1.3 | Existing proposed FR-43–49 | Approve scope/default/terminology; review coverage |
| Root README / setup guide | Draft replacements in this pack | Review and commit documentation PR |
| Deployment runbook | Draft in this pack | Verify recovery, branch mappings, release procedure |
| Acceptance plan | Draft in this pack | Execute and fill evidence |
| As-built architecture and ERD | Not validated against all current code/migrations | Generate after model/API review; compare with OOAD |
| API reference | Full endpoint inventory not reviewed | Document methods, payloads, auth, errors, pagination and permissions from actual URL/view/serializer code |
| Role-specific user manuals | Not prepared in this pack | Capture sanitized UI screenshots after acceptance |
| Operations, privacy and support policies | Not yet approved | Establish ownership, incident handling, backup/retention, support and launch sign-off |

## 2. Prioritized next phase

| Priority | Work item | Definition of done |
| --- | --- | --- |
| P0 | Isolate Preview API routing from Production | Environment-aware routing design; isolated preview backend target; tests prove preview cannot accidentally write production data. Preserve same-origin cookie/CSRF behavior. |
| P0 | Verify Neon and signing-key isolation | Actual branch mapping documented without credentials; separate keys and DB access; exposed/shared keys addressed through safe rotation plan |
| P0 | Security and role acceptance | All protected routes deny unauthorized roles, cross-zone access and finance leakage; CSRF/JWT, session lifecycle and audit verified |
| P0 | Recovery and migration procedures | Tested restore in isolated branch; reviewed release migration and rollback plan; backups/recovery objectives approved |
| P1 | Finish documentation PR | Review this pack, preserve existing documents and record design sources; no app configuration change |
| P1 | Align backend CI to uv | Separate PR using locked dependencies; retains pip audit equivalent, Docker verification, migration and test gates; review before retiring legacy requirements |
| P1 | Module UAT | Execute acceptance plan with test data and record defects/evidence; include full finance adjustments and report checks |
| P1 | Dashboard/sidebar and bilingual review | Retrieve v1.2, confirm FR-34–49, review roles, navigation, Unicode, persistence, responsiveness and fluent Burmese terminology |
| P1 | As-built API, ERD and user manuals | Current code and screenshots reviewed; no claims based only on design |
| P1 | Operational readiness | Review distributed throttling/cache, durable media, email/password recovery, logging, alerting and performance targets; resolve launch-critical gaps |
| P2 | Official launch preparation | Confirm approved scope, real-data migration, staff training, privacy/retention and sign-off; custom domain optional |

## 3. Business decisions to resolve with project owner

OOAD §28 and financial revision addendum leave decisions open, including creator self-authorization, two-person approval/separation of duties, rejected-record resubmission, currencies, date/timezone policy, payment methods, category administration, retention and report exports. The bilingual addendum requires approval of default language, translation scope and terminology. Do not invent policy in the implementation or user manual.

## 4. Suggested project workflow

First commit the documentation-only branch after reviewing the existing repository. Next address environment isolation in a dedicated technical PR before any more experimental online writes. Execute functional acceptance against the isolated environment, one module at a time. Update docs alongside code and capture test evidence for every resolved defect. Keep the stable beta available without introducing real records prematurely.

## 5. Release classification

- Achieved: stable online beta, permanent frontend/backend URLs, live API and database read verification, user-reported browser login success.
- Pending: detailed UAT, as-built documentation, isolated test environment verification, production security and backup/recovery sign-off.
- Not implied: official launch, every module fully accepted, formal project-owner approval or readiness to store real church records.
