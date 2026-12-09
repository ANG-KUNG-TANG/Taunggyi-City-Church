from unittest.mock import patch

from django.conf import settings
from django.test import SimpleTestCase, override_settings
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import IsAuthenticated
from rest_framework.test import APIClient
from rest_framework.views import APIView


AUTH_PREFIX = "/api/v1/auth/"
SERVICE = "apps.accounts.views.authentication_view.AuthenticationService"
TOKENS = {
    "access_token": "test-access-token",
    "refresh_token": "test-refresh-token",
    "token_type": "bearer",
    "expires_in": 900,
    "expires_at": "2026-12-09T00:15:00Z",
    "session_id": "test-session",
    "user": {"id": "test-user", "email": "staff@example.com", "roles": []},
}
CREDENTIALS = {"email": "staff@example.com", "password": "test-password"}


class AuthenticationResponseSecurityTests(SimpleTestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)

    def assert_not_cacheable(self, response):
        directives = {
            item.strip().lower() for item in response["Cache-Control"].split(",")
        }
        self.assertIn("no-store", directives)
        self.assertIn("private", directives)
        self.assertIn("max-age=0", directives)

    def cookie_headers(self):
        response = self.client.get(AUTH_PREFIX + "csrf/")
        self.assertEqual(response.status_code, 200)
        return {
            "HTTP_X_AUTH_TRANSPORT": "cookie",
            "HTTP_X_CSRFTOKEN": self.client.cookies[settings.CSRF_COOKIE_NAME].value,
        }

    def test_csrf_initialization_is_not_cacheable(self):
        response = self.client.get(AUTH_PREFIX + "csrf/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(settings.CSRF_COOKIE_NAME, response.cookies)
        self.assert_not_cacheable(response)

    @patch(SERVICE + ".login", return_value=TOKENS)
    def test_cookie_login_is_not_cacheable(self, login):
        response = self.client.post(
            AUTH_PREFIX + "login/", CREDENTIALS, format="json", **self.cookie_headers()
        )
        self.assertEqual(response.status_code, 200)
        self.assert_not_cacheable(response)
        self.assertNotIn("refresh_token", response.data)
        self.assertEqual(response.data["access_token"], TOKENS["access_token"])
        cookie = response.cookies[settings.AUTH_REFRESH_COOKIE_NAME]
        self.assertEqual(cookie.value, TOKENS["refresh_token"])
        self.assertTrue(cookie["httponly"])
        login.assert_called_once()

    @patch(SERVICE + ".refresh", return_value=TOKENS)
    def test_cookie_refresh_is_not_cacheable(self, refresh):
        headers = self.cookie_headers()
        self.client.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = "previous-refresh"
        response = self.client.post(
            AUTH_PREFIX + "refresh/", {}, format="json", **headers
        )
        self.assertEqual(response.status_code, 200)
        self.assert_not_cacheable(response)
        self.assertNotIn("refresh_token", response.data)
        refresh.assert_called_once_with(refresh_token="previous-refresh")
        self.assertEqual(
            response.cookies[settings.AUTH_REFRESH_COOKIE_NAME].value,
            TOKENS["refresh_token"],
        )

    @patch(
        SERVICE + ".login", side_effect=AuthenticationFailed("Authentication failed.")
    )
    def test_rejected_login_is_not_cacheable(self, login):
        response = self.client.post(AUTH_PREFIX + "login/", CREDENTIALS, format="json")
        self.assertEqual(response.status_code, 401)
        self.assert_not_cacheable(response)
        login.assert_called_once()

    @patch(SERVICE + ".refresh")
    @patch(SERVICE + ".login")
    def test_cookie_authentication_requires_csrf_before_service_calls(
        self, login, refresh
    ):
        self.client.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = "previous-refresh"
        for endpoint, payload in [("login/", CREDENTIALS), ("refresh/", {})]:
            with self.subTest(endpoint=endpoint):
                response = self.client.post(
                    AUTH_PREFIX + endpoint,
                    payload,
                    format="json",
                    HTTP_X_AUTH_TRANSPORT="cookie",
                )
                self.assertEqual(response.status_code, 403)
                self.assert_not_cacheable(response)
        login.assert_not_called()
        refresh.assert_not_called()

    @patch(SERVICE + ".logout")
    def test_unauthenticated_logout_is_denied_and_not_cacheable(self, logout):
        response = self.client.post(AUTH_PREFIX + "logout/", {}, format="json")
        self.assertEqual(response.status_code, 401)
        self.assert_not_cacheable(response)
        logout.assert_not_called()

    @override_settings(
        CORS_ALLOWED_ORIGINS=["https://church.example"],
        CORS_ALLOW_ALL_ORIGINS=False,
    )
    def test_cookie_transport_preflight_for_configured_origin(self):
        response = self.client.options(
            AUTH_PREFIX + "login/",
            HTTP_ORIGIN="https://church.example",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="x-auth-transport,x-csrftoken",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response["Access-Control-Allow-Origin"], "https://church.example"
        )
        headers = response["Access-Control-Allow-Headers"].lower()
        self.assertIn("x-auth-transport", headers)
        self.assertIn("x-csrftoken", headers)

    def test_default_api_permission_requires_authentication(self):
        self.assertIn(IsAuthenticated, APIView.permission_classes)
