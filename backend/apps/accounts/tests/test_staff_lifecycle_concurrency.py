from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import (
    close_old_connections,
    connection,
    connections,
    transaction,
)
from django.test import (
    TransactionTestCase,
    skipUnlessDBFeature,
)

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.services.staff_lifecycle_service import (
    StaffLifecycleService,
)
from apps.tcc.models.refresh_token import RefreshToken

from common.jwt.jwt_backend import JWTBackend


@skipUnlessDBFeature("has_select_for_update")
class StaffLifecycleConcurrencyTests(TransactionTestCase):
    """Verify session revocation during concurrent account operations."""

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("These tests require PostgreSQL.")

        User = get_user_model()

        # TransactionTestCase may flush seeded role records.
        administrator_role, _ = Role.objects.get_or_create(
            code="ADMINISTRATOR",
            defaults={"name": "Administrator"},
        )

        pastor_role, _ = Role.objects.get_or_create(
            code="PASTOR",
            defaults={"name": "Pastor"},
        )

        leader_role, _ = Role.objects.get_or_create(
            code="ZONE_LEADER",
            defaults={"name": "Zone Leader"},
        )

        self.admin = User.objects.create_user(
            email="concurrency-admin@example.com",
            password="Concurrency-Test!4826",
        )

        self.staff = User.objects.create_user(
            email="concurrency-staff@example.com",
            password="Concurrency-Test!4826",
        )

        UserRole.objects.create(
            user=self.admin,
            role=administrator_role,
        )

        UserRole.objects.create(
            user=self.staff,
            role=pastor_role,
            assigned_by=self.admin,
        )

        UserRole.objects.create(
            user=self.staff,
            role=leader_role,
            assigned_by=self.admin,
        )

        self.backend = JWTBackend.get_instance()

        self.tokens = self.backend.create_tokens_sync(
            user_id=str(self.staff.pk),
        )

        self.session_id = self.tokens["session_id"]
        self.refresh_token = self.tokens["refresh_token"]

    def rotate(self):
        try:
            result = self.backend.refresh_tokens_sync(
                refresh_token=self.refresh_token,
            )

            return "success", result

        except ValueError as exc:
            return "rejected", str(exc)

    def logout(self):
        self.backend.revoke_session_sync(
            user_id=str(self.staff.pk),
            session_id=self.session_id,
        )

    def deactivate(self):
        StaffLifecycleService.set_active(
            actor=self.admin,
            account_id=self.staff.pk,
            is_active=False,
        )

    def revoke_pastor_role(self):
        StaffLifecycleService.change_role(
            actor=self.admin,
            account_id=self.staff.pk,
            role="PASTOR",
            action="revoke",
        )

    def run_ordered(self, first_operation, second_operation):
        """
        Execute operations on independent database connections.

        The first operation reaches the synchronization barrier
        while its outer transaction still holds database locks.

        The second operation begins after reaching that barrier.
        """
        barrier = Barrier(2)

        def worker(operation, first):
            close_old_connections()

            try:
                with transaction.atomic():
                    with connection.cursor() as cursor:
                        cursor.execute("SET LOCAL lock_timeout = '10s'")
                        cursor.execute("SET LOCAL statement_timeout = '15s'")

                    if first:
                        result = operation()
                        barrier.wait(timeout=15)
                        return result

                    barrier.wait(timeout=15)
                    return operation()

            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            first_future = executor.submit(
                worker,
                first_operation,
                True,
            )

            second_future = executor.submit(
                worker,
                second_operation,
                False,
            )

            first_result = first_future.result(timeout=40)
            second_result = second_future.result(timeout=40)

        return first_result, second_result

    def assert_session_revoked(self):
        records = RefreshToken.objects.filter(
            user_id=self.staff.pk,
            session_id=self.session_id,
        )

        self.assertTrue(records.exists())

        self.assertFalse(
            records.filter(
                revoked_at__isnull=True,
            ).exists(),
            msg="A refresh-token record escaped revocation.",
        )

        self.assertFalse(
            self.backend.is_session_active_sync(
                user_id=str(self.staff.pk),
                session_id=self.session_id,
            )
        )

    def assert_refresh_rejected(self, result):
        status, reason = result

        self.assertEqual(status, "rejected")
        self.assertIn("revoked", reason.lower())

    def assert_rotated_token_revoked(self, result):
        status, tokens = result

        self.assertEqual(status, "success")

        self.assertEqual(
            tokens["session_id"],
            self.session_id,
        )

        self.assertNotEqual(
            tokens["refresh_token"],
            self.refresh_token,
        )

        self.assert_session_revoked()

        with self.assertRaises(ValueError):
            self.backend.refresh_tokens_sync(
                refresh_token=tokens["refresh_token"],
            )

    # ---------------------------------------------------------
    # Logout versus token refresh
    # ---------------------------------------------------------

    def test_logout_before_refresh(self):
        _, refresh_result = self.run_ordered(
            self.logout,
            self.rotate,
        )

        self.assert_refresh_rejected(refresh_result)
        self.assert_session_revoked()

    def test_refresh_before_logout(self):
        refresh_result, _ = self.run_ordered(
            self.rotate,
            self.logout,
        )

        self.assert_rotated_token_revoked(refresh_result)

    # ---------------------------------------------------------
    # Account deactivation versus token refresh
    # ---------------------------------------------------------

    def test_deactivation_before_refresh(self):
        _, refresh_result = self.run_ordered(
            self.deactivate,
            self.rotate,
        )

        self.assert_refresh_rejected(refresh_result)
        self.assert_session_revoked()

        self.staff.refresh_from_db()

        self.assertFalse(self.staff.is_active)

    def test_refresh_before_deactivation(self):
        refresh_result, _ = self.run_ordered(
            self.rotate,
            self.deactivate,
        )

        self.assert_rotated_token_revoked(refresh_result)

        self.staff.refresh_from_db()

        self.assertFalse(self.staff.is_active)

        with self.assertRaises(ValueError):
            self.backend.create_tokens_sync(
                user_id=str(self.staff.pk),
            )

    # ---------------------------------------------------------
    # Role revocation versus token refresh
    # ---------------------------------------------------------

    def test_role_revocation_before_refresh(self):
        _, refresh_result = self.run_ordered(
            self.revoke_pastor_role,
            self.rotate,
        )

        self.assert_refresh_rejected(refresh_result)
        self.assert_session_revoked()

        self.assert_pastor_role_revoked()

    def test_refresh_before_role_revocation(self):
        refresh_result, _ = self.run_ordered(
            self.rotate,
            self.revoke_pastor_role,
        )

        self.assert_rotated_token_revoked(refresh_result)
        self.assert_pastor_role_revoked()

        fresh_tokens = self.backend.create_tokens_sync(
            user_id=str(self.staff.pk),
        )

        self.assertEqual(
            fresh_tokens["user"]["roles"],
            ["ZONE_LEADER"],
        )

    def assert_pastor_role_revoked(self):
        self.assertFalse(
            self.staff.role_assignments.filter(
                role__code="PASTOR",
                revoked_at__isnull=True,
            ).exists()
        )

        self.assertTrue(
            self.staff.role_assignments.filter(
                role__code="PASTOR",
                revoked_at__isnull=False,
            ).exists()
        )

        self.assertTrue(
            self.staff.role_assignments.filter(
                role__code="ZONE_LEADER",
                revoked_at__isnull=True,
            ).exists()
        )
