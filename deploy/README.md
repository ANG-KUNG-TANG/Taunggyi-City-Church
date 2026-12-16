# TCC single-origin deployment rehearsal

This deployment serves React and Django under one origin, with PostgreSQL 17, local-memory caching, and persistent media. The first run is localhost-only and uses a separate empty database. Never use real church data in an unverified rehearsal.

1. Install Docker Engine/Desktop with Compose v2 and start it.
2. From the repository root run `python3 deploy/init_env.py`.
3. Define `tcc() { docker compose --env-file deploy/.env.prod -f deploy/compose.yml -p tcc-rehearsal "$@"; }` in your shell.
4. Run `tcc config --quiet`, `tcc build`, `tcc up -d db`.
5. Run `tcc run --rm backend python manage.py check`, `tcc run --rm backend python manage.py migrate`, `tcc run --rm backend python manage.py collectstatic --noinput` (staticfiles are collected into a persistent volume).
6. Run `tcc up -d backend web`, `tcc ps`.
7. Open http://localhost:8080. Use `tcc exec backend python manage.py bootstrap_tcc_staff --email admin@example.test` only on an empty rehearsal database. Password entry is interactive and hidden.
8. Confirm the homepage, login, session restore, logout, role isolation, uploaded media access, language, and preferences. Use `tcc logs --tail=80 backend web` to diagnose failures.
9. Stop without deleting data using `tcc down`.

## Production gate

Use a separate server and new private environment (`python3 deploy/init_env.py --domain YOUR_REAL_HOSTNAME`) only after rehearsal and review. The public deployment requires DNS, inbound ports 80/443, HTTPS, backup/restore testing, OS/container security updates, login abuse protections, restricted server access, and approved content. Do not copy the rehearsal database or its secrets. Never expose raw media files directly. The production deployment must use durable off-server encrypted backups of the database and media. Schedule `python manage.py prune_security_events --delete` daily in the backend container; keep existing general audit history intact. Test migration rollback/recovery and review the production settings before exposing real data.

The Docker image tags are initial compatibility choices, not immutable digests; pin tested digests for release. The installer does not launch containers or publish a website.

Redis integration is deferred to a future release.

## PD.3 acceptance and release restrictions

- Redis is optional and deferred.
- The initial deployment uses a single backend process,
  local-memory caching and PostgreSQL-backed sessions.
- The current Compose health check is for HTTP rehearsal only.
- Production TLS and trusted proxy configuration require validation.
- HSTS subdomain enforcement and preload remain disabled.
- Caddy request metadata logging requires privacy review.
- The staff bootstrap command is pending PD.4 security review.
- Database migration execution and recovery testing are pending PD.5.
- Do not expose this rehearsal stack publicly or import real church data.
