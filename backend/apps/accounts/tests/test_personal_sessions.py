from unittest.mock import patch
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.accounts.services.session_metadata import classify_user_agent
from apps.audit.models.audit_log import AuditLog
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwt_backend import JWTBackend

URL = "/api/v1/auth/sessions/"
LOGIN = "/api/v1/auth/login/"
REFRESH = "/api/v1/auth/refresh/"
PASSWORD = "Session-Test!4826"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"


class PersonalSessionTests(TestCase):
    def setUp(self):
        self.user = self.make_user("session-owner@example.com", "PASTOR")
        self.other = self.make_user("session-other@example.com", "ADMINISTRATOR")
        self.backend = JWTBackend.get_instance()
        self.client, self.tokens = self.session(self.user)

    def make_user(self, email, role):
        user = User.objects.create_user(email=email, password=PASSWORD)
        if role:
            obj, _ = Role.objects.get_or_create(code=role, defaults={"name": role})
            UserRole.objects.create(user=user, role=obj)
        return user

    def session(self, user):
        pair = self.backend.create_tokens_sync(user_id=str(user.pk))
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair['access_token']}")
        return client, pair

    def active(self, user, pair):
        return self.backend.is_session_active_sync(str(user.pk), pair["session_id"])

    def test_list_is_private_current_first_and_excludes_expired(self):
        _, second = self.session(self.user)
        _, expired = self.session(self.user)
        _, foreign = self.session(self.other)
        RefreshToken.objects.filter(session_id=expired["session_id"]).update(
            expires_at=timezone.now() - timedelta(seconds=1)
        )
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        rows = response.data["sessions"]
        self.assertEqual(
            [r["id"] for r in rows], [self.tokens["session_id"], second["session_id"]]
        )
        self.assertTrue(rows[0]["current"])
        self.assertFalse(rows[1]["current"])
        self.assertEqual(
            set(rows[0]),
            {
                "id",
                "current",
                "browser",
                "operating_system",
                "started_at",
                "last_issued_at",
                "expires_at",
            },
        )
        self.assertNotIn(foreign["session_id"], str(rows))
        self.assertNotIn(self.tokens["refresh_token"], str(rows))

    def test_login_metadata_persists_across_refresh(self):
        response = APIClient().post(
            LOGIN,
            {"email": self.user.email, "password": PASSWORD},
            format="json",
            HTTP_USER_AGENT=UA,
        )
        self.assertEqual(response.status_code, 200)
        pair = response.data
        response = APIClient().post(
            REFRESH, {"refresh_token": pair["refresh_token"]}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        rows = self.client.get(URL).data["sessions"]
        row = next(r for r in rows if r["id"] == pair["session_id"])
        self.assertEqual(len([r for r in rows if r["id"] == pair["session_id"]]), 1)
        self.assertEqual((row["browser"], row["operating_system"]), ("Chrome", "macOS"))
        self.assertLessEqual(row["started_at"], row["last_issued_at"])
        self.assertNotIn(UA, str(rows))

    def test_single_revocation_denies_access_and_refresh(self):
        client, second = self.session(self.user)
        response = self.client.delete(URL + second["session_id"] + "/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"revoked_sessions": 1})
        self.assertTrue(self.active(self.user, self.tokens))
        self.assertEqual(client.get(URL).status_code, 401)
        self.assertEqual(
            APIClient()
            .post(REFRESH, {"refresh_token": second["refresh_token"]}, format="json")
            .status_code,
            401,
        )
        self.assertEqual(
            AuditLog.objects.get(entity_id=self.user.pk, action="UPDATE").after_data,
            {"operation": "remote_sessions_ended", "sessions_ended": 1},
        )
        self.assertEqual(
            self.client.delete(URL + second["session_id"] + "/").status_code, 404
        )

    def test_cannot_revoke_current_or_foreign(self):
        _, foreign = self.session(self.other)
        self.assertEqual(
            self.client.delete(URL + self.tokens["session_id"] + "/").status_code, 400
        )
        self.assertEqual(
            self.client.delete(URL + foreign["session_id"] + "/").status_code, 404
        )
        self.assertTrue(self.active(self.user, self.tokens))
        self.assertTrue(self.active(self.other, foreign))
        self.assertFalse(
            AuditLog.objects.filter(entity_id=self.user.pk, action="UPDATE").exists()
        )

    def test_bulk_revocation_preserves_current_and_other_accounts(self):
        _, second = self.session(self.user)
        _, third = self.session(self.user)
        _, foreign = self.session(self.other)
        response = self.client.delete(URL + "others/")
        self.assertEqual(response.data, {"revoked_sessions": 2})
        for pair in (second, third):
            self.assertFalse(self.active(self.user, pair))
        self.assertTrue(self.active(self.user, self.tokens))
        self.assertTrue(self.active(self.other, foreign))
        self.assertEqual(
            self.client.delete(URL + "others/").data, {"revoked_sessions": 0}
        )
        self.assertEqual(
            AuditLog.objects.filter(entity_id=self.user.pk, action="UPDATE").count(), 1
        )

    def test_audit_failure_rolls_back_revocation(self):
        _, second = self.session(self.user)
        with patch(
            "apps.accounts.views.session_view.AuditService.record_event",
            side_effect=RuntimeError("audit failed"),
        ):
            response = self.client.delete(URL + "others/")
        self.assertEqual(response.status_code, 500)
        self.assertTrue(self.active(self.user, second))

    def test_requires_authenticated_active_staff(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)
        self.assertEqual(APIClient().delete(URL + "others/").status_code, 401)
        roleless = self.make_user("session-roleless@example.com", None)
        client, _ = self.session(roleless)
        self.assertEqual(client.get(URL).status_code, 403)
        self.assertEqual(client.delete(URL + "others/").status_code, 403)
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])
        self.assertEqual(self.client.get(URL).status_code, 401)

    def test_other_roles_can_manage_own_sessions(self):
        leader = self.make_user("session-leader@example.com", "ZONE_LEADER")
        for account in (self.other, leader):
            with self.subTest(account=account.email):
                client, current = self.session(account)
                _, second = self.session(account)
                self.assertEqual(client.get(URL).status_code, 200)
                self.assertEqual(
                    client.delete(URL + second["session_id"] + "/").status_code, 200
                )
                self.assertTrue(self.active(account, current))

    def test_coarse_user_agent_labels(self):
        for value, expected in [
            (UA, ("Chrome", "macOS")),
            ("iPhone Version/17 Safari/604", ("Safari", "iOS")),
            ("Windows Chrome/131 Edg/131", ("Edge", "Windows")),
            ("Android Firefox/100", ("Firefox", "Android")),
            ("custom private string", ("", "")),
        ]:
            with self.subTest(value=value):
                self.assertEqual(classify_user_agent(value), expected)
