# Phase 2A: operational health checks

GET or HEAD `/api/v1/health/` checks application liveness without SQL.
GET or HEAD `/api/v1/health/ready/` checks PostgreSQL connectivity with SELECT 1.
Both return 200 and status ok when healthy; readiness returns 503 and status
unavailable on database errors. HEAD has no body. Responses are not cacheable.
Existing security middleware, HTTPS, host checks and CSRF remain in place and
may reject requests before a view executes. No security exemptions are added.

The readiness probe opens and closes a private Django database wrapper,
retains TLS options, sets connect_timeout to 5 seconds and uses a transaction-local
2-second statement timeout. These are not an absolute HTTP deadline; DNS,
network stalls, connection setup and pooler behavior can add latency. No schema
or data integrity guarantee is implied by SELECT 1. Monitor liveness frequently;
probe readiness less frequently to avoid unnecessary Neon compute wakeups.

No new dependencies, environment variables, migrations or external monitors.
Use only local PostgreSQL for development and test execution. Verify both direct
and proxied endpoints after an explicitly authorized deployment. Never simulate
an outage by stopping or modifying production PostgreSQL.
