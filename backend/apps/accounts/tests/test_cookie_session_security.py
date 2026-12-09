from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIClient

from common.jwt.jwt_backend import JWTBackend, TokenType


PREFIX = "/api/v1/auth/"
VIEW = "apps.accounts.views.authentication_view"
PAYLOAD = {"sub": "user-1", "session_id": "session-1"}


class CookieSessionSecurityTests(SimpleTestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.client.get(PREFIX + "csrf/")
        self.headers = {
            "HTTP_X_CSRFTOKEN": self.client.cookies[settings.CSRF_COOKIE_NAME].value,
            "HTTP_X_AUTH_TRANSPORT": "cookie",
        }
        self.client.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = "refresh-cookie"

    @patch(VIEW + ".AuthenticationService.logout")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_cookie_logout_ignores_expired_bearer_and_revokes_cookie_session(
        self, backend, logout
    ):
        backend.return_value.verify_token_sync.return_value = (True, PAYLOAD)
        response = self.client.post(
            PREFIX + "logout/cookie/",
            {"session_id": "session-1"},
            format="json",
            HTTP_AUTHORIZATION="Bearer expired-token",
            **self.headers,
        )
        self.assertEqual(response.status_code, 200)
        backend.return_value.verify_token_sync.assert_called_once_with(
            "refresh-cookie", TokenType.REFRESH
        )
        logout.assert_called_once_with(user_id="user-1", session_id="session-1")
        self.assertEqual(
            response.cookies[settings.AUTH_REFRESH_COOKIE_NAME]["max-age"], 0
        )
        self.assertIn("no-store", response["Cache-Control"])

    @patch(VIEW + ".AuthenticationService.logout")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_stale_tab_cannot_log_out_new_cookie_session(self, backend, logout):
        backend.return_value.verify_token_sync.return_value = (True, PAYLOAD)
        response = self.client.post(
            PREFIX + "logout/cookie/",
            {"session_id": "other-session"},
            format="json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 409)
        logout.assert_not_called()
        self.assertNotIn(settings.AUTH_REFRESH_COOKIE_NAME, response.cookies)

    @patch(VIEW + ".AuthenticationService.logout")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_cookie_logout_requires_csrf(self, backend, logout):
        response = self.client.post(PREFIX + "logout/cookie/", {}, format="json")
        self.assertEqual(response.status_code, 403)
        backend.assert_not_called()
        logout.assert_not_called()

    @patch(VIEW + ".AuthenticationService.logout")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_invalid_cookie_is_cleared_without_revoking_any_session(
        self, backend, logout
    ):
        backend.return_value.verify_token_sync.return_value = (False, None)
        response = self.client.post(
            PREFIX + "logout/cookie/", {}, format="json", **self.headers
        )
        self.assertEqual(response.status_code, 200)
        logout.assert_not_called()
        self.assertEqual(
            response.cookies[settings.AUTH_REFRESH_COOKIE_NAME]["max-age"], 0
        )

    @patch(VIEW + ".AuthenticationService.refresh")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_refresh_rejects_mismatched_cookie_before_rotation(self, backend, refresh):
        backend.return_value.verify_token_sync.return_value = (True, PAYLOAD)
        response = self.client.post(
            PREFIX + "refresh/",
            {"session_id": "old-session"},
            format="json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 401)
        refresh.assert_not_called()
        self.assertNotIn(settings.AUTH_REFRESH_COOKIE_NAME, response.cookies)

    @patch(VIEW + ".AuthenticationService.refresh")
    @patch(VIEW + ".JWTBackend.get_instance")
    def test_matching_cookie_session_can_rotate(self, backend, refresh):
        backend.return_value.verify_token_sync.return_value = (True, PAYLOAD)
        refresh.return_value = {"access_token": "access", "refresh_token": "rotated"}
        response = self.client.post(
            PREFIX + "refresh/",
            {"session_id": "session-1"},
            format="json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 200)
        refresh.assert_called_once_with(refresh_token="refresh-cookie")
        self.assertEqual(
            response.cookies[settings.AUTH_REFRESH_COOKIE_NAME].value, "rotated"
        )


class CookieLogoutIntegrationTests(TestCase):
    def test_expired_access_token_logout_revokes_real_session(self):
        JWTBackend.reset_instance()
        self.addCleanup(JWTBackend.reset_instance)
        user = get_user_model().objects.create(email="cookie-logout@example.com")
        backend = JWTBackend.get_instance()
        tokens = backend.create_tokens_sync(user_id=str(user.pk))
        expired, _ = backend.jwt_manager._encode_token(
            str(user.pk), tokens["session_id"], TokenType.ACCESS, -120
        )
        client = APIClient(enforce_csrf_checks=True)
        client.get(PREFIX + "csrf/")
        headers = {
            "HTTP_X_CSRFTOKEN": client.cookies[settings.CSRF_COOKIE_NAME].value,
            "HTTP_X_AUTH_TRANSPORT": "cookie",
        }
        client.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = tokens["refresh_token"]
        self.assertTrue(
            backend.is_session_active_sync(str(user.pk), tokens["session_id"])
        )
        response = client.post(
            PREFIX + "logout/cookie/",
            {"session_id": tokens["session_id"]},
            format="json",
            HTTP_AUTHORIZATION=f"Bearer {expired}",
            **headers,
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(
            backend.is_session_active_sync(str(user.pk), tokens["session_id"])
        )
        response = client.get(
            PREFIX + "preferences/",
            HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}",
        )
        self.assertEqual(response.status_code, 401)
        with self.assertRaises(ValueError):
            backend.refresh_tokens_sync(refresh_token=tokens["refresh_token"])
