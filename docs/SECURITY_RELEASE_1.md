# Release 1 security hardening

Local integration package for TCC, based on the inspected main commit `286e6e7f245af2db9e23380d66630f054ff0634d`. Preserve the existing database-backed JWT authentication, refresh rotation, session revocation, role and zone checks, finance permissions and cookie-transport CSRF protections. No migration or new dependency is intended (Redis is already listed in the baseline backend requirements).

## Configuration

- Supply `TCC_SECURITY_REDIS_URL` as an authenticated `rediss://` URL in preview and production before rollout. Use an isolated, dedicated store with TLS verification, no eviction of live keys and capacity alerts. Production refuses to start without it. General `CACHE_BACKEND` is independent of this store.
- Atomic Redis fixed windows return 429 with Retry-After; counter outages return 503 (including public reads, a conservative availability trade-off). Account quota counts every validated login attempt after a successful challenge, including successful attempts, to avoid races. Keys use HMAC, not plaintext emails or IPs. Tune limits for shared church Wi-Fi; fixed windows can permit bursts across expiry boundaries.
- Pre-auth 600/min/IP; anonymous API 60/min/IP; login 20/5min/IP and 5/5min/account; refresh 120/min/IP; authenticated API 300/min/user; member reads 60/min/user; attendance writes 60/min/user; finance writes 30/min/user; finance authorization 10/min/user; reports 10/min/user; uploads 10/min/user; password change 5/min/user. All applicable quotas stack.
- Vercel client IP header mode is **opt-in** (`TCC_VERCEL_CLIENT_IP=True`). Validate overwrite semantics, HTTPS scheme, and client IP preservation on direct and rewritten requests in a staging deployment first. Default uses REMOTE_ADDR; never trust arbitrary X-Forwarded-For. If addresses collapse to the proxy IP, implement edge client-IP limits and resolve the backend trust boundary before rollout.
- Keep exact CORS/CSRF origins; same-origin frontend rewrite preferred. Credentialed CORS remains for refresh cookies. Do not use wildcard production origins. Existing secure cookies, TLS redirect and HSTS settings remain intact.
- Turnstile backend accepts a login JSON token `turnstile_token`. Enable only when frontend `VITE_TURNSTILE_SITE_KEY`, backend secret and allowed hostnames are configured and staging has passed. When enabled, every login requires a valid provider challenge; this is not risk-triggered bot detection. Provider outage denies login. Keep secrets out of source and frontend bundles.
- Declared request lengths are checked at the app layer (2 MiB normal, 12 MiB multipart by default). Actual bytes, chunked uploads, timeouts and provider-specific request limits still need hosting-layer enforcement. Test normal attendance batches and media uploads before selecting production thresholds.
- JSON API responses get a restrictive CSP and no-store. Frontend CSP is report-only; test browser violations, media/fonts and Turnstile before enforcement. Bilingual login/public error helpers map 429 and 503; other screens need UI verification and Burmese language review.
- MFA enrollment/recovery is a separate task; never grant extra permissions to enable it.

## Release gates — not completed by this package

1. Configure WAF, managed DDoS/bot protection and edge limits at **both** Vercel projects. Verify origin restrictions compatible with the frontend rewrite. Do not assume frontend WAF protects the directly reachable backend. Avoid browser challenges on normal API calls.
2. Check real browser CSP, CORS, CSRF, cookie security, HTTPS, proxy spoofing, public/private cache headers, body limits and timeouts. Enforce frontend CSP only after compatibility is verified.
3. Verify Turnstile valid/invalid/replayed/expired token flows and failure recovery. Check English and Burmese login messages. Configure security alerts and log retention; never record credentials, tokens or personal payloads.
4. Run backend and frontend CI locally. Confirm all RBAC/zone/finance regression tests, Redis multi-worker concurrency, expiry and outage behavior. Existing mock tests are not proof of real Redis enforcement. Inspect any views overriding throttle classes or bypassing DRF; protect future password-reset routes.
5. Implement and verify MFA for Pastor and Administrator, including recovery and revocation, if required for release.
6. Review the changes and commit/push manually. Do not merge/deploy until environment, edge configuration and tests pass.
