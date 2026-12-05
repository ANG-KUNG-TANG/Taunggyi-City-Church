"""API tests for permission-scoped operational reports."""

from datetime import date, time, timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.attendance.models.attendance_session import AttendanceSession
from apps.attendance.models.member_attendance import MemberAttendance
from apps.attendance.services.attendance_service import AttendanceService
from apps.members.models import Member
from apps.zones.models.zones import Zone, ZoneLeaderAssignment


class OperationalReportAPITests(TestCase):
    """Verify report calculations and role-based data boundaries."""

    def setUp(self):
        self.client = APIClient()

        self.pastor = self.create_user("pastor@example.com")
        self.leader = self.create_user("leader@example.com")
        self.other_leader = self.create_user("other-leader@example.com")
        self.administrator = self.create_user("admin@example.com")
        self.ordinary_user = self.create_user("ordinary@example.com")

        self.pastor_role = Role.objects.get(code="PASTOR")
        self.leader_role = Role.objects.get(code="ZONE_LEADER")
        self.administrator_role, _ = Role.objects.get_or_create(
            code="ADMINISTRATOR",
            defaults={"name": "Administrator"},
        )

        self.assign_role(self.pastor, self.pastor_role)
        self.assign_role(self.leader, self.leader_role)
        self.assign_role(self.other_leader, self.leader_role)
        self.assign_role(self.administrator, self.administrator_role)

        self.zone = Zone.objects.create(name="Zone A")
        self.other_zone = Zone.objects.create(name="Zone B")
        self.assign_zone_leader(self.leader, self.zone)
        self.assign_zone_leader(self.other_leader, self.other_zone)

        self.member_summary_url = reverse("report-member-summary")
        self.member_export_url = reverse("report-member-export")
        self.attendance_summary_url = reverse("report-attendance-summary")
        self.attendance_export_url = reverse("report-attendance-export")

    @staticmethod
    def create_user(email):
        return User.objects.create_user(
            email=email,
            password="test-password",
        )

    @staticmethod
    def assign_role(user, role):
        return UserRole.objects.create(user=user, role=role)

    def assign_zone_leader(self, user, zone):
        return ZoneLeaderAssignment.objects.create(
            zone=zone,
            user=user,
            assigned_by=self.pastor,
            effective_from=timezone.now(),
        )

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def create_member(self, name, zone=None, is_active=True):
        return Member.objects.create(
            zone=zone or self.zone,
            full_name=name,
            is_active=is_active,
            created_by=self.pastor,
        )

    def create_session(self, actor, zone=None, session_date=None):
        return AttendanceService.create_session(
            actor=actor,
            date=session_date or date.today(),
            start_time=time(10, 0),
            scope=AttendanceSession.Scope.ZONE,
            zone=zone or self.zone,
        )

    def test_unauthenticated_user_cannot_access_member_report(self):
        response = self.client.get(self.member_summary_url)
        self.assertEqual(response.status_code, 401)

    def test_ordinary_user_cannot_access_operational_reports(self):
        self.authenticate(self.ordinary_user)
        response = self.client.get(self.member_summary_url)
        self.assertEqual(response.status_code, 403)

    def test_administrator_cannot_access_member_report_by_default(self):
        self.authenticate(self.administrator)
        response = self.client.get(self.member_summary_url)
        self.assertEqual(response.status_code, 403)

    def test_pastor_can_view_member_totals_across_all_zones(self):
        self.create_member("Active A", self.zone)
        self.create_member("Inactive A", self.zone, is_active=False)
        self.create_member("Active B", self.other_zone)

        self.authenticate(self.pastor)
        response = self.client.get(self.member_summary_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["total"], 3)
        self.assertEqual(response.data["active"], 2)
        self.assertEqual(response.data["inactive"], 1)
        self.assertEqual(len(response.data["by_zone"]), 2)

    def test_zone_leader_member_report_is_limited_to_assigned_zone(self):
        self.create_member("Assigned Zone Member", self.zone)
        self.create_member("Other Zone Member", self.other_zone)

        self.authenticate(self.leader)
        response = self.client.get(self.member_summary_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["total"], 1)
        self.assertEqual(response.data["active"], 1)
        self.assertEqual(response.data["inactive"], 0)
        self.assertEqual(len(response.data["by_zone"]), 1)
        self.assertEqual(response.data["by_zone"][0]["zone"], "Zone A")

    def test_member_export_excludes_members_from_unassigned_zones(self):
        self.create_member("Visible Member", self.zone)
        self.create_member("Restricted Member", self.other_zone)

        self.authenticate(self.leader)
        response = self.client.get(self.member_export_url)

        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response["Content-Type"])
        csv_content = response.content.decode("utf-8-sig")
        self.assertIn("Visible Member", csv_content)
        self.assertNotIn("Restricted Member", csv_content)

    def test_unauthenticated_user_cannot_access_attendance_report(self):
        response = self.client.get(self.attendance_summary_url)
        self.assertEqual(response.status_code, 401)

    def test_administrator_cannot_access_attendance_report_by_default(self):
        self.authenticate(self.administrator)
        response = self.client.get(self.attendance_summary_url)
        self.assertEqual(response.status_code, 403)

    def test_zone_leader_attendance_summary_is_limited_to_assigned_zone(self):
        self.create_session(self.leader, self.zone)
        self.create_session(self.other_leader, self.other_zone)

        self.authenticate(self.leader)
        response = self.client.get(self.attendance_summary_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["session_count"], 1)
        self.assertIsNone(response.data["start_date"])
        self.assertIsNone(response.data["end_date"])

    def test_pastor_attendance_summary_includes_all_zones(self):
        self.create_session(self.leader, self.zone)
        self.create_session(self.other_leader, self.other_zone)

        self.authenticate(self.pastor)
        response = self.client.get(self.attendance_summary_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["session_count"], 2)

    def test_attendance_summary_calculates_counts_and_rate(self):
        session = self.create_session(self.leader, self.zone)
        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )
        present_member = self.create_member("Present Member")
        absent_member = self.create_member("Absent Member")

        AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=present_member.id,
            status=MemberAttendance.Status.PRESENT,
        )
        AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=absent_member.id,
            status=MemberAttendance.Status.ABSENT,
        )
        AttendanceService.record_visitor_count(
            actor=self.leader,
            session_id=session.id,
            count=7,
        )

        self.authenticate(self.leader)
        response = self.client.get(self.attendance_summary_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["session_count"], 1)
        self.assertEqual(response.data["present_count"], 1)
        self.assertEqual(response.data["absent_count"], 1)
        self.assertEqual(response.data["visitor_count"], 7)
        self.assertEqual(response.data["recorded_members"], 2)
        self.assertEqual(response.data["attendance_rate"], 50.0)

    def test_attendance_summary_filters_by_date(self):
        yesterday = date.today() - timedelta(days=1)
        self.create_session(self.leader, self.zone, session_date=yesterday)
        self.create_session(self.leader, self.zone, session_date=date.today())

        self.authenticate(self.pastor)
        response = self.client.get(
            self.attendance_summary_url,
            {
                "start_date": date.today().isoformat(),
                "end_date": date.today().isoformat(),
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["session_count"], 1)

    def test_attendance_summary_rejects_reversed_date_range(self):
        self.authenticate(self.pastor)
        response = self.client.get(
            self.attendance_summary_url,
            {
                "start_date": date.today().isoformat(),
                "end_date": (date.today() - timedelta(days=1)).isoformat(),
            },
        )
        self.assertEqual(response.status_code, 400)

    def test_attendance_export_excludes_unassigned_zone_sessions(self):
        own_session = self.create_session(self.leader, self.zone)
        restricted_session = self.create_session(
            self.other_leader,
            self.other_zone,
        )

        self.authenticate(self.leader)
        response = self.client.get(self.attendance_export_url)

        self.assertEqual(response.status_code, 200)
        csv_content = response.content.decode("utf-8-sig")
        self.assertIn(str(own_session.id), csv_content)
        self.assertNotIn(str(restricted_session.id), csv_content)
