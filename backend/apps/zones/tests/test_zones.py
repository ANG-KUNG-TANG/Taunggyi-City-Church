from datetime import timedelta

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.zones.models.zones import Zone, ZoneLeaderAssignment
from apps.zones.services.zone_service import (
    assign_zone_leader,
    end_zone_leader_assignment,
)


class ZoneAssignmentPeriodTests(TestCase):
    def setUp(self):
        self.pastor = User.objects.create_user(
            email="pastor@example.com",
            password="test-password",
        )
        self.leader = User.objects.create_user(
            email="leader@example.com",
            password="test-password",
        )

        UserRole.objects.create(
            user=self.pastor,
            role=Role.objects.get(code="PASTOR"),
        )
        UserRole.objects.create(
            user=self.leader,
            role=Role.objects.get(code="ZONE_LEADER"),
        )

        self.zone = Zone.objects.create(
            name="North Zone",
            description="North church community",
        )

    def test_future_dated_assignment_is_allowed(self):
        start = timezone.now() + timedelta(days=10)
        end = start + timedelta(days=10)

        assignment = assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=start,
            effective_to=end,
        )

        self.assertEqual(assignment.effective_from, start)
        self.assertEqual(assignment.effective_to, end)

    def test_overlapping_assignment_is_rejected(self):
        start = timezone.now() + timedelta(days=10)
        end = start + timedelta(days=10)

        assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=start,
            effective_to=end,
        )

        with self.assertRaises(ValidationError):
            assign_zone_leader(
                zone=self.zone,
                user=self.leader,
                actor=self.pastor,
                effective_from=start + timedelta(days=5),
                effective_to=end + timedelta(days=5),
            )

    def test_adjacent_assignment_periods_are_allowed(self):
        start = timezone.now() + timedelta(days=10)
        end = start + timedelta(days=10)

        assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=start,
            effective_to=end,
        )

        second = assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=end,
            effective_to=end + timedelta(days=10),
        )

        self.assertEqual(second.effective_from, end)

    def test_open_ended_assignment_rejects_later_overlap(self):
        start = timezone.now() + timedelta(days=10)

        assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=start,
        )

        with self.assertRaises(ValidationError):
            assign_zone_leader(
                zone=self.zone,
                user=self.leader,
                actor=self.pastor,
                effective_from=start + timedelta(days=5),
            )

    def test_ending_assignment_rejects_existing_overlap(self):
        start = timezone.now() + timedelta(days=10)

        first = assign_zone_leader(
            zone=self.zone,
            user=self.leader,
            actor=self.pastor,
            effective_from=start,
        )

        # Simulate an inconsistent legacy record.
        ZoneLeaderAssignment.objects.create(
            zone=self.zone,
            user=self.leader,
            assigned_by=self.pastor,
            effective_from=start + timedelta(days=5),
            effective_to=start + timedelta(days=15),
        )

        with self.assertRaises(ValidationError):
            end_zone_leader_assignment(
                assignment=first,
                actor=self.pastor,
                effective_to=start + timedelta(days=10),
            )

    def test_zero_length_assignment_is_rejected(self):
        start = timezone.now() + timedelta(days=10)

        with self.assertRaises(ValidationError):
            assign_zone_leader(
                zone=self.zone,
                user=self.leader,
                actor=self.pastor,
                effective_from=start,
                effective_to=start,
            )
