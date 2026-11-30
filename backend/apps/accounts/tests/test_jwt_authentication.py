import uuid
from datetime import timedelta
from unittest.mock import patch

import jwt
from django.conf import settings
from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIRequestFactory

from apps.accounts.models.users import User
from common.jwt.jwtauth import JWTAuthentication
from common.jwt.jwt_backend import TokenType
from apps.tcc.models.refresh_token import RefreshToken
from rest_framework.test import APIClient
from django.urls import reverse


class JWTAuthenticationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="jwt-test@example.com",
            password="test-password",
        )

        self.factory = APIRequestFactory()
        self.authentication = JWTAuthentication()

        self.jwt_backend = self.authentication.jwt_backend
        self.jwt_manager = self.jwt_backend.jwt_manager

        tokens = self.jwt_backend.create_tokens_sync(
            user_id=str(self.user.pk),
        )

        self.access_token = tokens["access_token"]
        self.refresh_token = tokens["refresh_token"]
        self.session_id = tokens["session_id"]

    def authenticate_token(self, token):
        request = self.factory.get(
            "/protected/",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        return self.authentication.authenticate(request), request

    def create_signed_token(self, token_type, expires_at):
        now = timezone.now()

        payload = {
            "token_type": token_type,
            "sub": str(self.user.pk),
            "session_id": self.session_id,
            "jti": str(uuid.uuid4()),
            "iat": int(now.timestamp()),
            "exp": int(expires_at.timestamp()),
            "iss": self.jwt_manager.config.issuer,
            "aud": self.jwt_manager.config.audience,
        }

        return jwt.encode(
            payload,
            self.jwt_manager._get_signing_key(),
            algorithm=self.jwt_manager.config.algorithm,
        )

    def test_valid_access_token_authenticates_user(self):
        result, request = self.authenticate_token(self.access_token)

        self.assertIsNotNone(result)

        authenticated_user, returned_token = result

        self.assertEqual(authenticated_user.pk, self.user.pk)
        self.assertEqual(returned_token, self.access_token)
        self.assertEqual(request.session_id, self.session_id)

    def test_missing_authorization_header_returns_none(self):
        request = self.factory.get("/protected/")

        result = self.authentication.authenticate(request)

        self.assertIsNone(result)

    def test_malformed_token_is_rejected(self):
        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token("not-a-valid-jwt")

    def test_invalid_authorization_scheme_is_rejected(self):
        request = self.factory.get(
            "/protected/",
            HTTP_AUTHORIZATION="Basic abc123",
        )

        with self.assertRaises(AuthenticationFailed):
            self.authentication.authenticate(request)

    def test_expired_access_token_is_rejected(self):
        expired_token = self.create_signed_token(
            TokenType.ACCESS.value,
            timezone.now() - timedelta(minutes=1),
        )

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(expired_token)

    def test_refresh_token_cannot_authenticate_as_access_token(self):
        refresh_token = self.create_signed_token(
            TokenType.REFRESH.value,
            timezone.now() + timedelta(minutes=5),
        )

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(refresh_token)

    def test_nonexistent_user_is_rejected(self):
        nonexistent_user_id = str(uuid.uuid4())

        token = self.jwt_manager.generate_access_token(
            user_id=nonexistent_user_id,
            session_id=self.session_id,
        )

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(token)

    def test_inactive_user_is_rejected(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(self.access_token)

    def test_access_token_rejected_after_session_revocation(self):
        RefreshToken.objects.filter(
            user_id=self.user.pk,
            session_id=self.session_id,
        ).update(revoked_at=timezone.now())

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(self.access_token)

    def test_access_token_remains_valid_after_successful_refresh_rotation(self):
        rotated_tokens = self.jwt_backend._refresh_tokens_sync(
            self.refresh_token,
        )

        self.assertTrue(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

        result, _ = self.authenticate_token(self.access_token)

        self.assertIsNotNone(result)
        self.assertIn("access_token", rotated_tokens)
        self.assertIn("refresh_token", rotated_tokens)

    def test_refresh_token_replay_revokes_entire_session(self):
        self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        with self.assertRaises(ValueError):
            self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(self.access_token)

    def test_logout_revokes_entire_session(self):
        revoked_count = self.jwt_backend.revoke_session_sync(
            user_id=str(self.user.pk),
            session_id=self.session_id,
        )

        self.assertGreaterEqual(revoked_count, 1)

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

        with self.assertRaises(AuthenticationFailed):
            self.authenticate_token(self.access_token)

    def test_failed_replacement_creation_rolls_back_token_consumption(self):
        is_valid, payload = self.jwt_manager.verify_token_sync(
            self.refresh_token,
            TokenType.REFRESH,
        )
        self.assertTrue(is_valid)

        original_record = RefreshToken.objects.get(jti=payload["jti"])

        with patch.object(
            self.jwt_backend,
            "create_tokens_sync",
            side_effect=RuntimeError("Replacement token creation failed."),
        ):
            with self.assertRaises(RuntimeError):
                self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        original_record.refresh_from_db()
        self.assertIsNone(original_record.consumed_at)

    def test_refresh_token_rejects_user_and_session_record_mismatches(self):
        is_valid, payload = self.jwt_manager.verify_token_sync(
            self.refresh_token,
            TokenType.REFRESH,
        )
        self.assertTrue(is_valid)

        record = RefreshToken.objects.get(jti=payload["jti"])
        original_user_id = record.user_id

        other_user = User.objects.create_user(
            email="jwt-other-user@example.com",
            password="test-password",
        )

        record.user = other_user
        record.save(update_fields=["user"])

        with self.assertRaisesRegex(ValueError, "does not match"):
            self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        record.user_id = original_user_id
        record.session_id = uuid.uuid4()
        record.save(update_fields=["user", "session_id"])

        with self.assertRaisesRegex(ValueError, "does not match"):
            self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        record.refresh_from_db()
        self.assertIsNone(record.consumed_at)

    def test_inactive_user_cannot_refresh_and_session_is_revoked(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])

        with self.assertRaisesRegex(ValueError, "Inactive users"):
            self.jwt_backend._refresh_tokens_sync(self.refresh_token)

        session_tokens = RefreshToken.objects.filter(
            user_id=self.user.pk,
            session_id=self.session_id,
        )

        self.assertTrue(session_tokens.exists())
        self.assertFalse(session_tokens.filter(revoked_at__isnull=True).exists())


class LoginAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="login-test@example.com",
            password="correct-password",
        )

        self.client = APIClient()
        self.login_url = "/api/v1/auth/login/"

    def test_login_with_valid_credentials(self):
        response = self.client.post(
            self.login_url,
            {
                "email": "login-test@example.com",
                "password": "correct-password",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access_token", response.data)
        self.assertIn("refresh_token", response.data)
        self.assertIn("session_id", response.data)
        self.assertEqual(response.data["token_type"], "bearer")
        self.assertEqual(
            response.data["user"]["id"],
            str(self.user.pk),
        )

    def test_login_with_incorrect_password(self):
        response = self.client.post(
            self.login_url,
            {
                "email": "login-test@example.com",
                "password": "wrong-password",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(
            response.data["error"]["message"],
            "Authentication failed.",
        )

    def test_login_with_nonexistent_email(self):
        response = self.client.post(
            self.login_url,
            {
                "email": "unknown@example.com",
                "password": "some-password",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(
            response.data["error"]["message"],
            "Authentication failed.",
        )

    def test_inactive_user_cannot_login(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])

        response = self.client.post(
            self.login_url,
            {
                "email": "login-test@example.com",
                "password": "correct-password",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_login_requires_email_and_password(self):
        response = self.client.post(
            self.login_url,
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

        details = response.data["error"]["details"]

        self.assertIn("email", details)
        self.assertIn("password", details)


class LogoutAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="logout-test@example.com",
            password="test-password",
        )

        self.jwt_backend = JWTAuthentication().jwt_backend
        self.client = APIClient()
        self.logout_url = "/api/v1/auth/logout/"

        tokens = self.jwt_backend.create_tokens_sync(
            user_id=str(self.user.pk),
        )

        self.access_token = tokens["access_token"]
        self.refresh_token = tokens["refresh_token"]
        self.session_id = tokens["session_id"]

    def authenticate(self, access_token=None):
        token = access_token or self.access_token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_authenticated_user_can_logout(self):
        self.authenticate()

        response = self.client.post(self.logout_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["detail"],
            "Successfully logged out.",
        )

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

    def test_access_token_is_rejected_after_logout(self):
        self.authenticate()

        logout_response = self.client.post(self.logout_url)
        self.assertEqual(logout_response.status_code, 200)

        protected_response = self.client.get("/api/v1/auth/logout/")

        self.assertEqual(protected_response.status_code, 401)

    def test_unauthenticated_user_cannot_logout(self):
        response = self.client.post(self.logout_url)

        self.assertEqual(response.status_code, 401)

        self.assertTrue(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

    def test_logout_does_not_revoke_another_session(self):
        another_session = self.jwt_backend.create_tokens_sync(
            user_id=str(self.user.pk),
        )

        another_session_id = another_session["session_id"]

        self.authenticate()

        response = self.client.post(self.logout_url)

        self.assertEqual(response.status_code, 200)

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

        self.assertTrue(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                another_session_id,
            )
        )

    def test_repeated_logout_is_rejected(self):
        self.authenticate()

        first_response = self.client.post(self.logout_url)
        self.assertEqual(first_response.status_code, 200)

        second_response = self.client.post(self.logout_url)
        self.assertEqual(second_response.status_code, 401)


class RefreshAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="refresh-test@example.com",
            password="test-password",
        )

        self.jwt_backend = JWTAuthentication().jwt_backend
        self.client = APIClient()
        self.refresh_url = "/api/v1/auth/refresh/"

        tokens = self.jwt_backend.create_tokens_sync(
            user_id=str(self.user.pk),
        )

        self.access_token = tokens["access_token"]
        self.refresh_token = tokens["refresh_token"]
        self.session_id = tokens["session_id"]

    def refresh(self, token=None):
        return self.client.post(
            self.refresh_url,
            {
                "refresh_token": token or self.refresh_token,
            },
            format="json",
        )

    def test_refresh_token_is_rotated_successfully(self):
        response = self.refresh()

        self.assertEqual(response.status_code, 200)
        self.assertIn("access_token", response.data)
        self.assertIn("refresh_token", response.data)
        self.assertIn("session_id", response.data)

        self.assertNotEqual(
            response.data["refresh_token"],
            self.refresh_token,
        )

        self.assertEqual(
            response.data["session_id"],
            self.session_id,
        )

        self.assertTrue(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

    def test_reusing_old_refresh_token_revokes_session(self):
        first_response = self.refresh()

        self.assertEqual(first_response.status_code, 200)

        second_response = self.refresh()

        self.assertEqual(second_response.status_code, 401)

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )

    def test_malformed_refresh_token_is_rejected(self):
        response = self.refresh("not-a-valid-jwt")

        self.assertEqual(response.status_code, 401)
        self.assertEqual(
            response.data["error"]["message"],
            "Authentication failed.",
        )

    def test_refresh_requires_refresh_token(self):
        response = self.client.post(
            self.refresh_url,
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.data)

        self.assertIn(
            "refresh_token",
            response.data["error"]["details"],
        )

    def test_refresh_does_not_accept_access_token(self):
        response = self.refresh(self.access_token)

        self.assertEqual(response.status_code, 401)

        self.assertTrue(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                self.session_id,
            )
        )


class CookieAuthenticationAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="cookie-test@example.com",
            password="correct-password",
        )

        self.client = APIClient(enforce_csrf_checks=True)

        self.csrf_url = "/api/v1/auth/csrf/"
        self.login_url = "/api/v1/auth/login/"
        self.refresh_url = "/api/v1/auth/refresh/"
        self.logout_url = "/api/v1/auth/logout/"

        self.cookie_name = settings.AUTH_REFRESH_COOKIE_NAME

        self.jwt_backend = JWTAuthentication().jwt_backend

    def initialize_csrf(self):
        response = self.client.get(self.csrf_url)

        self.assertEqual(response.status_code, 200)
        self.assertIn(settings.CSRF_COOKIE_NAME, self.client.cookies)

        return self.client.cookies[settings.CSRF_COOKIE_NAME].value

    def login_with_cookie_transport(self, csrf_token):
        return self.client.post(
            self.login_url,
            {
                "email": "cookie-test@example.com",
                "password": "correct-password",
            },
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_csrf_endpoint_initializes_csrf_cookie(self):
        response = self.client.get(self.csrf_url)

        self.assertEqual(response.status_code, 200)
        self.assertIn(settings.CSRF_COOKIE_NAME, response.cookies)

    def test_cookie_login_rejects_missing_csrf_token(self):
        response = self.client.post(
            self.login_url,
            {
                "email": "cookie-test@example.com",
                "password": "correct-password",
            },
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
        )

        self.assertEqual(response.status_code, 403)

    def test_cookie_login_sets_httponly_refresh_cookie(self):
        csrf_token = self.initialize_csrf()

        response = self.login_with_cookie_transport(csrf_token)

        self.assertEqual(response.status_code, 200)
        self.assertIn("access_token", response.data)
        self.assertNotIn("refresh_token", response.data)

        self.assertIn(self.cookie_name, response.cookies)

        refresh_cookie = response.cookies[self.cookie_name]

        self.assertTrue(refresh_cookie["httponly"])
        self.assertEqual(
            refresh_cookie["path"],
            settings.AUTH_REFRESH_COOKIE_PATH,
        )
        self.assertEqual(
            refresh_cookie["max-age"],
            settings.AUTH_REFRESH_COOKIE_MAX_AGE,
        )

    def test_cookie_refresh_rejects_missing_csrf_token(self):
        csrf_token = self.initialize_csrf()

        login_response = self.login_with_cookie_transport(csrf_token)

        self.assertEqual(login_response.status_code, 200)

        original_refresh_token = self.client.cookies[self.cookie_name].value

        response = self.client.post(
            self.refresh_url,
            {},
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
        )

        self.assertEqual(response.status_code, 403)

        self.assertEqual(
            self.client.cookies[self.cookie_name].value,
            original_refresh_token,
        )

    def test_cookie_refresh_rotates_refresh_cookie(self):
        csrf_token = self.initialize_csrf()

        login_response = self.login_with_cookie_transport(csrf_token)

        self.assertEqual(login_response.status_code, 200)

        original_refresh_token = self.client.cookies[self.cookie_name].value

        response = self.client.post(
            self.refresh_url,
            {},
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access_token", response.data)
        self.assertNotIn("refresh_token", response.data)

        new_refresh_token = self.client.cookies[self.cookie_name].value

        self.assertNotEqual(
            original_refresh_token,
            new_refresh_token,
        )

        self.assertTrue(response.cookies[self.cookie_name]["httponly"])

    def test_cookie_logout_rejects_missing_csrf_token(self):
        csrf_token = self.initialize_csrf()

        login_response = self.login_with_cookie_transport(csrf_token)

        self.assertEqual(login_response.status_code, 200)

        access_token = login_response.data["access_token"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")

        response = self.client.post(
            self.logout_url,
            {},
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
        )

        self.assertEqual(response.status_code, 403)

    def test_cookie_logout_revokes_session_and_clears_cookie(self):
        csrf_token = self.initialize_csrf()

        login_response = self.login_with_cookie_transport(csrf_token)

        self.assertEqual(login_response.status_code, 200)

        session_id = login_response.data["session_id"]
        access_token = login_response.data["access_token"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")

        response = self.client.post(
            self.logout_url,
            {},
            format="json",
            HTTP_X_AUTH_TRANSPORT="cookie",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 200)

        self.assertFalse(
            self.jwt_backend.is_session_active_sync(
                str(self.user.pk),
                session_id,
            )
        )

        self.assertIn(self.cookie_name, response.cookies)

        cleared_cookie = response.cookies[self.cookie_name]

        self.assertEqual(cleared_cookie.value, "")
        self.assertEqual(cleared_cookie["max-age"], 0)
