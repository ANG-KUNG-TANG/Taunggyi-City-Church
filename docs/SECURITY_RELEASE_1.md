# Release 1 security hardening (FR-50–65)

This branch is a staged implementation, not production activation. Keep the
existing database-backed JWT authentication, session revocation, role and
zone checks, finance permissions and cookie-transport CSRF protections.
Do not merge or deploy until the release gates below pass.

## Configuration
- Supply TCC_SECURITY_REDIS_URL as an authenticated rediss:// URL in preview
  and production before rollout. Use a dedicated store with TLS certificate
  validation, no eviction of active security keys, capacity alerts and
  environment isolation. Production refuses to start without it. General
  CACHE_BACKEND remains independent; Vercel's locmem cache is unchanged.
- Atomic Redis fixed-window counters return 429 with Retry-After. Counter
  failures return 503, including for public API reads (conservative choice).
  Account limit reserves all login attempts (including successful attempts)
  before password verification, rather than only failures, to avoid
  concurrency races. Keys use HMAC, not raw email/IP. Test shared church
  Wi-Fi and tune quotas before launch. The 600/minute pre-auth IP cap and
  120/minute refresh IP cap are additional proposed limits.
- Vercel Functions use the platform x-vercel-forwarded-for header. Validate
  both direct and frontend-rewrite paths in staging, including spoofed
  headers and HTTPS scheme. If rewrites collapse clients into a proxy IP,
  implement per-client edge limits at the frontend before enabling rollout.
  Other runtimes use REMOTE_ADDR; trusted proxies must be explicitly
  configured and tested, never blindly trust client forwarding headers.
- Keep exact CORS and CSRF origins; same-origin frontend rewrite preferred.
  Credentialed CORS remains because refresh cookies are supported.
- Turnstile backend supports a login token in JSON (turnstile_token).
  TCC_TURNSTILE_REQUIRED defaults false: the optional browser widget uses
  VITE_TURNSTILE_SITE_KEY, action login and an accessible retry. Configure
  the matching provider secret and allowed hostnames on the backend.
  When enabled all logins require a valid challenge (not yet risk-triggered).
  No secrets belong in frontend code or Git. Provider outage denies login.
- Existing JWT authentication and RBAC remain the authority. No change to
  staff privileges. MFA enrollment/recovery requires separate policy and
  implementation.

## Release gates (not completed by this branch)
1. Configure WAF, managed DDoS/bot protection and route limits at BOTH Vercel
   projects (frontend rewrite and directly reachable backend). Do not
   assume frontend WAF protects the backend URL. Verify safe origin
   restrictions compatible with rewrites; do not deploy until bypass tests
   pass. Avoid browser challenges on normal API calls.
2. Frontend CSP report-only is configured in vercel.json. Review browser
   console violations, add approved sources if needed, then enforce;
   include necessary media/fonts and Turnstile sources only. Configure
   host request size, timeout and connection limits; validate uploads.
3. Verify optional browser challenge UI and bilingual 429/503 messages.
   Confirm session and finance regression tests; obtain Burmese review.
4. Run backend pytest, Django check --deploy with real staging config,
   parallel Redis integration/expiry/outage tests and real-browser CORS,
   CSRF and proxy spoofing tests. The added tests use mocks; they do not
   prove distributed enforcement. Check every view that overrides
   throttle_classes or bypasses DRF. Protect any future password-reset route.
5. Configure alerting and restricted log retention. Security middleware
   logs status and correlation metadata without request bodies. Review
   existing production proxy/application logs for sensitive data.
6. Review MFA for Pastor and Administrator. No live provider changes,
   test execution, or deployment are asserted.
