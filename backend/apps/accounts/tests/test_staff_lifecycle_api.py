from datetime import timedelta
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole

from apps.accounts.services.staff_lifecycle_service import (
    StaffLifecycleService,
)

from apps.audit.models.audit_log import AuditLog
from apps.tcc.models.refresh_token import RefreshToken

from common.jwt.jwt_backend import JWTBackend


STAFF_URL = "/api/v1/administration/staff/"
PREFERENCES_URL = "/api/v1/auth/preferences/"

TEST_PASSWORD = "Church-Lifecycle!4826"


class StaffLifecycleAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.User = get_user_model()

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

        self.client.force_authenticate(
            user=self.admin,
        )

    def create_account(self, email, role):
        account = self.User.objects.create_user(
            email=email,
            password=TEST_PASSWORD,
        )

        UserRole.objects.create(
            user=account,
            role=Role.objects.get(code=role),
        )

        return account

    def create_session(self, account):
        return RefreshToken.objects.create(
            user=account,
            jti=str(uuid4()),
            session_id=uuid4(),
            expires_at=(timezone.now() + timedelta(days=1)),
        )

    def status_url(self, account):
        return f"{STAFF_URL}{account.pk}/status/"

    def roles_url(self, account):
        return f"{STAFF_URL}{account.pk}/roles/"

    def change_status(self, account, is_active):
        return self.client.patch(
            self.status_url(account),
            {"is_active": is_active},
            format="json",
        )

    def change_role(self, account, role, action):
        return self.client.post(
            self.roles_url(account),
            {
                "action": action,
                "role": role,
            },
            format="json",
        )

    def test_deactivation_revokes_sessions_and_audits(self):
        session = self.create_session(self.leader)

        response = self.change_status(
            self.leader,
            False,
        )

        self.assertEqual(response.status_code, 200)

        self.leader.refresh_from_db()
        session.refresh_from_db()

        self.assertFalse(self.leader.is_active)
        self.assertIsNotNone(session.revoked_at)

        event = AuditLog.objects.get(
            entity_type="User",
            entity_id=self.leader.pk,
            actor=self.admin,
            action="UPDATE",
        )

        self.assertEqual(
            event.before_data,
            {"is_active": True},
        )

        self.assertEqual(
            event.after_data,
            {"is_active": False},
        )

    def test_reactivation_does_not_restore_revoked_sessions(self):
        session = self.create_session(self.leader)

        self.assertEqual(
            self.change_status(
                self.leader,
                False,
            ).status_code,
            200,
        )

        self.assertEqual(
            self.change_status(
                self.leader,
                True,
            ).status_code,
            200,
        )

        self.leader.refresh_from_db()
        session.refresh_from_db()

        self.assertTrue(self.leader.is_active)
        self.assertIsNotNone(session.revoked_at)

    def test_account_without_roles_cannot_be_activated(self):
        self.leader.is_active = False

        self.leader.save(
            update_fields=["is_active"],
        )

        self.leader.role_assignments.update(
            revoked_at=timezone.now(),
        )

        response = self.change_status(
            self.leader,
            True,
        )

        self.assertEqual(response.status_code, 400)

        self.leader.refresh_from_db()

        self.assertFalse(self.leader.is_active)

    def test_administrator_cannot_change_own_status_or_roles(self):
        self.assertEqual(
            self.change_status(
                self.admin,
                False,
            ).status_code,
            403,
        )

        self.assertEqual(
            self.change_role(
                self.admin,
                "PASTOR",
                "assign",
            ).status_code,
            403,
        )

        self.assertEqual(
            self.change_role(
                self.admin,
                "ADMINISTRATOR",
                "revoke",
            ).status_code,
            403,
        )

        self.admin.refresh_from_db()

        self.assertTrue(self.admin.is_active)

        self.assertTrue(
            self.admin.role_assignments.filter(
                role__code="ADMINISTRATOR",
                revoked_at__isnull=True,
            ).exists()
        )

    def test_assign_role_revokes_sessions_and_audits(self):
        session = self.create_session(self.leader)

        response = self.change_role(
            self.leader,
            "PASTOR",
            "assign",
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            set(response.data["roles"]),
            {"PASTOR", "ZONE_LEADER"},
        )

        self.assertTrue(
            self.leader.role_assignments.filter(
                role__code="PASTOR",
                assigned_by=self.admin,
                revoked_at__isnull=True,
            ).exists()
        )

        session.refresh_from_db()

        self.assertIsNotNone(session.revoked_at)

        event = AuditLog.objects.get(
            entity_type="User",
            entity_id=self.leader.pk,
            action="ROLE_CHANGE",
        )

        self.assertEqual(
            event.before_data["roles"],
            ["ZONE_LEADER"],
        )

        self.assertEqual(
            event.after_data["roles"],
            ["PASTOR", "ZONE_LEADER"],
        )

    def test_revoke_role_preserves_assignment_history(self):
        assignment = UserRole.objects.create(
            user=self.leader,
            role=Role.objects.get(code="PASTOR"),
            assigned_by=self.admin,
        )

        session = self.create_session(self.leader)

        response = self.change_role(
            self.leader,
            "PASTOR",
            "revoke",
        )

        self.assertEqual(response.status_code, 200)

        assignment.refresh_from_db()
        session.refresh_from_db()

        self.assertIsNotNone(assignment.revoked_at)
        self.assertIsNotNone(session.revoked_at)

        self.assertEqual(
            response.data["roles"],
            ["ZONE_LEADER"],
        )

        self.assertTrue(
            AuditLog.objects.filter(
                entity_type="User",
                entity_id=self.leader.pk,
                action="ROLE_CHANGE",
                actor=self.admin,
            ).exists()
        )

    def test_reassigning_revoked_role_creates_new_record(self):
        role = Role.objects.get(code="PASTOR")

        old_assignment = UserRole.objects.create(
            user=self.leader,
            role=role,
            revoked_at=timezone.now(),
        )

        response = self.change_role(
            self.leader,
            "PASTOR",
            "assign",
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            UserRole.objects.filter(
                user=self.leader,
                role=role,
            ).count(),
            2,
        )

        old_assignment.refresh_from_db()

        self.assertIsNotNone(old_assignment.revoked_at)

    def test_duplicate_assignment_is_idempotent(self):
        session = self.create_session(self.leader)

        response = self.change_role(
            self.leader,
            "ZONE_LEADER",
            "assign",
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            self.leader.role_assignments.filter(
                role__code="ZONE_LEADER",
                revoked_at__isnull=True,
            ).count(),
            1,
        )

        self.assertFalse(
            AuditLog.objects.filter(
                entity_id=self.leader.pk,
                action="ROLE_CHANGE",
            ).exists()
        )

        session.refresh_from_db()

        self.assertIsNone(session.revoked_at)

    def test_final_role_cannot_be_revoked_while_active(self):
        response = self.change_role(
            self.leader,
            "ZONE_LEADER",
            "revoke",
        )

        self.assertEqual(response.status_code, 400)

        self.assertTrue(
            self.leader.role_assignments.filter(
                role__code="ZONE_LEADER",
                revoked_at__isnull=True,
            ).exists()
        )

        self.assertEqual(
            self.change_status(
                self.leader,
                False,
            ).status_code,
            200,
        )

        self.assertEqual(
            self.change_role(
                self.leader,
                "ZONE_LEADER",
                "revoke",
            ).status_code,
            200,
        )

    def test_role_history_includes_revoked_assignments(self):
        UserRole.objects.create(
            user=self.leader,
            role=Role.objects.get(code="PASTOR"),
            assigned_by=self.admin,
            revoked_at=timezone.now(),
        )

        response = self.client.get(self.roles_url(self.leader))

        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data["count"], 2)

        self.assertEqual(
            response["Cache-Control"],
            "no-store",
        )

        history = response.data["results"]

        revoked = next(item for item in history if item["role"] == "PASTOR")

        self.assertIsNotNone(revoked["revoked_at"])

    def test_other_roles_cannot_manage_accounts(self):
        for account in (self.pastor, self.leader):
            self.client.force_authenticate(
                user=account,
            )

            self.assertEqual(
                self.change_status(
                    self.admin,
                    False,
                ).status_code,
                403,
            )

            self.assertEqual(
                self.change_role(
                    self.admin,
                    "PASTOR",
                    "assign",
                ).status_code,
                403,
            )

            self.assertEqual(
                self.client.get(self.roles_url(self.admin)).status_code,
                403,
            )

    def test_invalid_role_and_unknown_fields_are_rejected(self):
        response = self.change_role(
            self.leader,
            "SUPERUSER",
            "assign",
        )

        self.assertEqual(response.status_code, 400)

        response = self.client.patch(
            self.status_url(self.leader),
            {
                "is_active": False,
                "roles": ["ADMINISTRATOR"],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.leader.refresh_from_db()

        self.assertTrue(self.leader.is_active)

    def test_status_change_rolls_back_if_audit_fails(self):
        session = self.create_session(self.leader)

        with patch(
            "apps.accounts.services.staff_lifecycle_service."
            "AuditService.record_event",
            side_effect=RuntimeError("Audit failure"),
        ):
            with self.assertRaises(RuntimeError):
                StaffLifecycleService.set_active(
                    actor=self.admin,
                    account_id=self.leader.pk,
                    is_active=False,
                )

        self.leader.refresh_from_db()
        session.refresh_from_db()

        self.assertTrue(self.leader.is_active)
        self.assertIsNone(session.revoked_at)

    def test_old_jwt_session_remains_invalid_after_reactivation(self):
        backend = JWTBackend.get_instance()

        tokens = backend.create_tokens_sync(
            user_id=str(self.leader.pk),
        )

        self.assertTrue(
            backend.is_session_active_sync(
                user_id=str(self.leader.pk),
                session_id=tokens["session_id"],
            )
        )

        self.assertEqual(
            self.change_status(
                self.leader,
                False,
            ).status_code,
            200,
        )

        self.assertEqual(
            self.change_status(
                self.leader,
                True,
            ).status_code,
            200,
        )

        self.assertFalse(
            backend.is_session_active_sync(
                user_id=str(self.leader.pk),
                session_id=tokens["session_id"],
            )
        )

        with self.assertRaises(ValueError):
            backend.refresh_tokens_sync(
                refresh_token=tokens["refresh_token"],
            )

        jwt_client = APIClient()

        jwt_client.credentials(
            HTTP_AUTHORIZATION=(f"Bearer {tokens['access_token']}"),
        )

        response = jwt_client.get(
            PREFERENCES_URL,
        )

        self.assertIn(
            response.status_code,
            (401, 403),
        )

        fresh_tokens = backend.create_tokens_sync(
            user_id=str(self.leader.pk),
        )

        jwt_client.credentials(
            HTTP_AUTHORIZATION=(f"Bearer {fresh_tokens['access_token']}"),
        )

        self.assertEqual(
            jwt_client.get(PREFERENCES_URL).status_code,
            200,
        )
