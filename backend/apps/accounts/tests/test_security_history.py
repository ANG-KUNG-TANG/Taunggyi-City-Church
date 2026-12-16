from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwt_backend import JWTBackend

URL = "/api/v1/auth/security-history/"
PREFIX = "/api/v1/auth/"
PASSWORD = "History-Example!9374"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0 Safari/537.36 private-header-marker"
K = SecurityEvent.Kind


class SecurityHistoryTests(TestCase):
    def setUp(self):
        self.user = self.make_user("history-owner@example.com", "PASTOR")
        self.other = self.make_user("history-other@example.com", "ADMINISTRATOR")
        self.backend = JWTBackend.get_instance()
        self.client, self.tokens = self.session(self.user)

    def make_user(self, email, role):
        user = User.objects.create_user(email=email, password=PASSWORD)
        if role:
            obj, _ = Role.objects.get_or_create(code=role, defaults={"name": role})
            UserRole.objects.create(user=user, role=obj)
        return user

    def session(self, user):
        tokens = self.backend.create_tokens_sync(user_id=str(user.pk))
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}")
        return client, tokens

    def login(self, email, password=PASSWORD):
        return APIClient().post(
            PREFIX + "login/",
            {"email": email, "password": password},
            format="json",
            HTTP_USER_AGENT=UA,
        )

    def test_successful_login_records_coarse_metadata_and_refresh_is_not_login(self):
        response = self.login(self.user.email)
        self.assertEqual(response.status_code, 200)
        token = response.data["refresh_token"]
        response = APIClient().post(
            PREFIX + "refresh/", {"refresh_token": token}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        event = SecurityEvent.objects.get(user=self.user)
        self.assertEqual(
            (event.kind, event.browser, event.operating_system, event.count),
            (K.LOGIN_SUCCESS, "Chrome", "macOS", 1),
        )
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(
            set(response.data["events"][0]),
            {"id", "kind", "browser", "operating_system", "count", "occurred_at"},
        )
        for private in (PASSWORD, token, UA, self.user.email):
            self.assertNotIn(private, str(response.data))

    def test_failed_attempts_commit_and_group_without_exposing_account_existence(self):
        for _ in range(2):
            known = self.login(self.user.email, "incorrect-password")
            self.assertEqual(known.status_code, 401)
        unknown = self.login("not-a-user@example.com", "incorrect-password")
        self.assertEqual(unknown.status_code, 401)
        self.assertEqual(known.data["error"], unknown.data["error"])
        event = SecurityEvent.objects.get(user=self.user)
        self.assertEqual((event.kind, event.count), (K.LOGIN_FAILED, 2))
        self.assertEqual(SecurityEvent.objects.count(), 1)
        self.assertNotIn("incorrect-password", str(self.client.get(URL).data))

    def test_logout_records_once_and_revokes_session(self):
        client, pair = self.session(self.user)
        self.assertEqual(
            client.post(PREFIX + "logout/", {}, format="json").status_code, 200
        )
        self.assertEqual(
            client.post(PREFIX + "logout/", {}, format="json").status_code, 401
        )
        self.assertEqual(SecurityEvent.objects.get(user=self.user).kind, K.LOGOUT)
        self.assertFalse(
            self.backend.is_session_active_sync(str(self.user.pk), pair["session_id"])
        )

    def test_password_change_records_history_without_credentials(self):
        new_password = "Forest-Example!6249"
        response = self.client.post(
            PREFIX + "password/",
            {
                "current_password": PASSWORD,
                "new_password": new_password,
                "confirm_password": new_password,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        client, _ = self.session(self.user)
        self.assertEqual(
            SecurityEvent.objects.get(user=self.user).kind, K.PASSWORD_CHANGED
        )
        data = client.get(URL).data
        self.assertNotIn(new_password, str(data))
        self.assertNotIn(PASSWORD, str(data))

    def test_remote_single_and_bulk_events_and_noop(self):
        _, second = self.session(self.user)
        self.assertEqual(
            self.client.delete(
                PREFIX + "sessions/" + second["session_id"] + "/"
            ).status_code,
            200,
        )
        self.session(self.user)
        self.session(self.user)
        self.assertEqual(
            self.client.delete(PREFIX + "sessions/others/").data,
            {"revoked_sessions": 2},
        )
        self.assertEqual(
            self.client.delete(PREFIX + "sessions/others/").data,
            {"revoked_sessions": 0},
        )
        self.assertEqual(
            dict(
                SecurityEvent.objects.filter(user=self.user).values_list(
                    "kind", "count"
                )
            ),
            {K.SESSION_REVOKED: 1, K.OTHER_SESSIONS_REVOKED: 2},
        )

    def test_record_failure_rolls_back_remote_revocation(self):
        _, second = self.session(self.user)
        with patch(
            "apps.accounts.views.session_view.record_security_event",
            side_effect=RuntimeError("history unavailable"),
        ):
            response = self.client.delete(PREFIX + "sessions/others/")
        self.assertEqual(response.status_code, 500)
        self.assertTrue(
            self.backend.is_session_active_sync(str(self.user.pk), second["session_id"])
        )
        self.assertFalse(SecurityEvent.objects.exists())

    def test_account_isolation_and_role_permissions(self):
        SecurityEvent.objects.create(user=self.other, kind=K.LOGIN_SUCCESS)
        SecurityEvent.objects.create(user=self.user, kind=K.PASSWORD_CHANGED)
        data = self.client.get(URL).data
        self.assertEqual(data["total"], 1)
        self.assertEqual(data["events"][0]["kind"], K.PASSWORD_CHANGED)
        self.assertEqual(
            self.client.get(URL, {"user_id": str(self.other.pk)}).status_code, 400
        )
        self.assertEqual(APIClient().get(URL).status_code, 401)
        roleless = self.make_user("history-roleless@example.com", None)
        client, _ = self.session(roleless)
        self.assertEqual(client.get(URL).status_code, 403)
        leader = self.make_user("history-leader@example.com", "ZONE_LEADER")
        for user in (self.other, leader):
            client, _ = self.session(user)
            self.assertEqual(client.get(URL).status_code, 200)

    def test_filtering_pagination_and_retention(self):
        for _ in range(12):
            SecurityEvent.objects.create(user=self.user, kind=K.LOGIN_SUCCESS)
        failed = SecurityEvent.objects.create(user=self.user, kind=K.LOGIN_FAILED)
        SecurityEvent.objects.filter(pk=failed.pk).update(
            occurred_at=timezone.now() - timedelta(days=10)
        )
        old = SecurityEvent.objects.create(user=self.user, kind=K.LOGIN_FAILED)
        SecurityEvent.objects.filter(pk=old.pk).update(
            occurred_at=timezone.now() - timedelta(days=91)
        )
        first = self.client.get(URL, {"kind": K.LOGIN_SUCCESS, "page": 1}).data
        second = self.client.get(URL, {"kind": K.LOGIN_SUCCESS, "page": 2}).data
        self.assertEqual(
            (
                first["total"],
                first["page_count"],
                len(first["events"]),
                len(second["events"]),
            ),
            (12, 2, 10, 2),
        )
        self.assertFalse(
            {r["id"] for r in first["events"]} & {r["id"] for r in second["events"]}
        )
        self.assertEqual(
            self.client.get(URL, {"kind": K.LOGIN_FAILED, "days": 7}).data["total"], 0
        )
        self.assertEqual(
            self.client.get(URL, {"kind": K.LOGIN_FAILED, "days": 90}).data["total"], 1
        )
        self.assertEqual(self.client.get(URL, {"days": 365}).status_code, 400)
        self.assertEqual(self.client.get(URL + "?page=1&page=2").status_code, 400)
        self.assertEqual(self.client.get(URL, {"kind": "bogus"}).status_code, 400)

    def test_prune_dry_run_and_delete(self):
        expired = SecurityEvent.objects.create(user=self.user, kind=K.LOGIN_FAILED)
        current = SecurityEvent.objects.create(user=self.user, kind=K.LOGIN_SUCCESS)
        SecurityEvent.objects.filter(pk=expired.pk).update(
            occurred_at=timezone.now() - timedelta(days=91)
        )
        out = StringIO()
        call_command("prune_security_events", stdout=out)
        self.assertIn("Dry run: 1", out.getvalue())
        self.assertTrue(SecurityEvent.objects.filter(pk=expired.pk).exists())
        call_command("prune_security_events", "--delete", stdout=StringIO())
        self.assertFalse(SecurityEvent.objects.filter(pk=expired.pk).exists())
        self.assertTrue(SecurityEvent.objects.filter(pk=current.pk).exists())

    def test_login_event_failure_rolls_back_token_issuance(self):
        before = RefreshToken.objects.filter(user=self.user).count()
        with patch(
            "apps.accounts.services.authentication_service.record_security_event",
            side_effect=RuntimeError("history unavailable"),
        ):
            response = self.login(self.user.email)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(RefreshToken.objects.filter(user=self.user).count(), before)
