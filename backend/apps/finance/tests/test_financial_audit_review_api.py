"""Financial audit response protection and read-only regression tests."""

from datetime import datetime, timezone as datetime_timezone
from unittest.mock import patch
from uuid import uuid4
from zoneinfo import ZoneInfo

from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog


class FinancialAuditReviewAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.pastor = User.objects.create_user(
            email="c5-finance-pastor@example.com", password="test-password"
        )
        cls.admin = User.objects.create_user(
            email="c5-finance-admin@example.com", password="test-password"
        )
        cls.leader = User.objects.create_user(
            email="c5-finance-leader@example.com", password="test-password"
        )
        cls.roleless = User.objects.create_user(
            email="c5-finance-roleless@example.com", password="test-password"
        )
        for user, code, name in (
            (cls.pastor, "PASTOR", "Pastor"),
            (cls.admin, "ADMINISTRATOR", "Administrator"),
            (cls.leader, "ZONE_LEADER", "Zone Leader"),
        ):
            role, _ = Role.objects.get_or_create(code=code, defaults={"name": name})
            UserRole.objects.create(user=user, role=role)

    def setUp(self):
        self.url = reverse("financial-audit-history")
        self.client.force_authenticate(user=self.pastor)

    def event(self, entity_type, before=None, after=None, actor=None):
        return AuditLog.objects.create(
            actor=actor,
            entity_type=entity_type,
            entity_id=uuid4(),
            action=AuditLog.Action.UPDATE,
            before_data=before,
            after_data=after,
            correlation_id=uuid4(),
        )

    def read_event(self, event):
        response = self.client.get(self.url, {"entity_id": event.entity_id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(response.data["count"], 1)
        return response, response.data["results"][0]

    def test_donation_allowlist_both_snapshots_and_storage_unchanged(self):
        approved = {
            "id": str(uuid4()),
            "transaction_date": "2026-12-07",
            "amount": "999999999999.99",
            "currency_code": "MMK",
            "category_id": str(uuid4()),
            "payment_method": "CASH",
            "is_anonymous": True,
            "status": "PENDING",
        }
        private = {
            "donor_identity": "PRIVATE-DONOR-C5",
            "notes": "PRIVATE-NOTES-C5",
            "accessToken": "PRIVATE-TOKEN-C5",
            "reason": "UNRELATED-REASON-C5",
            "unexpected": {"password": "PRIVATE-NESTED-C5"},
        }
        before = {**approved, **private}
        after = {**before, "status": "AUTHORISED"}
        event = self.event("Donation", before, after, self.pastor)
        response, item = self.read_event(event)
        self.assertEqual(
            set(item),
            {
                "id",
                "actor_id",
                "actor_email",
                "entity_type",
                "entity_id",
                "action",
                "before_data",
                "after_data",
                "occurred_at",
                "correlation_id",
            },
        )
        self.assertEqual(item["actor_email"], self.pastor.email)
        self.assertEqual(item["before_data"], approved)
        self.assertEqual(item["after_data"], {**approved, "status": "AUTHORISED"})
        for secret in (
            "PRIVATE-DONOR-C5",
            "PRIVATE-NOTES-C5",
            "PRIVATE-TOKEN-C5",
            "UNRELATED-REASON-C5",
            "PRIVATE-NESTED-C5",
        ):
            self.assertNotContains(response, secret)
        event.refresh_from_db()
        self.assertEqual(event.before_data, before)
        self.assertEqual(event.after_data, after)

    def test_fund_allowlist_does_not_include_donation_specific_fields(self):
        safe = {
            "id": str(uuid4()),
            "transaction_date": "2026-12-07",
            "amount": "12.30",
            "currency_code": "USD",
            "category_id": str(uuid4()),
            "transaction_type": "EXPENSE",
            "status": "PENDING",
        }
        event = self.event(
            "FundTransaction",
            after={
                **safe,
                "notes": "PRIVATE-FUND-NOTES-C5",
                "is_anonymous": False,
                "payment_method": "CASH",
                "donor_identity": "PRIVATE-DONOR-C5",
            },
        )
        response, item = self.read_event(event)
        self.assertIsNone(item["before_data"])
        self.assertEqual(item["after_data"], safe)
        self.assertNotContains(response, "PRIVATE-FUND-NOTES-C5")

    def test_adjustment_preserves_signed_amount_reason_and_nullable_target(self):
        safe = {
            "id": str(uuid4()),
            "donation_id": str(uuid4()),
            "fund_transaction_id": None,
            "adjustment_type": "REVERSAL",
            "amount_delta": "-50.00",
            "reason": "ပြင်ဆင်ရန် <b>literal</b>",
            "status": "PENDING",
        }
        event = self.event(
            "FinancialAdjustment",
            after={
                **safe,
                "currency_code": "USD",
                "notes": "PRIVATE-ADJUSTMENT-C5",
            },
        )
        _, item = self.read_event(event)
        self.assertEqual(item["after_data"], safe)
        self.assertNotIn("currency_code", item["after_data"])
        self.assertIn("fund_transaction_id", item["after_data"])

    def test_malformed_allowed_values_are_not_returned(self):
        event = self.event(
            "Donation",
            after={
                "id": {"password": "PRIVATE-UUID-C5"},
                "transaction_date": "2026-02-30",
                "amount": 1500.5,
                "currency_code": "PRIVATE-CURRENCY-C5",
                "category_id": [str(uuid4())],
                "payment_method": {"token": "PRIVATE-C5"},
                "is_anonymous": 1,
                "status": "PRIVATE-STATUS-C5",
            },
        )
        response, item = self.read_event(event)
        self.assertEqual(item["after_data"], {})
        self.assertNotContains(response, "PRIVATE-")

    def test_invalid_decimal_strings_and_nested_adjustment_reason(self):
        for value in ("NaN", "Infinity", "1e3", "1.234", "1,000.00", "12.00 SECRET"):
            with self.subTest(value=value):
                event = self.event(
                    "FinancialAdjustment",
                    after={
                        "amount_delta": value,
                        "reason": {"secret": "PRIVATE-C5"},
                        "status": "PENDING",
                    },
                )
                _, item = self.read_event(event)
                self.assertEqual(item["after_data"], {"status": "PENDING"})

    def test_missing_empty_null_and_non_object_snapshots(self):
        for before, after, expected_before, expected_after in (
            (None, {}, None, {}),
            ([], "PRIVATE-ROOT-C5", None, None),
            (
                {"status": "PENDING"},
                {"status": "AUTHORISED"},
                {"status": "PENDING"},
                {"status": "AUTHORISED"},
            ),
        ):
            with self.subTest(before=before, after=after):
                event = self.event("Donation", before, after)
                _, item = self.read_event(event)
                self.assertEqual(item["before_data"], expected_before)
                self.assertEqual(item["after_data"], expected_after)
                self.assertIsNone(item["actor_id"])
                self.assertIsNone(item["actor_email"])

    def test_entity_restriction_cannot_be_bypassed(self):
        event = self.event("Member", after={"amount": "100.00"})
        response = self.client.get(self.url, {"entity_id": event.entity_id})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)
        response = self.client.get(self.url, {"entity_type": "Member"})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response["Cache-Control"], "no-store")

    @override_settings(TIME_ZONE="Asia/Yangon", USE_TZ=True)
    def test_financial_date_boundaries_use_configured_timezone(self):
        first = datetime(2026, 12, 6, 17, 29, 59, tzinfo=datetime_timezone.utc)
        second = datetime(2026, 12, 6, 17, 30, tzinfo=datetime_timezone.utc)
        correlation = uuid4()
        for instant in (first, second):
            with patch("django.utils.timezone.now", return_value=instant):
                event = AuditLog.objects.create(
                    actor=self.pastor,
                    entity_type="Donation",
                    entity_id=uuid4(),
                    action=AuditLog.Action.CREATE,
                    correlation_id=correlation,
                    after_data={"transaction_date": "2020-01-01"},
                )
        with timezone.override(ZoneInfo("UTC")):
            response = self.client.get(
                self.url,
                {
                    "correlation_id": correlation,
                    "start_date": "2026-12-07",
                    "end_date": "2026-12-07",
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], str(event.id))

    def test_role_checks_and_no_store(self):
        for user, expected in (
            (None, 401),
            (self.leader, 403),
            (self.roleless, 403),
            (self.admin, 200),
            (self.pastor, 200),
        ):
            with self.subTest(user=user):
                self.client.force_authenticate(user=user)
                response = self.client.get(self.url)
                self.assertEqual(response.status_code, expected)
                self.assertEqual(response["Cache-Control"], "no-store")
                if expected != 200:
                    self.assertNotIn("results", response.data)

    def test_revoked_and_inactive_finance_accounts(self):
        assignment = self.pastor.role_assignments.get(role__code="PASTOR")
        assignment.revoked_at = assignment.assigned_at
        assignment.save(update_fields=["revoked_at"])
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")
        assignment.revoked_at = None
        assignment.save(update_fields=["revoked_at"])
        self.pastor.is_active = False
        self.pastor.save(update_fields=["is_active"])
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_handled_errors_and_read_only_methods(self):
        self.event("Donation", after={"amount": "100.00"})
        before = list(AuditLog.objects.order_by("id").values())
        for method in ("get", "head", "options", "post", "put", "patch", "delete"):
            with self.subTest(method=method):
                response = getattr(self.client, method)(self.url)
                self.assertEqual(
                    response.status_code,
                    200 if method in ("get", "head", "options") else 405,
                )
                self.assertEqual(response["Cache-Control"], "no-store")
        for params, expected in (({"entity_id": "bad"}, 400), ({"page": 999}, 404)):
            response = self.client.get(self.url, params)
            self.assertEqual(response.status_code, expected)
            self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(list(AuditLog.objects.order_by("id").values()), before)
