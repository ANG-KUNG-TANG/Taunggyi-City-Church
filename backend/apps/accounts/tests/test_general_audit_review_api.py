"""Regression tests for the metadata-only audit review contract."""

from datetime import datetime, timezone as datetime_timezone
from unittest.mock import patch
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog


class GeneralAuditReviewAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user(
            email="c5-general-admin@example.com", password="test-password"
        )
        cls.pastor = User.objects.create_user(
            email="c5-general-pastor@example.com", password="test-password"
        )
        cls.leader = User.objects.create_user(
            email="c5-general-leader@example.com", password="test-password"
        )
        cls.roleless = User.objects.create_user(
            email="c5-general-roleless@example.com", password="test-password"
        )
        for user, code, name in (
            (cls.admin, "ADMINISTRATOR", "Administrator"),
            (cls.pastor, "PASTOR", "Pastor"),
            (cls.leader, "ZONE_LEADER", "Zone Leader"),
        ):
            role, _ = Role.objects.get_or_create(code=code, defaults={"name": name})
            UserRole.objects.create(user=user, role=role)
        cls.correlation_id = uuid4()
        cls.entity_id = uuid4()
        cls.event = AuditLog.objects.create(
            actor=cls.pastor,
            entity_type="Member",
            entity_id=cls.entity_id,
            action=AuditLog.Action.UPDATE,
            before_data={"full_name": "PRIVATE-MEMBER-C5"},
            after_data={"phone": "PRIVATE-PHONE-C5"},
            correlation_id=cls.correlation_id,
        )
        cls.other = AuditLog.objects.create(
            actor=cls.admin,
            entity_type="Donation",
            entity_id=uuid4(),
            action=AuditLog.Action.CREATE,
            after_data={"amount": "9253.17"},
        )
        cls.system_event = AuditLog.objects.create(
            actor=None,
            entity_type="LegacyC5Entity",
            entity_id=uuid4(),
            action=AuditLog.Action.CREATE,
        )

    def setUp(self):
        self.url = reverse("administration-audit-logs")
        self.client.force_authenticate(user=self.admin)

    def test_exact_metadata_fields_and_no_private_values(self):
        response = self.client.get(self.url, {"entity_id": self.entity_id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(response.data["count"], 1)
        item = response.data["results"][0]
        self.assertEqual(
            set(item),
            {
                "id",
                "actor_id",
                "entity_type",
                "entity_id",
                "action",
                "occurred_at",
                "correlation_id",
            },
        )
        self.assertEqual(str(item["id"]), str(self.event.id))
        self.assertEqual(str(item["correlation_id"]), str(self.correlation_id))
        self.assertNotContains(response, "PRIVATE-MEMBER-C5")
        self.assertNotContains(response, "PRIVATE-PHONE-C5")
        self.assertNotContains(response, self.pastor.email)

    def test_financial_metadata_is_retained_without_snapshot(self):
        response = self.client.get(self.url, {"entity_id": self.other.entity_id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["entity_type"], "Donation")
        self.assertNotContains(response, "9253.17")

    def test_legacy_entity_and_null_metadata(self):
        response = self.client.get(self.url, {"entity_type": "LegacyC5Entity"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        item = response.data["results"][0]
        self.assertIsNone(item["actor_id"])
        self.assertIsNone(item["correlation_id"])
        response = self.client.get(self.url, {"entity_type": "legacyc5entity"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)

    def test_each_filter_and_combination(self):
        filters = {
            "entity_type": "Member",
            "entity_id": self.entity_id,
            "actor_id": self.pastor.id,
            "action": "UPDATE",
            "correlation_id": self.correlation_id,
            "start_date": timezone.localdate(self.event.occurred_at).isoformat(),
            "end_date": timezone.localdate(self.event.occurred_at).isoformat(),
        }
        for params in [{key: value} for key, value in filters.items()] + [filters]:
            with self.subTest(params=params):
                response = self.client.get(self.url, params)
                self.assertEqual(response.status_code, 200)
                ids = {str(row["id"]) for row in response.data["results"]}
                self.assertIn(str(self.event.id), ids)
        response = self.client.get(self.url, filters)
        self.assertEqual(response.data["count"], 1)
        response = self.client.get(self.url, {**filters, "action": "CREATE"})
        self.assertEqual(response.data["count"], 0)

    def test_invalid_filters_have_no_store(self):
        for params in (
            {"entity_type": ""},
            {"entity_type": "   "},
            {"entity_type": "A" * 81},
            {"entity_id": "bad"},
            {"actor_id": "bad"},
            {"correlation_id": "bad"},
            {"action": "DELETE"},
            {"start_date": "2026-02-30"},
            {"end_date": "not-a-date"},
            {"start_date": "2026-12-08", "end_date": "2026-12-07"},
        ):
            with self.subTest(params=params):
                response = self.client.get(self.url, params)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response["Cache-Control"], "no-store")

    @override_settings(TIME_ZONE="Asia/Yangon", USE_TZ=True)
    def test_dates_use_configured_timezone_not_active_timezone(self):
        instants = (
            datetime(2026, 12, 6, 17, 29, 59, tzinfo=datetime_timezone.utc),
            datetime(2026, 12, 6, 17, 30, tzinfo=datetime_timezone.utc),
            datetime(2026, 12, 7, 17, 29, 59, tzinfo=datetime_timezone.utc),
            datetime(2026, 12, 7, 17, 30, tzinfo=datetime_timezone.utc),
        )
        events = []
        for instant in instants:
            with patch("django.utils.timezone.now", return_value=instant):
                events.append(
                    AuditLog.objects.create(
                        actor=self.admin,
                        entity_type="C5Boundary",
                        entity_id=uuid4(),
                        action=AuditLog.Action.CREATE,
                    )
                )
        with timezone.override(ZoneInfo("UTC")):
            response = self.client.get(
                self.url,
                {
                    "entity_type": "C5Boundary",
                    "start_date": "2026-12-07",
                    "end_date": "2026-12-07",
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [str(row["id"]) for row in response.data["results"]],
            [str(events[2].id), str(events[1].id)],
        )

    def test_pagination_and_uuid_tie_breaker(self):
        instant = datetime(2026, 12, 7, tzinfo=datetime_timezone.utc)
        with patch("django.utils.timezone.now", return_value=instant):
            AuditLog.objects.bulk_create(
                [
                    AuditLog(
                        id=UUID(int=index),
                        entity_type="C5Page",
                        entity_id=uuid4(),
                        action=AuditLog.Action.CREATE,
                    )
                    for index in range(1, 106)
                ]
            )
        params = {"entity_type": "C5Page"}
        first = self.client.get(self.url, params)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data["count"], 105)
        self.assertEqual(len(first.data["results"]), 20)
        self.assertEqual(str(first.data["results"][0]["id"]), str(UUID(int=105)))
        self.assertIsNotNone(first.data["next"])
        second = self.client.get(self.url, {**params, "page": 2})
        self.assertEqual(str(second.data["results"][0]["id"]), str(UUID(int=85)))
        self.assertIsNotNone(second.data["previous"])
        capped = self.client.get(self.url, {**params, "page_size": 999})
        self.assertEqual(len(capped.data["results"]), 100)
        invalid = self.client.get(self.url, {**params, "page": 999})
        self.assertEqual(invalid.status_code, 404)
        self.assertEqual(invalid["Cache-Control"], "no-store")

    def test_denied_roles_and_anonymous_before_validation(self):
        for user, expected in (
            (None, 401),
            (self.pastor, 403),
            (self.leader, 403),
            (self.roleless, 403),
        ):
            with self.subTest(user=user):
                self.client.force_authenticate(user=user)
                response = self.client.get(self.url, {"entity_id": "bad"})
                self.assertEqual(response.status_code, expected)
                self.assertEqual(response["Cache-Control"], "no-store")
                self.assertNotIn("results", response.data)

    def test_revoked_and_inactive_administrators_denied(self):
        assignment = self.admin.role_assignments.get(role__code="ADMINISTRATOR")
        assignment.revoked_at = assignment.assigned_at
        assignment.save(update_fields=["revoked_at"])
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")
        assignment.revoked_at = None
        assignment.save(update_fields=["revoked_at"])
        self.admin.is_active = False
        self.admin.save(update_fields=["is_active"])
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_read_only_methods_and_unchanged_storage(self):
        initial = list(AuditLog.objects.order_by("id").values())
        for method in ("get", "head", "options", "post", "put", "patch", "delete"):
            with self.subTest(method=method):
                response = getattr(self.client, method)(self.url)
                self.assertEqual(
                    response.status_code,
                    200 if method in ("get", "head", "options") else 405,
                )
                self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(list(AuditLog.objects.order_by("id").values()), initial)
