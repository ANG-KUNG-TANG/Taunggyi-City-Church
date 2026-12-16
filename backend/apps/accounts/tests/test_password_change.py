from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwt_backend import JWTBackend


URL = "/api/v1/auth/password/"
LOGIN = "/api/v1/auth/login/"
REFRESH = "/api/v1/auth/refresh/"
OLD = "Original!4826-Church"
NEW = "Replacement!7632-Fellowship"


class PersonalPasswordTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = self.make_user("personal@example.com", "PASTOR")
        self.other = self.make_user("other@example.com", "ADMINISTRATOR")
        self.backend = JWTBackend.get_instance()
        self.client, self.tokens = self.session(self.user)

    def make_user(self, email, role):
        user = User.objects.create_user(email=email, password=OLD)
        if role:
            role_object, _ = Role.objects.get_or_create(
                code=role, defaults={"name": role}
            )
            UserRole.objects.create(user=user, role=role_object)
        return user

    def session(self, user):
        tokens = self.backend.create_tokens_sync(user_id=str(user.pk))
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}")
        return client, tokens

    def payload(self, **changes):
        return {
            "current_password": OLD,
            "new_password": NEW,
            "confirm_password": NEW,
            **changes,
        }

    def assert_unchanged(self):
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(OLD))
        self.assertTrue(
            self.backend.is_session_active_sync(
                str(self.user.pk), self.tokens["session_id"]
            )
        )
        self.assertFalse(
            AuditLog.objects.filter(entity_id=self.user.pk, action="UPDATE").exists()
        )

    def test_change_revokes_every_session_and_old_credentials(self):
        another, tokens = self.session(self.user)
        other_client, other_tokens = self.session(self.other)
        response = self.client.post(URL, self.payload(), format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        self.assertNotIn(NEW, str(response.data))
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW))
        self.assertFalse(self.user.check_password(OLD))
        self.assertFalse(
            RefreshToken.objects.filter(
                user=self.user, revoked_at__isnull=True
            ).exists()
        )
        for client, pair in [(self.client, self.tokens), (another, tokens)]:
            self.assertEqual(client.get("/api/v1/auth/profile/").status_code, 401)
            response = APIClient().post(
                REFRESH, {"refresh_token": pair["refresh_token"]}, format="json"
            )
            self.assertEqual(response.status_code, 401)
        self.assertEqual(other_client.get("/api/v1/auth/profile/").status_code, 200)
        self.assertTrue(
            self.backend.is_session_active_sync(
                str(self.other.pk), other_tokens["session_id"]
            )
        )
        self.other.refresh_from_db()
        self.assertTrue(self.other.check_password(OLD))
        for password, expected in [(OLD, 401), (NEW, 200)]:
            response = APIClient().post(
                LOGIN, {"email": self.user.email, "password": password}, format="json"
            )
            self.assertEqual(response.status_code, expected)
        event = AuditLog.objects.get(entity_id=self.user.pk, action="UPDATE")
        self.assertEqual(event.actor_id, self.user.pk)
        self.assertEqual(
            event.after_data,
            {"operation": "password_changed", "sessions_revoked": True},
        )
        self.assertIsNone(event.before_data)

    def test_wrong_current_password_preserves_account_and_sessions(self):
        response = self.client.post(
            URL, self.payload(current_password="incorrect"), format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("current_password", response.data["error"]["details"])
        self.assert_unchanged()

    def test_mismatched_passwords(self):
        self.assertEqual(
            self.client.post(
                URL, self.payload(confirm_password="different"), format="json"
            ).status_code,
            400,
        )
        self.assert_unchanged()

    def test_weak_and_reused_passwords(self):
        for value in ("short", "1234567890123456", OLD, "x" * 129):
            with self.subTest(value=value):
                self.assertEqual(
                    self.client.post(
                        URL,
                        self.payload(new_password=value, confirm_password=value),
                        format="json",
                    ).status_code,
                    400,
                )
        self.assert_unchanged()

    def test_protected_fields_and_non_string_passwords(self):
        for fields in (
            {"user_id": str(self.other.pk)},
            {"roles": ["ADMINISTRATOR"]},
            {"current_password": 123},
        ):
            with self.subTest(fields=fields):
                self.assertEqual(
                    self.client.post(
                        URL, self.payload(**fields), format="json"
                    ).status_code,
                    400,
                )
        self.assert_unchanged()

    def test_anonymous_and_roleless_are_denied(self):
        self.assertEqual(
            APIClient().post(URL, self.payload(), format="json").status_code, 401
        )
        roleless = self.make_user("roleless@example.com", None)
        client, _ = self.session(roleless)
        self.assertEqual(
            client.post(URL, self.payload(), format="json").status_code, 403
        )

    def test_other_staff_roles_can_change_own_password(self):
        for role in ("ADMINISTRATOR", "ZONE_LEADER"):
            with self.subTest(role=role):
                account = self.make_user(f"{role.lower()}@example.com", role)
                client, _ = self.session(account)
                self.assertEqual(
                    client.post(URL, self.payload(), format="json").status_code, 200
                )
                account.refresh_from_db()
                self.assertTrue(account.check_password(NEW))
        self.assert_unchanged()

    def test_audit_failure_rolls_back_password_and_revocation(self):
        with patch(
            "apps.accounts.views.password_view.AuditService.record_event",
            side_effect=RuntimeError("audit failed"),
        ):
            response = self.client.post(URL, self.payload(), format="json")
        self.assertEqual(response.status_code, 500)
        self.assert_unchanged()

    def test_password_attempts_are_throttled(self):
        for _ in range(5):
            response = self.client.post(
                URL, self.payload(current_password="wrong"), format="json"
            )
            self.assertEqual(response.status_code, 400)
        response = self.client.post(URL, self.payload(), format="json")
        self.assertEqual(response.status_code, 429)
        self.assert_unchanged()

    def test_revoked_session_cannot_change_password(self):
        self.backend.revoke_session_sync(str(self.user.pk), self.tokens["session_id"])
        self.assertEqual(
            self.client.post(URL, self.payload(), format="json").status_code, 401
        )
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(OLD))
