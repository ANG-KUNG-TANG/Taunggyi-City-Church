from types import SimpleNamespace
from unittest.mock import patch

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, override_settings
from rest_framework.exceptions import Throttled

from common.security.middleware import ApiSecurityMiddleware
from common.security.rate_limits import CounterUnavailable, client_ip, consume
from common.security.throttling import SecurityThrottle, enforce


@override_settings(ALLOWED_HOSTS=["testserver"])
class SecurityLimitsTests(SimpleTestCase):
    @override_settings(TCC_VERCEL_CLIENT_IP=False)
    def test_untrusted_forwarding_header_ignored(self):
        request = RequestFactory().get(
            "/", REMOTE_ADDR="192.0.2.1", HTTP_X_FORWARDED_FOR="203.0.113.1"
        )
        self.assertEqual(client_ip(request), "192.0.2.1")

    @override_settings(TCC_VERCEL_CLIENT_IP=False)
    def test_ipv6_prefix(self):
        request = RequestFactory().get("/", REMOTE_ADDR="2001:db8::1234")
        self.assertEqual(client_ip(request), "2001:db8::/64")

    @override_settings(
        TCC_SECURITY_LIMITS_ENABLED=True,
        TCC_SECURITY_REDIS_URL="rediss://test.invalid",
    )
    @patch("common.security.rate_limits.client")
    def test_counter_returns_atomic_script_wait(self, client):
        client.return_value.eval.return_value = 37
        self.assertEqual(consume("test", "actor", 5, 300), 37)
        self.assertEqual(client.return_value.eval.call_args.args[-2:], (5, 300))

    @patch("common.security.throttling.consume", return_value=42)
    def test_throttle_wait(self, _):
        with self.assertRaises(Throttled) as exc:
            enforce("test", "actor", 5, 60)
        self.assertEqual(exc.exception.wait, 42)

    @patch("common.security.throttling.enforce")
    def test_finance_authorise_specific_quota(self, enforce_mock):
        request = RequestFactory().post("/api/v1/finance/donations/a/authorise/")
        request.user = SimpleNamespace(is_authenticated=True, pk=12)
        self.assertTrue(SecurityThrottle().allow_request(request, None))
        self.assertEqual(
            enforce_mock.call_args.args, ("finance-authorise", "12", 10, 60)
        )

    @patch("common.security.middleware.consume", return_value=15)
    def test_early_rejection_has_retry_after(self, _):
        response = ApiSecurityMiddleware(lambda r: HttpResponse())(
            RequestFactory().post("/api/v1/auth/login/")
        )
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response["Retry-After"], "15")
        self.assertIn("no-store", response["Cache-Control"])

    @patch("common.security.middleware.consume", side_effect=CounterUnavailable)
    def test_counter_outage_fails_closed(self, _):
        response = ApiSecurityMiddleware(lambda r: HttpResponse())(
            RequestFactory().get("/api/v1/public/activities/")
        )
        self.assertEqual(response.status_code, 503)

    @override_settings(TCC_MAX_JSON_BYTES=16)
    @patch("common.security.middleware.consume", return_value=0)
    def test_large_declared_payload_denied(self, _):
        request = RequestFactory().post(
            "/api/v1/auth/login/", data="x" * 32, content_type="application/json"
        )
        response = ApiSecurityMiddleware(lambda r: HttpResponse())(request)
        self.assertEqual(response.status_code, 413)

    @override_settings(
        CORS_ALLOW_ALL_ORIGINS=False,
        CORS_ALLOWED_ORIGINS=["https://church.test"],
        CORS_ALLOWED_ORIGIN_REGEXES=[],
        CORS_ALLOW_CREDENTIALS=True,
        CORS_URLS_REGEX=r"^/api/.*$",
    )
    def test_cors_exact_origin_allowlist(self):
        from corsheaders.middleware import CorsMiddleware

        middleware = CorsMiddleware(lambda request: HttpResponse("OK"))
        for origin in ("https://church.test", "https://church.test.evil.test"):
            response = middleware(
                RequestFactory().get("/api/v1/public/activities/", HTTP_ORIGIN=origin)
            )
            if origin == "https://church.test":
                self.assertEqual(response["Access-Control-Allow-Origin"], origin)
            else:
                self.assertNotIn("Access-Control-Allow-Origin", response)

    def test_exception_handler_preserves_retry_header(self):
        from common.handlers.exception_handler import exception_handler

        request = RequestFactory().get("/api/v1/public/activities/")
        response = exception_handler(Throttled(wait=30), {"request": request})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response["Retry-After"], "30")

    @patch("common.security.middleware.consume", return_value=0)
    def test_existing_no_store_policy_preserved(self, _):
        for policy in ("no-store", "private, no-store", "No-Store"):
            for status_code in (200, 403):
                with self.subTest(policy=policy, status=status_code):
                    original = HttpResponse(status=status_code)
                    original["Cache-Control"] = policy
                    response = ApiSecurityMiddleware(lambda r: original)(
                        RequestFactory().get("/api/v1/test/")
                    )
                    self.assertEqual(response["Cache-Control"], policy)

    @patch("common.security.middleware.consume", return_value=0)
    def test_missing_no_store_policy_is_hardened(self, _):
        for policy in (None, "public, max-age=3600"):
            with self.subTest(policy=policy):
                original = HttpResponse()
                if policy is not None:
                    original["Cache-Control"] = policy
                response = ApiSecurityMiddleware(lambda r: original)(
                    RequestFactory().get("/api/v1/test/")
                )
                directives = {
                    part.strip().lower()
                    for part in response["Cache-Control"].split(",")
                }
                self.assertIn("no-store", directives)
                self.assertIn("max-age=0", directives)
                self.assertNotIn("public", directives)
