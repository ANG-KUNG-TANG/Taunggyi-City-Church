# Deployment and operations runbook

**Status:** Draft / stable beta, 17 December 2026

## 1. Environment and topology

| Layer | Production |
| --- | --- |
| Git source | `main` |
| Frontend project | `taunggyi-city-church` |
| Frontend URL | `https://taunggyi-city-church.vercel.app` |
| Backend project | `taunggyi-city-church-backend` |
| Backend URL | `https://taunggyi-city-church-backend.vercel.app` |
| Database | Neon PostgreSQL, exact deployed branch mapping requires verification |

Browser → React Production → Vercel same-origin rewrite of `/api/*` → Django Production → Neon. Non-API SPA requests fall back to `/index.html`. Both Vercel aliases Ready on `400e2ce` at handover. No custom domain required. Root backend 404 can be normal; use API endpoints. Preview URLs may require Vercel Authentication; keep protection on for experimental deployments.

## 2. Environment variables (backend project)

| Key | Production setting |
| --- | --- |
| `DJANGO_SETTINGS_MODULE` | `config.settings.vercel` |
| `DEBUG` | `False` |
| `TCC_LOCAL_REHEARSAL` | `False` |
| `CACHE_BACKEND` | `locmem` (current beta; review distributed throttling) |
| `DJANGO_ALLOWED_HOSTS` | `taunggyi-city-church-backend.vercel.app,taunggyi-city-church-backend-kuku1463kbu-2923.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | `https://taunggyi-city-church.vercel.app` |
| `SECRET_KEY`, `JWT_SECRET_KEY` | Independent sensitive hexadecimal values, minimum 64 hex characters under validation; use 128 random hex characters, never share |
| `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Neon-managed, confirm actual target branch |

Settings map the Neon variables to `DB_*`, default port 5432 and append Vercel-assigned hosts. TLS `verify-full` is required. No separate CORS allowlist is needed for the same-origin rewrite; review if architecture changes. Do not put secrets in `VITE_*` values or in `vercel.json`. Signing keys were observed assigned to both Preview and Production; separate them and rotate exposed keys with a coordinated session invalidation plan. No secret values were read for this handover.

## 3. Release procedure

1. Verify target Git commit, intended environment, correct database branch and required checks. Review any schema changes and access-control changes.
2. Ensure a verified backup/restore point before schema changes. Apply reviewed migrations from a trusted operations context, against the confirmed target, as a controlled step. No evidence of an automatic migration step is assumed. Never run migrations from each request/function invocation.
3. Deploy backend and verify its stable alias and runtime before deploying incompatible frontend changes. Merging `main` normally triggers both projects; coordinate changes for backwards compatibility.
4. Verify frontend Production alias points to the expected build. Environment edits require new deployments to take effect.
5. Smoke test, inspect restricted logs, record commit/deployment IDs and results. Roll back if checks fail.

## 4. Smoke tests (read-only)

```sh
curl -sS -o /dev/null -w '%{http_code}\n' https://taunggyi-city-church.vercel.app/login
curl -sS -o /dev/null -w '%{http_code}\n' https://taunggyi-city-church-backend.vercel.app/api/v1/auth/csrf/
curl -sS -o /dev/null -w '%{http_code}\n' https://taunggyi-city-church.vercel.app/api/v1/auth/csrf/
curl -sS -o /dev/null -w '%{http_code}\n' https://taunggyi-city-church.vercel.app/api/v1/public/announcements/
```

Expect 200 for each. The CSRF response should be JSON `{"detail":"CSRF cookie initialized."}`; announcement response should be a paginated JSON object (count is data-dependent). Use `GET /api/v1/public/church-info` (no trailing slash in the tested route) only with awareness that a 404 can mean no published record. Check logged-out protected APIs deny access, then use authorized synthetic staff accounts in a controlled browser test; never include tokens, cookies or passwords in screenshots.

## 5. Troubleshooting

| Symptom | Check / action |
| --- | --- |
| Vercel login or 401 before Django | Confirm Production vs Preview alias and deployment protection; do not disable protection broadly |
| `404 DEPLOYMENT_NOT_FOUND` | Verify alias assignment and Ready deployment; not a Django root-path 404 |
| Django `400 DisallowedHost` | Verify explicit backend hostname in `DJANGO_ALLOWED_HOSTS`, then redeploy correct environment |
| Login 403 with `django.security.csrf` logs | Check deployed trusted frontend origin, cookies and header; verify actual upstream alias. Do not disable CSRF |
| Missing env / invalid signing key build failure | Verify target variable assignment, independent valid hex keys and settings module; never print keys |
| Frontend returns HTML for API | Confirm routing order and exact `/api/$1` destination; test direct backend and frontend separately |
| Backend ready but DB query fails | Check Neon integration branch, credentials, TLS and migration status; don't expose connection strings |
| Prettier failure | Format `frontend/vercel.json`, rerun frontend checks, update the existing PR |

Vercel runtime logs are restricted and redacted; do not upload unredacted requests. Incident record should contain environment, time, commit, deployment ID, affected path, status, resolution and validation result.

## 6. Rollback, restore and monitoring

Record last known compatible frontend/backend Production deployment IDs before release. On a failed release, use Vercel rollback/reassign controls for the affected project, check both aliases and repeat smoke tests. A code rollback does not undo DB migrations or writes; review schema compatibility and seek explicit approval for any database recovery. Confirm automatic deployment assignment behaviour after rollback before resuming releases. Define backup frequency/retention, recovery objectives and a tested Neon restore to a separate branch before formal launch; do not restore over a live database without authorization. Monitor runtime errors, auth failures, latency and DB connections without logging sensitive data.

## 7. Known beta limits

Static frontend rewrite currently sends Preview to Production: isolate before experimental writes. Confirm Neon actual branch mappings and per-environment secrets; a shared variable assignment does not prove physical isolation. Local-memory cache is per process, so distributed throttling is not guaranteed. Vercel settings default email to dummy backend; real password-recovery/email workflows and media persistence require review and testing. No claim of complete operations readiness is made.
