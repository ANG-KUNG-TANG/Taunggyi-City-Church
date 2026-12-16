from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from common.jwt.jwtauth import JWTAuthentication


class PersonalProfileTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="profile@example.com", password="Profile-Test!1234", first_name="Old"
        )
        self.other = User.objects.create_user(
            email="other-profile@example.com", password="Profile-Test!1234"
        )
        self.assignment = UserRole.objects.create(
            user=self.user, role=Role.objects.get(code="ZONE_LEADER")
        )
        self.url = reverse("personal-profile")
        self.client = self.authenticated_client(self.user)

    def authenticated_client(self, user):
        tokens = JWTAuthentication().jwt_backend.create_tokens_sync(
            user_id=str(user.pk)
        )
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}")
        return client

    def events(self):
        return AuditLog.objects.filter(
            actor=self.user, entity_type="User", entity_id=self.user.pk, action="UPDATE"
        )

    def test_read_only_own_names_and_no_cache(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(
            response.data,
            {
                "id": str(self.user.pk),
                "first_name": "Old",
                "last_name": "",
                "display_name": "",
                "phone_number": "",
                "biography": "",
                "created_at": self.user.created_at.isoformat(),
                "is_active": True,
            },
        )

    def test_unicode_update_persists_and_is_audited(self):
        response = self.client.patch(
            self.url, {"first_name": "  မောင်  ", "last_name": "အောင်"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "မောင်")
        self.assertEqual(self.user.last_name, "အောင်")
        self.assertEqual(self.user.email, "profile@example.com")
        self.assertTrue(self.user.check_password("Profile-Test!1234"))
        self.assertEqual(self.user.preferred_language, "en")
        self.assertEqual(self.user.role_assignments.count(), 1)
        event = self.events().get()
        self.assertEqual(event.before_data, {"first_name": "Old", "last_name": ""})
        self.assertEqual(
            event.after_data, {"first_name": "မောင်", "last_name": "အောင်"}
        )
        self.assertEqual(
            self.authenticated_client(self.user).get(self.url).data, response.data
        )

    def test_partial_and_no_op_updates(self):
        self.client.patch(self.url, {"last_name": "New"}, format="json")
        self.client.patch(self.url, {"last_name": "New"}, format="json")
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "Old")
        self.assertEqual(self.user.last_name, "New")
        self.assertEqual(self.events().count(), 1)
        self.assertEqual(
            self.client.patch(self.url, {"last_name": ""}, format="json").status_code,
            200,
        )

    def test_protected_fields_and_target_are_rejected(self):
        for field, value in (
            ("id", str(self.other.pk)),
            ("user_id", str(self.other.pk)),
            ("email", "changed@example.com"),
            ("roles", ["ADMINISTRATOR"]),
            ("is_active", False),
            ("preferred_language", "my"),
            ("password", "changed"),
            ("created_at", "2020-01-01T00:00:00Z"),
        ):
            with self.subTest(field=field):
                response = self.client.patch(
                    self.url, {"first_name": "Changed", field: value}, format="json"
                )
                self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.other.refresh_from_db()
        self.assertEqual(self.user.first_name, "Old")
        self.assertEqual(self.other.first_name, "")
        self.assertFalse(self.events().exists())

    def test_invalid_input(self):
        for payload in ({}, {"first_name": "x" * 151}, {"first_name": None}):
            with self.subTest(payload=payload):
                self.assertEqual(
                    self.client.patch(self.url, payload, format="json").status_code, 400
                )
        self.assertFalse(self.events().exists())

    def test_anonymous_roleless_and_inactive_accounts(self):
        self.assertEqual(APIClient().get(self.url).status_code, 401)
        self.assertEqual(
            APIClient().patch(self.url, {"first_name": "x"}, format="json").status_code,
            401,
        )
        other_client = self.authenticated_client(self.other)
        self.assertEqual(other_client.get(self.url).status_code, 403)
        self.assertEqual(
            other_client.patch(
                self.url, {"first_name": "x"}, format="json"
            ).status_code,
            403,
        )
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(
            self.client.patch(self.url, {"first_name": "x"}, format="json").status_code,
            401,
        )

    def test_all_staff_roles_can_edit_own_names(self):
        for code in ("PASTOR", "ADMINISTRATOR"):
            with self.subTest(role=code):
                account = User.objects.create_user(
                    email=f"{code.lower()}-profile@example.com",
                    password="Profile-Test!1234",
                )
                UserRole.objects.create(user=account, role=Role.objects.get(code=code))
                response = self.authenticated_client(account).patch(
                    self.url, {"first_name": code}, format="json"
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["id"], str(account.pk))

    def test_audit_failure_rolls_back_name_update(self):
        with patch(
            "apps.accounts.views.profile_view.AuditService.record_event",
            side_effect=RuntimeError("audit failed"),
        ):
            response = self.client.patch(
                self.url, {"first_name": "Changed"}, format="json"
            )
            self.assertEqual(response.status_code, 500)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "Old")

    def test_extended_information_persists_and_audit_hides_values(self):
        payload = {
            "display_name": "  မောင်အောင်  ",
            "phone_number": "+95 9123456789",
            "biography": "Serving the community.\nSecond line.",
        }
        response = self.client.patch(self.url, payload, format="json")
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.display_name, "မောင်အောင်")
        self.assertEqual(self.user.phone_number, payload["phone_number"])
        self.assertEqual(self.user.biography, payload["biography"])
        self.assertEqual(
            self.authenticated_client(self.user).get(self.url).data, response.data
        )
        event = self.events().get()
        self.assertEqual(
            event.after_data["personal_fields_changed"],
            ["display_name", "phone_number", "biography"],
        )
        for field in payload:
            self.assertNotIn(field, event.before_data)
            self.assertNotIn(field, event.after_data)
            self.assertFalse(event.before_data[f"{field}_present"])
            self.assertTrue(event.after_data[f"{field}_present"])

    def test_extended_fields_can_be_cleared_and_no_op_is_not_audited(self):
        payload = {
            "display_name": "Sample",
            "phone_number": "12345",
            "biography": "Intro",
        }
        self.assertEqual(
            self.client.patch(self.url, payload, format="json").status_code, 200
        )
        self.assertEqual(
            self.client.patch(self.url, payload, format="json").status_code, 200
        )
        self.assertEqual(self.events().count(), 1)
        cleared = dict.fromkeys(payload, "")
        response = self.client.patch(self.url, cleared, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual({field: response.data[field] for field in cleared}, cleared)
        self.assertEqual(self.events().count(), 2)

    def test_invalid_extended_values_are_rejected_atomically(self):
        for field, value in (
            ("display_name", "a" * 151),
            ("phone_number", "invalid"),
            ("phone_number", "12"),
            ("phone_number", "1" * 41),
            ("biography", "a" * 501),
            ("biography", None),
        ):
            with self.subTest(field=field, value=value):
                response = self.client.patch(
                    self.url, {"first_name": "Changed", field: value}, format="json"
                )
                self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, "Old")
        self.assertFalse(self.events().exists())

    def test_extended_details_are_isolated_between_staff_accounts(self):
        UserRole.objects.create(user=self.other, role=Role.objects.get(code="PASTOR"))
        self.client.patch(
            self.url, {"phone_number": "12345", "biography": "Private"}, format="json"
        )
        other_client = self.authenticated_client(self.other)
        response = other_client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["phone_number"], "")
        self.assertEqual(response.data["biography"], "")
        self.assertEqual(
            other_client.patch(
                self.url,
                {"user_id": str(self.user.pk), "biography": "Changed"},
                format="json",
            ).status_code,
            400,
        )
        self.user.refresh_from_db()
        self.assertEqual(self.user.biography, "Private")

    def test_extended_change_rolls_back_on_audit_failure(self):
        with patch(
            "apps.accounts.views.profile_view.AuditService.record_event",
            side_effect=RuntimeError("audit failed"),
        ):
            response = self.client.patch(
                self.url,
                {"display_name": "Changed", "phone_number": "12345"},
                format="json",
            )
            self.assertEqual(response.status_code, 500)
        self.user.refresh_from_db()
        self.assertEqual(self.user.display_name, "")
        self.assertEqual(self.user.phone_number, "")
