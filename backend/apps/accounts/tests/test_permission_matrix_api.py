"""Cross-module authorization and zone-scope regression tests."""

from datetime import time, timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User

from apps.attendance.models.attendance_session import AttendanceSession
from apps.attendance.services.attendance_service import AttendanceService

from apps.members.models import Member
from apps.zones.models.zones import Zone, ZoneLeaderAssignment


API = "/api/v1/"

PUBLIC_READS = (
    "public/activities/",
    "public/announcements/",
)

OPERATIONAL_READS = (
    "members/",
    "attendance/sessions/",
    "attendance/reports/",
    "reports/members/summary/",
    "reports/attendance/summary/",
    "zones/",
)

CONTENT_FINANCE_READS = (
    "activities/manage/",
    "announcements/manage/",
    "finance/donations/",
    "finance/fund-transactions/",
    "finance/adjustments/",
    "finance/categories/",
    "finance/reports/summary/",
    "finance/audit-history/",
)

ADMINISTRATION_READS = (
    "administration/summary/",
    "administration/staff/",
    "administration/roles/",
    "administration/audit-logs/",
)

PASTOR_ONLY_READS = ("zone-leaders/eligible/",)

PROTECTED_READS = (
    OPERATIONAL_READS + CONTENT_FINANCE_READS + ADMINISTRATION_READS + PASTOR_ONLY_READS
)


class PermissionMatrixAPITests(TestCase):
    """Verify role boundaries through real API endpoints."""

    @classmethod
    def setUpTestData(cls):
        cls.roles = {
            code: Role.objects.get(code=code)
            for code in (
                "ADMINISTRATOR",
                "PASTOR",
                "ZONE_LEADER",
            )
        }

        cls.admin = cls.create_account(
            "matrix-admin",
            ("ADMINISTRATOR",),
        )

        cls.pastor = cls.create_account(
            "matrix-pastor",
            ("PASTOR",),
        )

        cls.leader = cls.create_account(
            "matrix-leader",
            ("ZONE_LEADER",),
        )

        cls.other_leader = cls.create_account(
            "matrix-other-leader",
            ("ZONE_LEADER",),
        )

        cls.roleless = cls.create_account(
            "matrix-roleless",
            (),
        )

        cls.inactive = cls.create_account(
            "matrix-inactive",
            ("ADMINISTRATOR", "PASTOR", "ZONE_LEADER"),
            is_active=False,
        )

        cls.revoked = cls.create_account(
            "matrix-revoked",
            ("ADMINISTRATOR", "PASTOR", "ZONE_LEADER"),
        )

        UserRole.objects.filter(
            user=cls.revoked,
        ).update(revoked_at=timezone.now())

        cls.multi_role = cls.create_account(
            "matrix-multi-role",
            ("ADMINISTRATOR", "PASTOR"),
        )

        cls.current_zone = Zone.objects.create(
            name="Matrix Current Zone",
        )

        cls.expired_zone = Zone.objects.create(
            name="Matrix Expired Zone",
        )

        cls.future_zone = Zone.objects.create(
            name="Matrix Future Zone",
        )

        now = timezone.now()

        # The requesting leader has one current assignment.
        ZoneLeaderAssignment.objects.create(
            zone=cls.current_zone,
            user=cls.leader,
            assigned_by=cls.pastor,
            effective_from=now - timedelta(days=10),
        )

        # The requesting leader previously served this zone.
        ZoneLeaderAssignment.objects.create(
            zone=cls.expired_zone,
            user=cls.leader,
            assigned_by=cls.pastor,
            effective_from=now - timedelta(days=30),
            effective_to=now - timedelta(days=10),
        )

        # Another leader currently serves the expired zone.
        ZoneLeaderAssignment.objects.create(
            zone=cls.expired_zone,
            user=cls.other_leader,
            assigned_by=cls.pastor,
            effective_from=now - timedelta(days=5),
        )

        # A future assignment must not grant early access.
        ZoneLeaderAssignment.objects.create(
            zone=cls.future_zone,
            user=cls.leader,
            assigned_by=cls.pastor,
            effective_from=now + timedelta(days=10),
        )

        ZoneLeaderAssignment.objects.create(
            zone=cls.future_zone,
            user=cls.other_leader,
            assigned_by=cls.pastor,
            effective_from=now - timedelta(days=5),
        )

        cls.current_member = Member.objects.create(
            zone=cls.current_zone,
            full_name="Visible Matrix Member",
            created_by=cls.pastor,
        )

        cls.expired_member = Member.objects.create(
            zone=cls.expired_zone,
            full_name="Expired Matrix Member",
            created_by=cls.pastor,
        )

        cls.future_member = Member.objects.create(
            zone=cls.future_zone,
            full_name="Future Matrix Member",
            created_by=cls.pastor,
        )

        cls.current_session = AttendanceService.create_session(
            actor=cls.pastor,
            date=timezone.localdate(),
            start_time=time(9, 0),
            scope=AttendanceSession.Scope.ZONE,
            zone=cls.current_zone,
        )

        cls.expired_session = AttendanceService.create_session(
            actor=cls.pastor,
            date=timezone.localdate(),
            start_time=time(10, 0),
            scope=AttendanceSession.Scope.ZONE,
            zone=cls.expired_zone,
        )

        cls.future_session = AttendanceService.create_session(
            actor=cls.pastor,
            date=timezone.localdate(),
            start_time=time(11, 0),
            scope=AttendanceSession.Scope.ZONE,
            zone=cls.future_zone,
        )

    @classmethod
    def create_account(
        cls,
        name,
        role_codes,
        is_active=True,
    ):
        account = User.objects.create_user(
            email=f"{name}@example.com",
            password="Matrix-Testing!4826",
            is_active=is_active,
        )

        for code in role_codes:
            UserRole.objects.create(
                user=account,
                role=cls.roles[code],
            )

        return account

    def setUp(self):
        self.client = APIClient()

    def authenticate(self, account):
        self.client.force_authenticate(user=account)

    def assert_read_access(
        self,
        account,
        paths,
        expected_status,
    ):
        self.authenticate(account)

        for path in paths:
            with self.subTest(
                account=getattr(account, "email", "anonymous"),
                path=path,
            ):
                response = self.client.get(API + path)

                self.assertEqual(
                    response.status_code,
                    expected_status,
                    msg=(
                        f"Unexpected response from {path}: " f"{response.status_code}"
                    ),
                )

    def get_success(self, path):
        response = self.client.get(API + path)

        self.assertEqual(
            response.status_code,
            200,
            msg=f"Expected successful GET: {path}",
        )

        return response

    # -------------------------------------------------------
    # Actor-level access
    # -------------------------------------------------------

    def test_public_access(self):
        self.assert_read_access(
            None,
            PUBLIC_READS,
            200,
        )

        self.assert_read_access(
            None,
            PROTECTED_READS,
            401,
        )

    def test_administrator_access_boundaries(self):
        self.assert_read_access(
            self.admin,
            PUBLIC_READS + CONTENT_FINANCE_READS + ADMINISTRATION_READS,
            200,
        )

        self.assert_read_access(
            self.admin,
            OPERATIONAL_READS + PASTOR_ONLY_READS,
            403,
        )

    def test_pastor_access_boundaries(self):
        self.assert_read_access(
            self.pastor,
            PUBLIC_READS
            + OPERATIONAL_READS
            + CONTENT_FINANCE_READS
            + PASTOR_ONLY_READS,
            200,
        )

        self.assert_read_access(
            self.pastor,
            ADMINISTRATION_READS,
            403,
        )

    def test_zone_leader_access_boundaries(self):
        self.assert_read_access(
            self.leader,
            PUBLIC_READS + OPERATIONAL_READS,
            200,
        )

        self.assert_read_access(
            self.leader,
            CONTENT_FINANCE_READS + ADMINISTRATION_READS + PASTOR_ONLY_READS,
            403,
        )

    def test_roleless_account_denied_protected_access(self):
        self.assert_read_access(
            self.roleless,
            PROTECTED_READS,
            403,
        )

    def test_inactive_account_denied_protected_access(self):
        self.assert_read_access(
            self.inactive,
            PROTECTED_READS,
            403,
        )

    def test_revoked_roles_do_not_grant_access(self):
        self.assert_read_access(
            self.revoked,
            PROTECTED_READS,
            403,
        )

    def test_multiple_active_roles_grant_combined_access(self):
        self.assert_read_access(
            self.multi_role,
            PUBLIC_READS + PROTECTED_READS,
            200,
        )

    # -------------------------------------------------------
    # Mutation authorization
    # -------------------------------------------------------

    def test_unauthorized_mutations_are_rejected(self):
        cases = (
            (
                self.admin,
                "post",
                "members/",
            ),
            (
                self.admin,
                "post",
                "attendance/sessions/",
            ),
            (
                self.admin,
                "post",
                "zones/",
            ),
            (
                self.leader,
                "post",
                "zones/",
            ),
            (
                self.leader,
                "post",
                f"members/{self.current_member.id}/transfer/",
            ),
            (
                self.leader,
                "post",
                "finance/donations/",
            ),
            (
                self.leader,
                "post",
                "finance/fund-transactions/",
            ),
            (
                self.leader,
                "post",
                "activities/",
            ),
            (
                self.leader,
                "post",
                "announcements/",
            ),
            (
                self.pastor,
                "post",
                "administration/staff/",
            ),
            (
                self.pastor,
                "patch",
                f"administration/staff/{self.leader.id}/status/",
            ),
            (
                self.leader,
                "post",
                f"administration/staff/{self.leader.id}/roles/",
            ),
        )

        for account, method, path in cases:
            with self.subTest(
                account=account.email,
                method=method,
                path=path,
            ):
                self.authenticate(account)

                response = getattr(
                    self.client,
                    method,
                )(
                    API + path,
                    {},
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    403,
                )

    # -------------------------------------------------------
    # Historical and future zone assignment boundaries
    # -------------------------------------------------------

    def test_zone_access_requires_current_assignment(self):
        self.authenticate(self.leader)

        response = self.get_success("zones/")

        returned_ids = {str(item["id"]) for item in response.data}

        self.assertEqual(
            returned_ids,
            {str(self.current_zone.id)},
        )

        self.get_success(f"zones/{self.current_zone.id}/")

        for zone in (self.expired_zone, self.future_zone):
            with self.subTest(zone=zone.name):
                response = self.client.get(API + f"zones/{zone.id}/")

                self.assertEqual(
                    response.status_code,
                    404,
                )

    def test_member_access_requires_current_assignment(self):
        self.authenticate(self.leader)

        response = self.get_success("members/")

        returned_ids = {str(item["id"]) for item in response.data["results"]}

        self.assertEqual(
            returned_ids,
            {str(self.current_member.id)},
        )

        self.get_success(f"members/{self.current_member.id}/")

        for member in (self.expired_member, self.future_member):
            with self.subTest(member=member.full_name):
                response = self.client.get(API + f"members/{member.id}/")

                self.assertEqual(
                    response.status_code,
                    404,
                )

        summary = self.get_success("reports/members/summary/")

        self.assertEqual(summary.data["total"], 1)

        exported = self.get_success("reports/members/export/")

        content = exported.content.decode("utf-8-sig")

        self.assertIn(
            self.current_member.full_name,
            content,
        )

        self.assertNotIn(
            self.expired_member.full_name,
            content,
        )

        self.assertNotIn(
            self.future_member.full_name,
            content,
        )

    def test_attendance_access_requires_current_assignment(self):
        self.authenticate(self.leader)

        response = self.get_success("attendance/sessions/")

        returned_ids = {str(item["id"]) for item in response.data}

        self.assertEqual(
            returned_ids,
            {str(self.current_session.id)},
        )

        self.get_success(f"attendance/sessions/{self.current_session.id}/")

        for session in (
            self.expired_session,
            self.future_session,
        ):
            with self.subTest(session=session.id):
                response = self.client.get(API + f"attendance/sessions/{session.id}/")

                self.assertEqual(
                    response.status_code,
                    404,
                )

        report = self.get_success("attendance/reports/")

        reported_ids = {str(item["session_id"]) for item in report.data["results"]}

        self.assertEqual(
            reported_ids,
            {str(self.current_session.id)},
        )

        summary = self.get_success("reports/attendance/summary/")

        self.assertEqual(
            summary.data["session_count"],
            1,
        )
