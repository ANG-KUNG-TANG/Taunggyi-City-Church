# Release 1 acceptance test plan

**Status:** Draft for execution and approval, 17 December 2026

## 1. Rules and evidence

This plan complements the OOAD §22–23 test cases and traceability matrix, the 11 November reversal addendum and the 6 December bilingual addendum. It groups requirements into executable acceptance work; it does not replace detailed test cases or claim pass results. Record each case with date, environment, commit, tester, expected/actual result, pass/fail, redacted evidence, defect ID and retest. Use only synthetic data in an isolated test environment; no live financial or member writes for testing.

Evidence status: live frontend login page, CSRF and public announcements GETs returned 200; earlier local backend tests passed (893 tests and 424 subtests); developer reported cross-browser and role-login success. Detailed individual acceptance results below are not recorded yet.

## 2. Core functional acceptance

| ID | Requirement | Scenario and expected outcome | Status |
| --- | --- | --- | --- |
| UAT-01 | FR-01–03 | Anonymous user sees only published church information, activities and announcements; drafts/private records not exposed | Pending |
| UAT-02 | FR-04 | Valid login for each staff role, invalid login denied, refresh and logout work; direct protected requests without credentials denied | Reported core login working; formal evidence pending |
| UAT-03 | FR-05–07, FR-21 | Pastor accesses permitted church-wide member operations; Zone Leader can create/view/edit only assigned-zone members; direct cross-zone requests denied | Pending |
| UAT-04 | FR-08–09 | Pastor manages zones and assigns eligible Zone Leaders; verify assignment effective dates and expired/unassigned account denial | Pending |
| UAT-05 | FR-10–13 | Eligible sessions and attendance/visitor counts work; Present/Absent only, duplicates and negative counts rejected, reports scoped correctly | Pending |
| UAT-06 | FR-14–15 | Authorized publication moves approved content into public list; Zone Leader denied; draft content remains private | Pending |
| UAT-07 | FR-16–18, FR-21 | Administrator creates staff and assigns permitted roles; denied self-elevation and unauthorized changes; audit entries reflect actor and change | Pending |
| UAT-08 | FR-19–20 | Attendance state transitions enforce lifecycle; closed session cannot be directly edited; authorized correction is audited | Pending |
| UAT-09 | FR-22–23, FR-33 | Create/edit permitted pending donations/fund records; anonymous donor identity NULL; validate amount, date, category, currency | Pending |
| UAT-10 | FR-24–25, FR-30 | Authorized approve/reject decisions record actor/time/reason; repeated decision rejected; history and audit retained | Pending |
| UAT-11 | FR-26–29 | Daily/monthly totals, dashboard and reports include authorized sources/adjustments only; income/expenses separated and currencies not combined | Pending |
| UAT-12 | FR-31 | Zone Leader and public users denied every restricted finance API, not just hidden UI links | Pending |
| UAT-13 | FR-32, revision addendum | Immutable authorized originals; separate pending adjustment; wrong sign, zero balance and over-reversal denied; exact limit allowed | Pending |
| UAT-14 | FR-32, revision addendum | Concurrent/pending cumulative reservations; pending edit excludes its own old delta; revalidate under lock at approval; no double reversal | Pending |
| UAT-15 | FR-34–42 | Dashboard/sidebar requirements: retrieve v1.2 and confirm exact ID-to-criteria mapping before assigning pass status | Blocked on baseline source |
| UAT-16 | FR-43–45 | Both languages on public/staff views; switch without logout; persist account and public-browser preferences | Pending |
| UAT-17 | FR-46–47 | All app-owned text translated; Burmese Unicode input/search/storage/display/export and font rendering; user-authored content unchanged | Pending |
| UAT-18 | FR-48–49 | Locale-aware dates/numbers without changing values or currency; missing-key tests and fluent Burmese terminology review | Pending |

## 3. Operational / nonfunctional acceptance

| ID | Baseline | Expected result |
| --- | --- | --- |
| OPS-01 | NFR-01–02 | No unauthorized records, tokens or secrets exposed; secure cookie/CSRF and role denials verified |
| OPS-02 | NFR-03–04, 08 | Atomic financial approvals/audit, validation and concurrency constraints proven |
| OPS-03 | NFR-05 | Define owner-approved workloads and targets, then measure latency, connections and errors |
| OPS-04 | NFR-06, 09 | Review navigation, accessible controls, keyboard, focus, contrast, errors and mobile/tablet layouts in both languages |
| OPS-05 | NFR-07 | Setup documented and repeatable; CI/uv and Docker dependencies aligned |
| OPS-06 | NFR-10 | Backup/restore test in isolated database branch; record recovery objectives and owner approval |
| OPS-07 | NFR-11–12 | Environment isolation, migration process, monitoring, safe logging, rollback smoke test and incident procedure |

## 4. Execution order

1. Verify database/route isolation and establish synthetic fixtures: administrator, pastor, two zones, two separately assigned leaders, unassigned account and test records.
2. Test authentication, permission denials and cross-zone boundaries first; resolve critical failures before business workflow tests.
3. Test members/zones, attendance, publication, administration, then finance (including rejection and concurrency cases).
4. Review dashboards, sidebar, language, accessibility and responsive layout on desktop and mobile; test reporting/export only as supported and approved.
5. Run automated suites at the exact release candidate commit, capture CI links, record defects, retest and obtain sign-off.

## 5. Acceptance evidence template

| Field | Entry |
| --- | --- |
| Case ID / requirement | |
| Commit / environment / database branch | |
| Tester / date / role | |
| Test steps and synthetic fixture IDs | |
| Expected result | |
| Actual result | |
| Pass / Fail / Blocked / Not run | |
| Redacted evidence link / defect ID | |
| Retest / reviewer | |

Release gate: no unresolved critical authorization, privacy, data-integrity or recovery defects; agreed scope passes, test evidence reviewed, and project owner signs off. Beta availability is not formal acceptance.
