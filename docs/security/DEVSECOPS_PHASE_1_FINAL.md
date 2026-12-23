# TCC DevSecOps Phase 1 — Final Security Assessment

## 1. Document control

| Field | Value |
|---|---|
| Project | Taunggyi City Church |
| Assessment date | 2026-12-23 |
| Phase | DevSecOps Phase 1 |
| Security baseline | v0.7.0-application-security-complete |
| Planned milestone | v0.8.0-devsecops-automation-complete |
| Verified security merge | e623e95 |
| Implementation status | Completed |
| Release status | Pending documentation merge and milestone tag |

## 2. Executive summary

DevSecOps Phase 1 establishes automated repository security scanning,
dependency maintenance and protected pull-request workflows.

The implementation introduces CodeQL, Gitleaks, grouped Dependabot
updates, security regression tests and branch protection.

Eight CodeQL information-disclosure findings were remediated.
The remaining avatar-related finding was reviewed and dismissed as
a false positive for the reported data-flow path.

This assessment does not certify that the application is free of
vulnerabilities. Previously accepted risks and deferred controls
remain applicable.

## 3. Implementation history

| Pull request | Purpose |
|---|---|
| #87 | Application security hardening |
| #88 | DevSecOps repository security automation |
| #91 | CodeQL remediation and avatar source hardening |

| Commit | Purpose |
|---|---|
| 96c69f0 | Application security milestone |
| e9a0a9e | DevSecOps automation merge |
| dcb74cf | CodeQL remediation implementation |
| e623e95 | CodeQL remediation merge |

## 4. Automated security controls

### 4.1 CodeQL

Workflow: `.github/workflows/tcc-codeql.yml`

- Python analysis.
- JavaScript and TypeScript analysis.
- Security-extended queries.
- Pull-request and push analysis for main and dev.
- Scheduled weekly analysis.
- Manual workflow execution.
- Restricted workflow permissions.
- Separate analysis jobs for each language.

CodeQL analysis completed successfully on main at commit e623e95.

### 4.2 Gitleaks

Workflow: `.github/workflows/tcc-gitleaks.yml`

- Git history scanning.
- Current source snapshot scanning.
- Pull-request and push verification.
- Scheduled weekly scanning.
- Redacted secret reporting.
- Digest-pinned scanner container.
- Narrowly scoped historical exceptions.

Scanner version used during verification: 8.30.1.

The local history scan covered 205 commits before the final
CodeQL remediation commit was created.

The history scan reported no unexcepted findings.

The working source snapshot, including the remediation changes,
reported no findings when scanned without historical exceptions.

The post-merge Gitleaks workflow also completed successfully.

Historical scanning is limited to the reachable history selected
by the workflow. It does not prove that unrelated refs, forks,
external copies or archived deployments contain no secrets.

### 4.3 Dependabot

Configuration: `.github/dependabot.yml`

Configured update groups:

- Frontend runtime dependencies.
- Frontend development tooling.
- GitHub Actions dependencies.

Minor and patch updates are grouped.
Major updates remain outside those groups.

Dependabot pull requests #89 and #90 demonstrated grouped
dependency update generation.

These dependency updates are not included in this milestone.

Backend dependency automation remains deferred because the
backend maintains both uv-based and requirements-based
dependency definitions.

## 5. CodeQL findings and remediation

### 5.1 Findings summary

| Finding category | Count | Disposition |
|---|---:|---|
| Information disclosure through exceptions | 8 | Remediated |
| DOM text reinterpreted as HTML | 1 | Reviewed false positive |
| Total original findings | 9 | Triaged |

Following PR #91, CodeQL showed eight closed findings and one
remaining avatar-related finding.

The remaining finding was subsequently reviewed and dismissed
by the repository owner.

### 5.2 Backend information disclosure

Affected application areas:

- Activities.
- Announcements.
- Attendance.
- Content and media.
- Finance.
- Members.
- Common input validation.

Remediation included:

- Removing raw service exception strings from permission responses.
- Returning controlled permission-denied messages.
- Sanitizing framework permission error details.
- Removing raw Pydantic validation errors from legacy responses.
- Avoiding raw exception content in affected validation logs.
- Preserving relevant HTTP 403, 400 and 422 status codes.

The changes intentionally replace some detailed error messages
with generic public messages to reduce information disclosure.

Existing automated tests and manual bilingual permission-error
checks passed.

### 5.3 Avatar finding assessment

Alert: #9

Rule: `js/xss-through-dom`

Reported severity: High

Affected files:

- `frontend/src/components/ui/Avatar.tsx`
- `frontend/src/features/profile/components/ProfilePhotoEditor.tsx`

The reported data-flow path begins with a locally selected File
object, passes through URL.createObjectURL, React component state
and the Avatar source property, and ends at an image src attribute.

The reported path does not show user-controlled text being inserted
through innerHTML or another direct HTML parsing operation.

The browser generates the object URL rather than accepting an
arbitrary URL supplied as text by the user.

Additional defense-in-depth controls were implemented:

- Same-origin blob URL validation.
- Restricted JPEG, PNG and WebP base64 image sources.
- Restricted root-relative image paths.
- Rejection of unsupported URL schemes.
- Rejection of protocol-relative URLs.
- Rejection of external image URLs.
- Rejection of unsafe characters in image source strings.
- Fallback to initials for rejected sources.

The profile photo editor retains its existing file type and
file size checks.

Sixteen frontend security regression tests were added.

The CodeQL finding remained open after the source hardening,
indicating that the analyzer continued to report the data-flow path.

The repository owner subsequently dismissed the finding following
review of the complete reported path.

This disposition applies only to the reviewed path. It does not
establish that all possible Avatar properties, future callers,
image-processing operations or browser behaviors are safe.

File MIME declarations and URL validation alone do not prove
that uploaded image bytes are trustworthy.

Reassessment is required if image rendering, accepted formats,
source construction, component properties or upload processing change.

The dismissal does not disable the CodeQL rule globally.

## 6. Verification results

### 6.1 Automated and manual testing

| Verification | Result |
|---|---:|
| Backend tests | 925 passed |
| Backend subtests | 432 passed |
| Frontend tests | 811 passed |
| Total backend and frontend tests | 1736 passed |
| New backend security regression tests | 15 passed |
| New frontend security regression tests | 16 passed |
| Total new security regression tests | 31 passed |
| Manual security smoke checks | 12 passed |

The 31 new regression tests are included in the overall test
totals and must not be counted again.

Backend subtests are reported separately.

### 6.2 Quality checks

| Check | Result |
|---|---|
| Django system check | Passed with existing staticfiles warning |
| Django migration consistency | Passed |
| Black formatting | Passed |
| CI-scoped Flake8 checks | Passed |
| Frontend formatting | Passed |
| Frontend lint | Passed with existing Turnstile warning |
| TypeScript type checking | Passed |
| Frontend production build | Passed |
| Git whitespace validation | Passed |
| Gitleaks source snapshot | No findings |
| Gitleaks reachable history | No unexcepted findings |

The Flake8 result refers to the configured CI rule selection.
It does not imply that all repository-wide style warnings
have been resolved.

### 6.3 Post-merge GitHub Actions verification

Verified main commit: e623e95.

| Workflow | Run | Result |
|---|---|---|
| Django Backend CI | #211 | Success |
| Frontend CI | #144 | Success |
| TCC CodeQL | #7 | Success |
| TCC Gitleaks | #7 | Success |

Successful CodeQL execution means analysis completed successfully.
It does not independently mean that no security alerts exist.

## 7. Main branch protection

Ruleset name: `main`

The repository owner configured an active ruleset targeting the
default branch.

### 7.1 Configured protections

- Pull requests required before merging.
- Force pushes blocked.
- Branch deletion restricted.
- Branches required to be up to date before merging.
- Required CI status checks.
- Required CodeQL scanning results.
- Zero required reviewer approvals for the current solo workflow.

Zero reviewer approvals is a deliberate operational compromise.
Independent review should be introduced when additional maintainers
become available.

### 7.2 Required status checks

All five checks are sourced from GitHub Actions:

1. Backend Quality Checks
2. Frontend Quality Checks
3. Gitleaks secret scan
4. CodeQL (javascript-typescript)
5. CodeQL (python)

The additional standalone CodeQL status check from GitHub Advanced
Security was removed from the required status check list.

The separate CodeQL scanning-results rule remains enabled.

### 7.3 Code scanning merge gate

| Setting | Configured value |
|---|---|
| Required scanning tool | CodeQL |
| Security alert threshold | Medium or higher |
| General alert threshold | Errors |

The scanning-results rule complements successful workflow execution
by evaluating applicable code scanning findings.

### 7.4 Enforcement verification

Dependabot PR #89 was inspected after ruleset configuration.

GitHub displayed:

    Required to update
    Update your branch with the base branch before merging.

The merge button was disabled despite the existing checks
being successful.

This demonstrates enforcement of the up-to-date branch requirement.

The behavior of every individual rule under deliberately failing
conditions was not independently tested.

No intentionally vulnerable code or failing security changes were
introduced into the repository to test enforcement.

## 8. Historical credential remediation

Detailed record:

`docs/security/HISTORICAL_CREDENTIAL_REMEDIATION.md`

Five narrowly scoped historical Gitleaks exceptions exist:

- Two historical test/example false positives.
- Three historical credential findings with documented residual risk.

The three credential exceptions are not classified as false positives.

The repository owner explicitly accepted the documented residual
historical credential risks.

Remediation actions included:

- Production Django signing key rotation.
- Production JWT signing key rotation.
- Removal of unnecessary frontend database environment variables.
- Disconnection of the frontend Neon storage integration.
- Preservation of the backend Neon integration.
- Retirement of 40 older ready backend deployments.
- Local and production functional verification.

Historical credential revocation was not universally established.
Potential reuse across external systems remains a residual risk.

Failed historical deployments and external copies were not fully
assessed.

Historical exceptions must be reviewed if credential reuse or
additional exposure is discovered.

No credential values are recorded in this assessment.

## 9. Known limitations and residual risks

| Item | Status |
|---|---|
| Historical credential exposure | Documented and accepted residual risk |
| Redis distributed rate limiting | Implemented but activation deferred |
| Distributed login brute-force controls | Activation deferred |
| Turnstile enforcement | Deferred |
| WAF and DDoS protection verification | Pending |
| CSP enforcement | Report-only configuration retained |
| Multi-factor authentication | Deferred |
| Pillow CVE-2026-137940 | Temporary audit exception; reassessment required |
| Repository-wide lint debt | Deferred |
| Turnstile effect-dependency warning | Existing warning retained |
| Django staticfiles directory warning | Existing warning retained |
| Frontend bundle size warning | Existing warning retained |
| Backend Dependabot integration | Deferred |
| Independent penetration testing | Not performed |
| Independent peer review | Not established |
| Complete production security assessment | Pending |

The Pillow advisory entry records the previously accepted audit
exception. It is not a fresh verification of advisory status or
fixed-version availability.

Redis and Turnstile remain deliberately deferred.
This milestone does not activate them.

## 10. Operational maintenance

Recommended maintenance cadence:

| Frequency | Activity |
|---|---|
| Every pull request | Review required CI and security results |
| Weekly | Review CodeQL and Gitleaks results |
| Weekly | Review grouped Dependabot updates |
| Monthly | Review security exceptions and deferred controls |
| Before each release | Review security findings and regression results |
| After a security incident | Reassess credentials and affected controls |

Security findings should be investigated before dismissal.

Exceptions should remain narrow, documented and reviewable.

Do not disable security workflows merely to permit a merge.

## 11. Next phase

DevSecOps Phase 2 is planned to address operational reliability
and production observability.

Proposed scope:

- UptimeRobot availability monitoring.
- Privacy-conscious Sentry error monitoring.
- Database backup and restoration verification.
- Playwright end-to-end testing.
- Production smoke-test automation.

Phase 3 may introduce Release Please, automated changelogs
and additional release quality controls.

These items are not implemented by this milestone.

## 12. Final assessment

DevSecOps Phase 1 implementation and baseline verification
are complete.

Repository security scanning, grouped dependency maintenance,
security regression testing and branch protection are established.

The milestone is ready for documentation review and release
tagging, subject to repository owner approval.

This assessment records the observed implementation and verification
results. It is not a security certification, independent audit,
or guarantee against future vulnerabilities.
