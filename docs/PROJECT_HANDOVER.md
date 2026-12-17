# Project handover — Release 1 online beta

**Date:** 17 December 2026  
**Status:** Draft for project-owner review  
**Baseline commit:** `400e2cee422c276695ae6a8356eb23b2aea86f55`

## 1. Purpose and scope

Record the implementation milestone after the December deployment work, preserve the original design decisions, and identify evidence needed for formal acceptance. Do not interpret an available UI or passing build as proof that every requirement is implemented or verified.

## 2. Design source register

| Source | Scope and status |
| --- | --- |
| `Taunggyi_City_Church_OOAD_System_Design.pdf` (4 Nov 2026, 61 pages) | Proposed Release 1 baseline; sections 1–30; FR-01–33 and NFR-01–12 |
| `Taunggyi_City_Church_OOAD_System_Design_Updated.pdf` (64 pages) | Same baseline plus 11 Nov strict financial reversal addendum (pp. 62–64) |
| `TCC_Dashboard_Sidebar_and_Bilingual_Language_Addendum_v1.3.pdf` (6 Dec, 2 pages) | Proposed FR-43–49: English/Burmese UI, language selector, persistence, translation coverage, Unicode, locale formatting and quality; supplements v1.2 |

The v1.2 dashboard/sidebar addendum is referenced but not included among the three supplied PDFs. Retrieve it and reconcile FR-34–42 before claiming complete requirement traceability. The v1.3 default-language and terminology decisions still require owner approval per its change-control section. The strict reversal implementation decision does not assert separate leadership approval.

## 3. Implementation snapshot

| Item | Evidence / status |
| --- | --- |
| GitHub main | `400e2ce` verified; merged permanent API rewrite |
| Frontend and backend | Both permanent Production aliases Ready at the same commit, verified 17 Dec |
| Live frontend routing | `/login`, `/api/v1/auth/csrf/`, `/api/v1/public/announcements/` returned HTTP 200 through frontend after merge |
| Database | Announcement list read succeeded (0 records at smoke test); write and branch isolation not independently validated |
| Browser and staff access | Developer reported everything working after browser testing; retain this as user-reported evidence, not a formal UAT record |
| Automated backend tests | Earlier local run: 893 passed and 424 subtests passed on uv dependency branch; not a fresh test run on release commit |
| Frontend CI | Earlier formatting issue in `vercel.json` fixed before merge; capture latest workflow artifacts before sign-off |
| Release maturity | Stable online beta; no formal launch or full security/functional sign-off |

## 4. Deployment decisions and lessons

1. Moved Vercel backend packaging to `pyproject.toml` and `uv.lock`; dev tools installed in uv dev group (PR #76). Existing pip-based CI/Docker workflows still need alignment.
2. `config.settings.vercel` maps Neon PG variables to Django DB variables before importing Production settings. Uses explicit PostgreSQL TLS `verify-full`, short-lived connections, secure cookies and redacted diagnostic logging.
3. Fixed signing-key validation (independent hexadecimal secrets), CSRF trusted origins and allowed host configuration. Never disable CSRF to solve a routing issue.
4. Fixed old feature/deployment-specific API rewrites. Permanent Production frontend now rewrites `/api/*` to `https://taunggyi-city-church-backend.vercel.app/api/*`.
5. Preview was used for protected integration testing; permanent Production URLs are now the public beta. The same static rewrite affects future Preview builds, so environmental separation is a priority before more test writes.
6. First staff bootstrap command exists for an empty database only. Subsequent accounts are created using the authorized staff management UI; do not rerun bootstrap to create additional users.

## 5. Role and data boundaries (design baseline)

- Public visitor: published church information, activities and announcements only.
- Zone Leader: assigned-zone member and attendance workflows; no finance access.
- Pastor: church-wide member and attendance workflows, zone management and assignment; authorized financial access.
- Administrator: staff and role management, content/system administration, authorized finance; administrator role alone does not imply member-data access.
- Authorization must be enforced by Django, not only by hidden sidebar links. No role self-elevation. Audit sensitive changes.
- Finance: anonymous donations store no donor identity; only authorized records/adjustments contribute to confirmed totals. Preserve immutable original authorized records, separate signed adjustments and append-only authorization history. Reversal sign and limit are validated against remaining net amount, including pending reservations, and revalidated under locks at approval. Do not combine currencies or silently overwrite records.
- English/Burmese UI: preferences do not affect permissions, stored business values or currencies. User-authored text is not silently translated.

## 6. Handover gates

Before actual church data or general launch: isolate Preview/Production databases and routes; rotate any previously exposed/shared signing keys with a documented session impact; verify role denials and data scopes; confirm actual database migration and recovery procedures; implement or validate durable media and email as required; capture UAT evidence, Burmese review, accessibility and security results. Obtain owner approval for unresolved business decisions in OOAD §28 and v1.3. See [backlog](PROJECT_BACKLOG.md) and [acceptance plan](ACCEPTANCE_TEST_PLAN.md).

## 7. Evidence sources

GitHub `main` at baseline commit: `frontend/vercel.json`, `frontend/package.json`, `frontend/vite.config.ts`, `backend/pyproject.toml`, `backend/config/settings/{base,dev,prod,vercel}.py`, `backend/.env.example`, `.github/workflows/python-package.yml`, staff management serializer/view and bootstrap command. Vercel alias/deployment metadata and read-only API tests from the 17 Dec integration session. User-reported browser test results. Design sources in §2. No private secret values are included.
