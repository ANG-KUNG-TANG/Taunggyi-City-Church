from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.services.staff_management_service import (
    StaffManagementService,
)

from apps.audit.models.audit_log import AuditLog


STAFF_URL = "/api/v1/administration/staff/"
ROLES_URL = "/api/v1/administration/roles/"

TEST_PASSWORD = "Church-Testing!4826"


class StaffManagementAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.User = get_user_model()

        self.admin = self.create_account(
            "administrator@example.com",
            "ADMINISTRATOR",
        )

        self.pastor = self.create_account(
            "pastor@example.com",
            "PASTOR",
        )

        self.leader = self.create_account(
            "leader@example.com",
            "ZONE_LEADER",
        )

    def create_account(self, email, role_code):
        account = self.User.objects.create_user(
            email=email,
            password=TEST_PASSWORD,
        )

        UserRole.objects.create(
            user=account,
            role=Role.objects.get(code=role_code),
        )

        return account

    def create_payload(self):
        return {
            "email": "new.staff@example.com",
            "first_name": "New",
            "last_name": "Staff",
            "password": TEST_PASSWORD,
            "roles": ["ZONE_LEADER"],
        }

    def authenticate_admin(self):
        self.client.force_authenticate(user=self.admin)

    def test_admin_can_list_accounts(self):
        self.authenticate_admin()

        response = self.client.get(STAFF_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 3)

        self.assertEqual(
            response["Cache-Control"],
            "no-store",
        )

        for item in response.data["results"]:
            self.assertNotIn("password", item)
            self.assertNotIn("jwt_refresh_tokens", item)

    def test_search_and_status_filter(self):
        self.authenticate_admin()

        self.leader.is_active = False
        self.leader.save(update_fields=["is_active"])

        response = self.client.get(
            STAFF_URL,
            {
                "search": "leader",
                "status": "inactive",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)

        self.assertEqual(
            response.data["results"][0]["email"],
            self.leader.email,
        )

    def test_admin_can_create_account_and_initial_roles(self):
        self.authenticate_admin()

        payload = self.create_payload()
        payload["roles"] = ["PASTOR", "ZONE_LEADER"]

        response = self.client.post(
            STAFF_URL,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        account = self.User.objects.get(
            email=payload["email"],
        )

        self.assertTrue(account.check_password(TEST_PASSWORD))

        self.assertNotEqual(
            account.password,
            TEST_PASSWORD,
        )

        self.assertEqual(
            set(response.data["roles"]),
            {"PASTOR", "ZONE_LEADER"},
        )

        self.assertNotIn("password", response.data)

        self.assertEqual(
            account.role_assignments.filter(
                assigned_by=self.admin,
                revoked_at__isnull=True,
            ).count(),
            2,
        )

        events = AuditLog.objects.filter(
            entity_type="User",
            entity_id=account.pk,
            actor=self.admin,
        )

        self.assertEqual(events.count(), 2)

        self.assertTrue(events.filter(action="CREATE").exists())

        self.assertTrue(events.filter(action="ROLE_CHANGE").exists())

        for event in events:
            self.assertNotIn(
                TEST_PASSWORD,
                str(event.after_data),
            )

            self.assertNotIn(
                account.password,
                str(event.after_data),
            )

    def test_duplicate_email_is_rejected_case_insensitively(self):
        self.authenticate_admin()

        payload = self.create_payload()
        payload["email"] = self.admin.email.upper()

        response = self.client.post(
            STAFF_URL,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.assertEqual(
            self.User.objects.filter(
                email__iexact=self.admin.email,
            ).count(),
            1,
        )

    def test_short_password_is_rejected(self):
        self.authenticate_admin()

        payload = self.create_payload()
        payload["password"] = "123"

        response = self.client.post(
            STAFF_URL,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.assertFalse(
            self.User.objects.filter(
                email=payload["email"],
            ).exists()
        )

    def test_invalid_or_duplicate_roles_are_rejected(self):
        self.authenticate_admin()

        for roles in (
            [],
            ["SUPERUSER"],
            ["PASTOR", "PASTOR"],
        ):
            with self.subTest(roles=roles):
                payload = self.create_payload()
                payload["roles"] = roles

                response = self.client.post(
                    STAFF_URL,
                    payload,
                    format="json",
                )

                self.assertEqual(response.status_code, 400)

    def test_staff_detail_and_name_update_are_audited(self):
        self.authenticate_admin()

        url = f"{STAFF_URL}{self.leader.pk}/"

        response = self.client.get(url)

        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password", response.data)

        response = self.client.patch(
            url,
            {
                "first_name": "Updated",
                "last_name": "Leader",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.leader.refresh_from_db()

        self.assertEqual(self.leader.first_name, "Updated")
        self.assertEqual(self.leader.last_name, "Leader")

        self.assertTrue(
            AuditLog.objects.filter(
                actor=self.admin,
                entity_type="User",
                entity_id=self.leader.pk,
                action="UPDATE",
            ).exists()
        )

    def test_protected_fields_cannot_be_changed_via_name_edit(self):
        self.authenticate_admin()

        url = f"{STAFF_URL}{self.leader.pk}/"

        for payload in (
            {"is_active": False},
            {"roles": ["ADMINISTRATOR"]},
            {"password": "Replacement-Password!123"},
            {"email": "changed@example.com"},
        ):
            with self.subTest(payload=payload):
                response = self.client.patch(
                    url,
                    payload,
                    format="json",
                )

                self.assertEqual(response.status_code, 400)

        self.leader.refresh_from_db()

        self.assertTrue(self.leader.is_active)
        self.assertEqual(
            self.leader.email,
            "leader@example.com",
        )

    def test_admin_can_list_supported_roles(self):
        self.authenticate_admin()

        response = self.client.get(ROLES_URL)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            {item["code"] for item in response.data},
            {"ADMINISTRATOR", "PASTOR", "ZONE_LEADER"},
        )

    def test_other_roles_cannot_read_or_modify_staff(self):
        for account in (self.pastor, self.leader):
            self.client.force_authenticate(user=account)

            url = f"{STAFF_URL}{self.admin.pk}/"

            self.assertEqual(
                self.client.get(STAFF_URL).status_code,
                403,
            )

            self.assertEqual(
                self.client.get(ROLES_URL).status_code,
                403,
            )

            self.assertEqual(
                self.client.get(url).status_code,
                403,
            )

            self.assertEqual(
                self.client.post(
                    STAFF_URL,
                    self.create_payload(),
                    format="json",
                ).status_code,
                403,
            )

            self.assertEqual(
                self.client.patch(
                    url,
                    {"first_name": "Unauthorized"},
                    format="json",
                ).status_code,
                403,
            )

    def test_anonymous_inactive_and_revoked_accounts_are_denied(self):
        self.assertIn(
            self.client.get(STAFF_URL).status_code,
            (401, 403),
        )

        self.admin.is_active = False
        self.admin.save(update_fields=["is_active"])

        self.authenticate_admin()

        self.assertEqual(
            self.client.get(STAFF_URL).status_code,
            403,
        )

        self.admin.is_active = True
        self.admin.save(update_fields=["is_active"])

        assignment = self.admin.role_assignments.get(
            role__code="ADMINISTRATOR",
        )

        assignment.revoked_at = timezone.now()
        assignment.save(update_fields=["revoked_at"])

        self.assertEqual(
            self.client.get(STAFF_URL).status_code,
            403,
        )

    def test_missing_account_returns_404(self):
        self.authenticate_admin()

        response = self.client.get(f"{STAFF_URL}{uuid4()}/")

        self.assertEqual(response.status_code, 404)

    def test_account_creation_rolls_back_if_audit_fails(self):
        payload = self.create_payload()

        with patch(
            "apps.accounts.services.staff_management_service."
            "AuditService.record_event",
            side_effect=RuntimeError("Audit failure"),
        ):
            with self.assertRaises(RuntimeError):
                StaffManagementService.create_account(
                    actor=self.admin,
                    **payload,
                )

        self.assertFalse(
            self.User.objects.filter(
                email=payload["email"],
            ).exists()
        )

    def test_hard_deletion_is_not_supported(self):
        self.authenticate_admin()

        response = self.client.delete(f"{STAFF_URL}{self.leader.pk}/")

        self.assertEqual(response.status_code, 405)

        self.assertTrue(
            self.User.objects.filter(
                pk=self.leader.pk,
            ).exists()
        )
