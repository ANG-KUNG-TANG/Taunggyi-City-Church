# TCC DevSecOps Phase 1

This phase adds two independent GitHub Actions workflows and groups routine
Dependabot updates. It does not change Django, React, production settings,
Redis, deployment credentials, or existing application CI.

## Before merging

- In GitHub Security and quality, check CodeQL setup. If default setup is
  enabled, switch it off before using the new advanced workflow. Do not run
  both configurations. Preserve any existing custom scanning configuration.
- Open a PR into main. Wait for both CodeQL language jobs and the Gitleaks
  job, as well as existing frontend/backend CI. Inspect CodeQL alerts in
  Security and quality; a successful analysis does not mean zero alerts.
- Gitleaks checks history reachable from the checked-out commit and the
  current tracked snapshot. It does not scan other unrelated branches or tags.
  Its scanner runs with no network, redaction enabled, and no result artifacts
  or PR comments. The image is pinned to an official published digest.
- Historical findings can fail the first scan. Investigate privately; rotate
  or revoke exposed credentials immediately even if later commits deleted them.
  Do not paste secret values into a public issue or CI log. Do not auto-ignore
  findings. If a finding is verified to be a dummy or false positive, use a
  narrowly scoped fingerprint in .gitleaksignore with documented reasoning.
  Never add a blanket exception for .env files or all CI credentials.
- If a scan fails due to tool configuration, fix that before requiring its
  status. Do not disable a security check just to get a green PR.

## Branch protection (manual, after successful PR checks)

Repository Settings > Rules > Rulesets (or Branches > classic protection).
Inspect existing rules first; do not replace or weaken them blindly.
Target main only; require a pull request, block force pushes and deletion,
and require the observed backend CI, frontend CI, CodeQL (python),
CodeQL (javascript-typescript), and Gitleaks secret scan job checks.
Select the exact check names GitHub reports, not guessed strings. Do not
require a scheduled-only check or a deployment check that never runs on PRs.
For a solo maintainer, zero required approving reviews is practical because
GitHub does not allow self-approval; keep manual merges. If a trusted reviewer
is available, require one approval. Review bypass settings; preserve an
intentional documented emergency process. Enable strict up-to-date checks
if practical. Do not enable linear-history requirements unless deliberately
changing the current merge strategy. Do not enable auto-merge.

In Settings > Security / Advanced Security (labels may vary), verify
Dependabot alerts, security updates, secret scanning and push protection
where available. Resolve confirmed alerts instead of dismissing them blindly.
Under Code scanning, consider a rule requiring CodeQL results and blocking
high/critical findings once the existing alerts have been triaged. Ordinary
successful workflow checks alone do not block discovered vulnerabilities.

## Dependabot

Existing npm and GitHub Actions schedules and PR limits are preserved.
Routine minor/patch version updates are grouped by runtime/tooling for npm
and by ecosystem for GitHub Actions. Major updates and security updates
are not intentionally grouped. Existing open PRs may need review or rebase.
Do not auto-merge grouped updates. Backend Python updates are intentionally
not added here: this repository maintains both uv.lock and separate Docker
requirements, which need a coordinated update policy to avoid version drift.
Existing pip-audit remains unchanged, including the temporary Pillow exception.

## Local optional secret scan

On macOS with Homebrew, install Gitleaks separately if desired:

    brew install gitleaks
    gitleaks git --redact=100 --log-opts=HEAD .
    gitleaks git --staged --redact=100 .

Run from the repo root. The staged scan covers only staged changes. No local
hook is installed by this package; existing pre-commit hooks stay unchanged.

## Scope and limitations

No paid services, runtime SDKs, credentials, Redis, new database branches or
production changes are required by these files. GitHub repository settings
are manual. New PRs may still trigger existing Vercel/Neon preview behavior.
CodeQL uses official major-version action references consistent with GitHub's
recommendation; checkout matches the repository's existing v7 convention.
Review action updates through Dependabot. The scanner image is digest-pinned;
review newer versions periodically. A vulnerability/secret scan cannot prove
that an application is secure. Runtime monitoring (Sentry, UptimeRobot) and
Release Please are intentionally outside this phase.
