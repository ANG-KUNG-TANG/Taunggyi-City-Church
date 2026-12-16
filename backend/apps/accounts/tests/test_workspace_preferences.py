from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from common.jwt.jwt_backend import JWTBackend

URL = "/api/v1/auth/workspace-preferences/"
DEFAULTS = {
    "workspace_theme": "light",
    "workspace_density": "compact",
    "sidebar_collapsed": False,
    "reduce_motion": False,
    "notify_announcements": True,
    "notify_activities": True,
    "notify_administration": False,
}


class WorkspacePreferenceTests(TestCase):
    def setUp(self):
        self.user = self.make_user("preferences-owner@example.com", "PASTOR")
        self.other = self.make_user("preferences-other@example.com", "ADMINISTRATOR")
        self.client = self.session(self.user)

    def make_user(self, email, role):
        user = User.objects.create_user(email=email, password="Testing-Example!8372")
        if role:
            obj, _ = Role.objects.get_or_create(code=role, defaults={"name": role})
            UserRole.objects.create(user=user, role=obj)
        return user

    def session(self, user):
        tokens = JWTBackend.get_instance().create_tokens_sync(user_id=str(user.pk))
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}")
        return client

    def test_defaults_and_no_store(self):
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"id": str(self.user.pk), **DEFAULTS})
        self.assertIn("no-store", response["Cache-Control"])

    def test_save_all_and_persist_in_independent_session(self):
        values = {
            "workspace_theme": "dark",
            "workspace_density": "comfortable",
            "sidebar_collapsed": True,
            "reduce_motion": True,
            "notify_announcements": False,
            "notify_activities": False,
            "notify_administration": True,
        }
        response = self.client.patch(URL, values, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            self.session(self.user).get(URL).data, {"id": str(self.user.pk), **values}
        )
        self.assertEqual(
            self.session(self.other).get(URL).data,
            {"id": str(self.other.pk), **DEFAULTS},
        )

    def test_partial_updates_and_restore_defaults(self):
        self.assertEqual(
            self.client.patch(
                URL, {"workspace_theme": "system"}, format="json"
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.patch(URL, {"notify_activities": False}, format="json").data[
                "workspace_theme"
            ],
            "system",
        )
        self.assertEqual(
            self.client.patch(URL, DEFAULTS, format="json").data,
            {"id": str(self.user.pk), **DEFAULTS},
        )

    def test_reject_invalid_and_protected_fields(self):
        for payload in (
            {},
            [],
            {"workspace_theme": "blue"},
            {"workspace_theme": []},
            {"workspace_density": "wide"},
            {"reduce_motion": "true"},
            {"sidebar_collapsed": 1},
            {"notify_activities": None},
            {"id": str(self.other.pk)},
            {"preferred_language": "my"},
            {"email": "changed@example.com"},
            {"roles": []},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(
                    self.client.patch(URL, payload, format="json").status_code, 400
                )
        self.assertEqual(
            self.client.get(URL).data, {"id": str(self.user.pk), **DEFAULTS}
        )

    def test_all_staff_roles_and_roleless_denial(self):
        self.assertEqual(APIClient().get(URL).status_code, 401)
        roleless = self.make_user("preferences-roleless@example.com", None)
        self.assertEqual(self.session(roleless).get(URL).status_code, 403)
        leader = self.make_user("preferences-leader@example.com", "ZONE_LEADER")
        for user in (self.user, self.other, leader):
            with self.subTest(user=user.pk):
                self.assertEqual(
                    self.session(user)
                    .patch(URL, {"workspace_theme": "dark"}, format="json")
                    .status_code,
                    200,
                )

    def test_language_and_personal_information_are_unchanged(self):
        self.user.preferred_language = "my"
        self.user.display_name = "Existing name"
        self.user.save(update_fields=["preferred_language", "display_name"])
        self.client.patch(URL, {"sidebar_collapsed": True}, format="json")
        self.user.refresh_from_db()
        self.assertEqual(
            (self.user.preferred_language, self.user.display_name),
            ("my", "Existing name"),
        )

    def test_audit_only_changed_values_and_noop(self):
        before = AuditLog.objects.filter(
            entity_type="User", entity_id=self.user.pk
        ).count()
        self.client.patch(
            URL, {"workspace_theme": "dark", "sidebar_collapsed": False}, format="json"
        )
        self.client.patch(URL, {"workspace_theme": "dark"}, format="json")
        events = AuditLog.objects.filter(entity_type="User", entity_id=self.user.pk)
        self.assertEqual(events.count(), before + 1)
        self.assertEqual(events.first().after_data, {"workspace_theme": "dark"})

    def test_audit_failure_rolls_back(self):
        with patch(
            "apps.accounts.views.workspace_preference_view.AuditService.record_event",
            side_effect=RuntimeError("audit unavailable"),
        ):
            self.assertEqual(
                self.client.patch(
                    URL, {"workspace_theme": "dark"}, format="json"
                ).status_code,
                500,
            )
        self.assertEqual(self.client.get(URL).data["workspace_theme"], "light")
