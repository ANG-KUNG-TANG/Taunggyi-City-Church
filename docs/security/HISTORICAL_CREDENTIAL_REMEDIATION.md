# Historical Credential Remediation

Date: 2026-12-23
Project: Taunggyi City Church
Phase: DevSecOps Phase 1

## Historical exposure

Gitleaks identified three remaining historical findings
in commit 83bd1ca5eade2c0468db6a1d14b6947e9011173b:

- HS256 JWT signing secret.
- Private key in .env.env.backup.
- RSA private key in .env.env.rs256_backup.

These credentials must be treated as publicly exposed.

## Completed remediation

- Production Django signing key rotated.
- Production JWT signing key rotated.
- Production application smoke tests passed.
- Forty historical successful backend deployments removed.
- Unnecessary frontend database integration disconnected.
- Current-source Gitleaks scan passed.
- Two verified historical false positives documented.
- Google App Password inventory reviewed.
- Newly created unused Google App Password revoked.

## Current authentication configuration

- HS256 is the only supported JWT algorithm.
- Unsupported JWT algorithms are explicitly rejected.
- RSA private and public key settings are None.
- Legacy RSA key rotation module has no identified callers.
- Historical database and Redis hosts were local/container hosts.

## Residual risks and limitations

- Credential reuse outside the current TCC application
  has not been conclusively verified.
- Historical local database credential reuse is unverified.
- Historical Sentry configuration remains unverified.
- Other Google accounts have not been inspected.
- Failed historical deployments were not removed.
- Historical credentials remain present in Git history.
- No Git history rewriting has been performed.

## Disposition

Current production signing credentials have been replaced.
Historical RSA credentials are not configured in the
current authentication system.

On 2026-12-23, the project owner explicitly accepted
the documented residual historical credential risks
and authorized three narrowly scoped Gitleaks
fingerprint exceptions.

Disposition: accepted residual risk.
This is not a false-positive classification or proof
that the historical credentials are universally revoked.
Exceptions must be reviewed if new evidence of credential
reuse or active trust is discovered.

No broad environment-file exclusions are permitted.
No exposed credential values may appear in this document.
