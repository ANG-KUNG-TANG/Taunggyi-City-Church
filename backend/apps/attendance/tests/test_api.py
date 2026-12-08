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
from apps.attendance.models.visitor_count import VisitorCount
from apps.audit.models.audit_log import AuditLog


class AttendanceSessionAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.pastor = self.create_user("pastor@example.com")
        self.leader = self.create_user("leader@example.com")
        self.other_leader = self.create_user("other-leader@example.com")
        self.ordinary_user = self.create_user("ordinary@example.com")

        self.pastor_role = Role.objects.get(code="PASTOR")
        self.leader_role = Role.objects.get(code="ZONE_LEADER")

        self.assign_role(self.pastor, self.pastor_role)
        self.assign_role(self.leader, self.leader_role)
        self.assign_role(self.other_leader, self.leader_role)

        self.zone = Zone.objects.create(name="Zone A")
        self.other_zone = Zone.objects.create(name="Zone B")

        self.assign_zone_leader(self.leader, self.zone)
        self.assign_zone_leader(self.other_leader, self.other_zone)

        self.list_url = reverse("attendance-session-list-create")

    def create_user(self, email):
        return User.objects.create_user(
            email=email,
            password="test-password",
        )

    def create_member(self, name, zone=None):
        return Member.objects.create(
            zone=zone or self.zone,
            full_name=name,
            created_by=self.pastor,
        )

    def test_zone_leader_can_bulk_record_attendance(self):
        session = self.create_session(self.leader)
        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member_a = self.create_member("Member A")
        member_b = self.create_member("Member B")

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            ),
            {
                "records": [
                    {
                        "member_id": str(member_a.id),
                        "status": MemberAttendance.Status.PRESENT,
                    },
                    {
                        "member_id": str(member_b.id),
                        "status": MemberAttendance.Status.ABSENT,
                    },
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)
        self.assertEqual(MemberAttendance.objects.filter(session=session).count(), 2)

    def test_bulk_attendance_rejects_duplicate_members(self):
        session = self.create_session(self.leader)
        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member = self.create_member("Member A")

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            ),
            {
                "records": [
                    {
                        "member_id": str(member.id),
                        "status": MemberAttendance.Status.PRESENT,
                    },
                    {
                        "member_id": str(member.id),
                        "status": MemberAttendance.Status.ABSENT,
                    },
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(MemberAttendance.objects.filter(session=session).count(), 0)

    def test_bulk_attendance_rolls_back_when_member_is_from_another_zone(self):
        session = self.create_session(self.leader)
        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        valid_member = self.create_member("Valid Member")
        invalid_member = self.create_member(
            "Other Zone Member",
            zone=self.other_zone,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            ),
            {
                "records": [
                    {
                        "member_id": str(valid_member.id),
                        "status": MemberAttendance.Status.PRESENT,
                    },
                    {
                        "member_id": str(invalid_member.id),
                        "status": MemberAttendance.Status.PRESENT,
                    },
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(MemberAttendance.objects.filter(session=session).count(), 0)

    def assign_role(self, user, role):
        return UserRole.objects.create(
            user=user,
            role=role,
        )

    def assign_zone_leader(self, user, zone):
        return ZoneLeaderAssignment.objects.create(
            zone=zone,
            user=user,
            assigned_by=self.pastor,
            effective_from=timezone.now(),
        )

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def create_session(self, actor, zone=None, session_date=None):
        return AttendanceService.create_session(
            actor=actor,
            date=session_date or date.today(),
            start_time=time(10, 0),
            scope=AttendanceSession.Scope.ZONE,
            zone=zone or self.zone,
        )

    def test_unauthenticated_user_cannot_list_sessions(self):
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 401)

    def test_ordinary_user_cannot_list_sessions(self):
        self.authenticate(self.ordinary_user)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 403)

    def test_pastor_can_create_zone_session(self):
        self.authenticate(self.pastor)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.ZONE,
                "zone_id": str(self.zone.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["scope"],
            AttendanceSession.Scope.ZONE,
        )
        self.assertEqual(
            str(response.data["zone"]),
            str(self.zone.id),
        )
        self.assertEqual(
            response.data["status"],
            AttendanceSession.Status.DRAFT,
        )

    def test_pastor_can_create_church_wide_session(self):
        self.authenticate(self.pastor)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.CHURCH_WIDE,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["scope"],
            AttendanceSession.Scope.CHURCH_WIDE,
        )
        self.assertIsNone(response.data["zone"])

    def test_zone_leader_can_create_session_in_assigned_zone(self):
        self.authenticate(self.leader)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.ZONE,
                "zone_id": str(self.zone.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

    def test_zone_leader_cannot_create_session_in_unassigned_zone(self):
        self.authenticate(self.leader)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.ZONE,
                "zone_id": str(self.other_zone.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(AttendanceSession.objects.count(), 0)

    def test_zone_leader_cannot_create_church_wide_session(self):
        self.authenticate(self.leader)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.CHURCH_WIDE,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(AttendanceSession.objects.count(), 0)

    def test_zone_leader_only_sees_assigned_zone_sessions(self):
        own_session = self.create_session(self.leader, self.zone)
        self.create_session(self.other_leader, self.other_zone)

        self.authenticate(self.leader)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 200)
        returned_ids = {str(item["id"]) for item in response.data}

        self.assertEqual(returned_ids, {str(own_session.id)})

    def test_zone_leader_cannot_retrieve_another_zone_session(self):
        other_session = self.create_session(
            self.other_leader,
            self.other_zone,
        )

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-detail",
                kwargs={"session_id": other_session.id},
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_pastor_can_retrieve_session(self):
        session = self.create_session(self.leader)

        self.authenticate(self.pastor)

        response = self.client.get(
            reverse(
                "attendance-session-detail",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(str(response.data["id"]), str(session.id))

    def test_zone_leader_can_open_and_close_own_session(self):
        session = self.create_session(self.leader)
        self.authenticate(self.leader)

        open_response = self.client.post(
            reverse(
                "attendance-session-open",
                kwargs={"session_id": session.id},
            ),
            {},
            format="json",
        )

        self.assertEqual(open_response.status_code, 200)
        self.assertEqual(
            open_response.data["status"],
            AttendanceSession.Status.OPEN,
        )

        close_response = self.client.post(
            reverse(
                "attendance-session-close",
                kwargs={"session_id": session.id},
            ),
            {},
            format="json",
        )

        self.assertEqual(close_response.status_code, 200)
        self.assertEqual(
            close_response.data["status"],
            AttendanceSession.Status.CLOSED,
        )

    def test_zone_leader_cannot_open_another_zone_session(self):
        session = self.create_session(
            self.other_leader,
            self.other_zone,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-open",
                kwargs={"session_id": session.id},
            ),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        session.refresh_from_db()
        self.assertEqual(
            session.status,
            AttendanceSession.Status.DRAFT,
        )

    def test_invalid_request_id_is_rejected(self):
        self.authenticate(self.pastor)

        response = self.client.post(
            self.list_url,
            {
                "date": date.today().isoformat(),
                "start_time": "10:00:00",
                "scope": AttendanceSession.Scope.ZONE,
                "zone_id": str(self.zone.id),
            },
            format="json",
            HTTP_X_REQUEST_ID="not-a-uuid",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(AttendanceSession.objects.count(), 0)

    def test_unauthenticated_user_cannot_access_attendance_report(self):
        response = self.client.get(reverse("attendance-report"))

        self.assertEqual(response.status_code, 401)

    def test_ordinary_user_cannot_access_attendance_report(self):
        self.authenticate(self.ordinary_user)

        response = self.client.get(reverse("attendance-report"))

        self.assertEqual(response.status_code, 403)

    def test_pastor_can_view_all_attendance_reports(self):
        session_a = self.create_session(self.leader, self.zone)
        session_b = self.create_session(
            self.other_leader,
            self.other_zone,
        )

        self.authenticate(self.pastor)

        response = self.client.get(reverse("attendance-report"))

        self.assertEqual(response.status_code, 200)

        returned_ids = {item["session_id"] for item in response.data["results"]}

        self.assertEqual(
            returned_ids,
            {str(session_a.id), str(session_b.id)},
        )

    def test_zone_leader_report_contains_only_assigned_zone(self):
        own_session = self.create_session(self.leader, self.zone)
        self.create_session(self.other_leader, self.other_zone)

        self.authenticate(self.leader)

        response = self.client.get(reverse("attendance-report"))

        self.assertEqual(response.status_code, 200)

        returned_ids = {item["session_id"] for item in response.data["results"]}

        self.assertEqual(returned_ids, {str(own_session.id)})

    def test_attendance_report_filters_by_date(self):
        yesterday = date.today() - timedelta(days=1)

        old_session = self.create_session(
            self.leader,
            self.zone,
            session_date=yesterday,
        )
        today_session = self.create_session(
            self.leader,
            self.zone,
            session_date=date.today(),
        )

        self.authenticate(self.pastor)

        response = self.client.get(
            reverse("attendance-report"),
            {
                "start_date": date.today().isoformat(),
                "end_date": date.today().isoformat(),
            },
        )

        self.assertEqual(response.status_code, 200)

        returned_ids = {item["session_id"] for item in response.data["results"]}

        self.assertEqual(returned_ids, {str(today_session.id)})
        self.assertNotIn(str(old_session.id), returned_ids)

    def test_attendance_report_rejects_invalid_date_range(self):
        self.authenticate(self.pastor)

        response = self.client.get(
            reverse("attendance-report"),
            {
                "start_date": date.today().isoformat(),
                "end_date": (date.today() - timedelta(days=1)).isoformat(),
            },
        )

        self.assertEqual(response.status_code, 400)

    def test_attendance_report_returns_correct_aggregates(self):
        session = self.create_session(self.leader, self.zone)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        present_member = Member.objects.create(
            zone=self.zone,
            full_name="Present Member",
            created_by=self.pastor,
        )

        absent_member = Member.objects.create(
            zone=self.zone,
            full_name="Absent Member",
            created_by=self.pastor,
        )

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

        response = self.client.get(reverse("attendance-report"))

        self.assertEqual(response.status_code, 200)

        report = next(
            item
            for item in response.data["results"]
            if item["session_id"] == str(session.id)
        )

        self.assertEqual(report["present_count"], 1)
        self.assertEqual(report["absent_count"], 1)
        self.assertEqual(report["visitor_count"], 7)

    def test_zone_leader_can_record_visitor_count(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": 25},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 25)
        self.assertEqual(
            VisitorCount.objects.filter(session=session).count(),
            1,
        )

    def test_pastor_can_record_visitor_count(self):
        session = self.create_session(self.pastor)

        AttendanceService.open_session(
            actor=self.pastor,
            session_id=session.id,
        )

        self.authenticate(self.pastor)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": 12},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 12)

    def test_recording_visitor_count_updates_existing_record(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        url = reverse(
            "attendance-session-visitor-counts",
            kwargs={"session_id": session.id},
        )

        first_response = self.client.post(
            url,
            {"count": 10},
            format="json",
        )

        second_response = self.client.post(
            url,
            {"count": 18},
            format="json",
        )

        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 200)
        self.assertEqual(second_response.data["count"], 18)

        self.assertEqual(
            VisitorCount.objects.filter(session=session).count(),
            1,
        )

        record = VisitorCount.objects.get(session=session)
        self.assertEqual(record.count, 18)

    def test_visitor_count_rejects_negative_value(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": -1},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(VisitorCount.objects.filter(session=session).exists())

    def test_visitor_count_rejects_non_integer_value(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": "invalid"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_zone_leader_cannot_record_visitor_count_for_other_zone(self):
        session = self.create_session(
            self.other_leader,
            zone=self.other_zone,
        )

        AttendanceService.open_session(
            actor=self.other_leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 404)
        self.assertFalse(VisitorCount.objects.filter(session=session).exists())

    def test_closed_session_rejects_visitor_count(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        AttendanceService.close_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.post(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            ),
            {"count": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(VisitorCount.objects.filter(session=session).exists())

    def test_zone_leader_can_retrieve_member_attendance(self):
        session = self.create_session(self.leader)
        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member_a = self.create_member("Alice")
        member_b = self.create_member("Bob")

        AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member_a.id,
            status=MemberAttendance.Status.PRESENT,
        )
        AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member_b.id,
            status=MemberAttendance.Status.ABSENT,
        )

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 2)
        self.assertEqual(
            [str(item["member"]) for item in response.data],
            [str(member_a.id), str(member_b.id)],
        )

    def test_zone_leader_receives_empty_member_attendance_list(self):
        session = self.create_session(self.leader)

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_zone_leader_cannot_retrieve_other_zone_attendance(self):
        session = self.create_session(
            self.other_leader,
            zone=self.other_zone,
        )

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-records",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_zone_leader_can_retrieve_saved_visitor_count(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        AttendanceService.record_visitor_count(
            actor=self.leader,
            session_id=session.id,
            count=25,
        )

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 25)

    def test_zone_leader_receives_null_when_visitor_count_is_missing(self):
        session = self.create_session(self.leader)

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data)

    def test_zone_leader_cannot_retrieve_other_zone_visitor_count(self):
        session = self.create_session(
            self.other_leader,
            zone=self.other_zone,
        )

        self.authenticate(self.leader)

        response = self.client.get(
            reverse(
                "attendance-session-visitor-counts",
                kwargs={"session_id": session.id},
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_pastor_can_correct_attendance_and_audit_is_recorded(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member = self.create_member("Correction Test Member")

        record = AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member.id,
            status=MemberAttendance.Status.PRESENT,
        )

        AttendanceService.close_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.pastor)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": record.id},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
                "reason": "The original attendance entry was incorrect.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["status"],
            MemberAttendance.Status.ABSENT,
        )

        record.refresh_from_db()
        self.assertEqual(record.status, MemberAttendance.Status.ABSENT)

        audit_event = AuditLog.objects.get(
            entity_type=AttendanceService.MEMBER_ATTENDANCE_ENTITY,
            entity_id=record.id,
            action=AuditLog.Action.CORRECT,
        )

        self.assertEqual(audit_event.actor, self.pastor)
        self.assertEqual(
            audit_event.before_data["status"],
            MemberAttendance.Status.PRESENT,
        )
        self.assertEqual(
            audit_event.after_data["status"],
            MemberAttendance.Status.ABSENT,
        )
        self.assertEqual(
            audit_event.after_data["correction_reason"],
            "The original attendance entry was incorrect.",
        )

    def test_zone_leader_cannot_correct_attendance(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member = self.create_member("Protected Member")

        record = AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member.id,
            status=MemberAttendance.Status.PRESENT,
        )

        AttendanceService.close_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": record.id},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
                "reason": "Attempted correction.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403, response.data)
        record.refresh_from_db()
        self.assertEqual(record.status, MemberAttendance.Status.PRESENT)

    def test_zone_leader_cannot_access_other_zone_attendance_record(self):
        session = self.create_session(
            self.other_leader,
            zone=self.other_zone,
        )

        AttendanceService.open_session(
            actor=self.other_leader,
            session_id=session.id,
        )

        member = self.create_member(
            "Other Zone Member",
            zone=self.other_zone,
        )

        record = AttendanceService.record_member_attendance(
            actor=self.other_leader,
            session_id=session.id,
            member_id=member.id,
            status=MemberAttendance.Status.PRESENT,
        )

        AttendanceService.close_session(
            actor=self.other_leader,
            session_id=session.id,
        )

        self.authenticate(self.leader)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": record.id},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
                "reason": "Attempted cross-zone correction.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 404)

        record.refresh_from_db()
        self.assertEqual(record.status, MemberAttendance.Status.PRESENT)

    def test_attendance_correction_requires_reason(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member = self.create_member("Reason Required Member")

        record = AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member.id,
            status=MemberAttendance.Status.PRESENT,
        )

        AttendanceService.close_session(
            actor=self.leader,
            session_id=session.id,
        )

        self.authenticate(self.pastor)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": record.id},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        record.refresh_from_db()
        self.assertEqual(record.status, MemberAttendance.Status.PRESENT)

    def test_open_session_rejects_attendance_correction(self):
        session = self.create_session(self.leader)

        AttendanceService.open_session(
            actor=self.leader,
            session_id=session.id,
        )

        member = self.create_member("Open Session Member")

        record = AttendanceService.record_member_attendance(
            actor=self.leader,
            session_id=session.id,
            member_id=member.id,
            status=MemberAttendance.Status.PRESENT,
        )

        self.authenticate(self.pastor)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": record.id},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
                "reason": "Correction attempted before closure.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        record.refresh_from_db()
        self.assertEqual(record.status, MemberAttendance.Status.PRESENT)

    def test_nonexistent_attendance_record_returns_404(self):
        import uuid

        self.authenticate(self.pastor)

        response = self.client.patch(
            reverse(
                "attendance-record-correction",
                kwargs={"record_id": uuid.uuid4()},
            ),
            {
                "status": MemberAttendance.Status.ABSENT,
                "reason": "Testing a nonexistent record.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 404)

    def _visitor_correction_fixture(self, *, closed=True, with_count=True):
        session = self.create_session(self.leader)
        AttendanceService.open_session(actor=self.leader, session_id=session.id)
        record = None
        if with_count:
            record = AttendanceService.record_visitor_count(
                actor=self.leader, session_id=session.id, count=7
            )
        if closed:
            AttendanceService.close_session(actor=self.leader, session_id=session.id)
        url = reverse(
            "attendance-session-visitor-counts", kwargs={"session_id": session.id}
        )
        return session, record, url

    def _visitor_correct_events(self, record):
        return AuditLog.objects.filter(
            entity_type=AttendanceService.VISITOR_COUNT_ENTITY,
            entity_id=record.id,
            action=AuditLog.Action.CORRECT,
        )

    def test_pastor_corrects_visitor_count_to_zero_and_audits(self):
        from uuid import uuid4

        session, record, url = self._visitor_correction_fixture()
        self.authenticate(self.pastor)
        reason = "  စာရင်းမှားယွင်းခဲ့သည်  "
        correlation = uuid4()
        response = self.client.patch(
            url,
            {"count": 0, "reason": reason},
            format="json",
            HTTP_X_REQUEST_ID=str(correlation),
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(str(response.data["id"]), str(record.id))
        self.assertEqual(response.data["count"], 0)
        record.refresh_from_db()
        self.assertEqual(record.count, 0)
        self.assertEqual(record.recorded_by, self.leader)
        self.assertEqual(record.updated_by, self.pastor)
        self.assertEqual(VisitorCount.objects.filter(session=session).count(), 1)
        event = self._visitor_correct_events(record).get()
        self.assertEqual(event.actor, self.pastor)
        self.assertEqual(event.before_data["count"], 7)
        self.assertEqual(event.after_data["count"], 0)
        self.assertEqual(event.after_data["correction_reason"], reason.strip())
        self.assertEqual(event.correlation_id, correlation)
        self.assertEqual(self.client.get(url).data["count"], 0)
        session.refresh_from_db()
        self.assertEqual(session.status, AttendanceSession.Status.CLOSED)

    def test_visitor_correction_requires_pastor_role(self):
        _, record, url = self._visitor_correction_fixture()
        administrator = self.create_user("visitor-admin@example.com")
        self.assign_role(administrator, Role.objects.get(code="ADMINISTRATOR"))
        for actor in (
            self.leader,
            self.other_leader,
            administrator,
            self.ordinary_user,
        ):
            with self.subTest(actor=actor.email):
                self.authenticate(actor)
                response = self.client.patch(
                    url, {"count": 9, "reason": "Attempt"}, format="json"
                )
                self.assertEqual(response.status_code, 403, response.data)
        record.refresh_from_db()
        self.assertEqual(record.count, 7)
        self.assertFalse(self._visitor_correct_events(record).exists())

    def test_visitor_correction_requires_authentication(self):
        _, record, url = self._visitor_correction_fixture()
        response = self.client.patch(
            url, {"count": 9, "reason": "Attempt"}, format="json"
        )
        self.assertEqual(response.status_code, 401)
        record.refresh_from_db()
        self.assertEqual(record.count, 7)
        self.assertFalse(self._visitor_correct_events(record).exists())

    def test_visitor_correction_validates_count_and_reason(self):
        _, record, url = self._visitor_correction_fixture()
        self.authenticate(self.pastor)
        invalid = (
            {"count": -1, "reason": "Correction"},
            {"count": 1.5, "reason": "Correction"},
            {"count": 2147483648, "reason": "Correction"},
            {"count": 9},
            {"count": 9, "reason": "   "},
            {"count": 9, "reason": "x" * 501},
            {"reason": "Correction"},
        )
        for payload in invalid:
            with self.subTest(payload=payload):
                response = self.client.patch(url, payload, format="json")
                self.assertEqual(response.status_code, 400, response.data)
        record.refresh_from_db()
        self.assertEqual(record.count, 7)
        self.assertFalse(self._visitor_correct_events(record).exists())

    def test_visitor_correction_rejects_open_and_archived_sessions(self):
        session, record, url = self._visitor_correction_fixture(closed=False)
        self.authenticate(self.pastor)
        payload = {"count": 9, "reason": "Correction"}
        response = self.client.patch(url, payload, format="json")
        self.assertEqual(response.status_code, 400, response.data)
        AttendanceService.close_session(actor=self.pastor, session_id=session.id)
        AttendanceService.archive_session(actor=self.pastor, session_id=session.id)
        response = self.client.patch(url, payload, format="json")
        self.assertEqual(response.status_code, 400, response.data)
        record.refresh_from_db()
        self.assertEqual(record.count, 7)
        self.assertFalse(self._visitor_correct_events(record).exists())

    def test_visitor_correction_does_not_create_missing_record(self):
        session, _, url = self._visitor_correction_fixture(with_count=False)
        self.authenticate(self.pastor)
        response = self.client.patch(
            url, {"count": 9, "reason": "Correction"}, format="json"
        )
        self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(VisitorCount.objects.filter(session=session).exists())

    def test_visitor_correction_missing_session_returns_404(self):
        from uuid import uuid4

        self.authenticate(self.pastor)
        response = self.client.patch(
            reverse(
                "attendance-session-visitor-counts", kwargs={"session_id": uuid4()}
            ),
            {"count": 9, "reason": "Correction"},
            format="json",
        )
        self.assertEqual(response.status_code, 404)

    def test_visitor_correction_rejects_invalid_correlation(self):
        _, record, url = self._visitor_correction_fixture()
        self.authenticate(self.pastor)
        response = self.client.patch(
            url,
            {"count": 9, "reason": "Correction"},
            format="json",
            HTTP_X_REQUEST_ID="invalid",
        )
        self.assertEqual(response.status_code, 400, response.data)
        record.refresh_from_db()
        self.assertEqual(record.count, 7)
        self.assertFalse(self._visitor_correct_events(record).exists())
