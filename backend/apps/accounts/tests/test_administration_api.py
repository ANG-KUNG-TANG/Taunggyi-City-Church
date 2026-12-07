from uuid import uuid4

from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog


SUMMARY_URL = "/api/v1/administration/summary/"
AUDIT_URL = "/api/v1/administration/audit-logs/"


class AdministrationAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin = self.create_account(
            "admin@example.com",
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

        self.event = AuditLog.objects.create(
            actor=self.pastor,
            entity_type="Member",
            entity_id=uuid4(),
            action=AuditLog.Action.UPDATE,
            before_data={"full_name": "Private member"},
            after_data={"phone": "Private phone"},
        )

    def create_account(self, email, role_code):
        user = User.objects.create_user(
            email=email,
            password="test-password",
        )

        UserRole.objects.create(
            user=user,
            role=Role.objects.get(code=role_code),
        )

        return user

    def test_admin_can_view_system_summary(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get(SUMMARY_URL)

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.data["staff"]["total"],
            User.objects.count(),
        )

        self.assertIn(
            "ADMINISTRATOR",
            response.data["roles"],
        )

        self.assertEqual(
            response.data["audit_events"],
            AuditLog.objects.count(),
        )

        self.assertEqual(
            response.data["system"]["api_version"],
            "v1",
        )

    def test_admin_can_view_redacted_audit_metadata(self):
        self.client.force_authenticate(user=self.admin)

        response = self.client.get(AUDIT_URL)

        self.assertEqual(response.status_code, 200)

        event = next(
            item
            for item in response.data["results"]
            if str(item["id"]) == str(self.event.id)
        )

        self.assertEqual(event["action"], "UPDATE")

        self.assertNotIn("before_data", event)
        self.assertNotIn("after_data", event)

        self.assertNotContains(response, "Private member")
        self.assertNotContains(response, "Private phone")

    def test_pastor_cannot_access_administration(self):
        self.client.force_authenticate(user=self.pastor)

        for url in (SUMMARY_URL, AUDIT_URL):
            self.assertEqual(
                self.client.get(url).status_code,
                403,
            )

    def test_zone_leader_cannot_access_administration(self):
        self.client.force_authenticate(user=self.leader)

        for url in (SUMMARY_URL, AUDIT_URL):
            self.assertEqual(
                self.client.get(url).status_code,
                403,
            )

    def test_anonymous_user_is_denied(self):
        for url in (SUMMARY_URL, AUDIT_URL):
            self.assertIn(
                self.client.get(url).status_code,
                (401, 403),
            )

    def test_revoked_administrator_is_denied(self):
        assignment = self.admin.role_assignments.get(
            role__code="ADMINISTRATOR",
        )

        assignment.revoked_at = assignment.assigned_at
        assignment.save(update_fields=["revoked_at"])

        self.client.force_authenticate(user=self.admin)

        for url in (SUMMARY_URL, AUDIT_URL):
            self.assertEqual(
                self.client.get(url).status_code,
                403,
            )

    def test_inactive_administrator_is_denied(self):
        self.admin.is_active = False
        self.admin.save(update_fields=["is_active"])

        self.client.force_authenticate(user=self.admin)

        for url in (SUMMARY_URL, AUDIT_URL):
            self.assertEqual(
                self.client.get(url).status_code,
                403,
            )

    def test_audit_logs_are_read_only(self):
        self.client.force_authenticate(user=self.admin)

        for method in ("post", "patch", "delete"):
            response = getattr(self.client, method)(AUDIT_URL)

            self.assertEqual(response.status_code, 405)

        self.assertTrue(
            AuditLog.objects.filter(
                pk=self.event.pk,
            ).exists()
        )
