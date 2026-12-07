"""Read-only, target-specific financial authorization history API tests."""

from datetime import date, datetime, timezone as datetime_timezone
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from apps.finance.models import (
    Donation,
    FinancialAdjustment,
    FinancialAuthorization,
    FinancialCategory,
    FundTransaction,
)
from apps.finance.services.authorization_service import FinancialAuthorizationService
from apps.finance.services.donation_service import DonationService


class AuthorizationHistoryAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.pastor = User.objects.create_user(
            email="c5-decision-pastor@example.com", password="test-password"
        )
        cls.admin = User.objects.create_user(
            email="c5-decision-admin@example.com", password="test-password"
        )
        cls.leader = User.objects.create_user(
            email="c5-decision-leader@example.com", password="test-password"
        )
        cls.roleless = User.objects.create_user(
            email="c5-decision-roleless@example.com", password="test-password"
        )
        for user, code, name in (
            (cls.pastor, "PASTOR", "Pastor"),
            (cls.admin, "ADMINISTRATOR", "Administrator"),
            (cls.leader, "ZONE_LEADER", "Zone Leader"),
        ):
            role, _ = Role.objects.get_or_create(code=code, defaults={"name": name})
            UserRole.objects.create(user=user, role=role)
        cls.category = FinancialCategory.objects.create(
            code="C5_DECISION_BOTH",
            name="C5 test category",
            scope="BOTH",
            created_by=cls.admin,
        )
        # Same UUID across all three tables deliberately tests typed target selection.
        cls.target_id = uuid4()
        common = {
            "transaction_date": date(2026, 12, 7),
            "amount": Decimal("100.00"),
            "currency_code": "MMK",
            "category": cls.category,
            "created_by": cls.pastor,
            "updated_by": cls.pastor,
        }
        cls.donation = Donation.objects.create(
            id=cls.target_id, payment_method="CASH", status="AUTHORISED", **common
        )
        cls.fund = FundTransaction.objects.create(
            id=cls.target_id, transaction_type="INCOME", status="REJECTED", **common
        )
        cls.adjustment = FinancialAdjustment.objects.create(
            id=cls.target_id,
            donation=cls.donation,
            adjustment_type="CORRECTION",
            amount_delta=Decimal("10.00"),
            reason="Adjustment test",
            status="AUTHORISED",
            created_by=cls.pastor,
        )
        cls.other_donation = Donation.objects.create(payment_method="CASH", **common)
        cls.correlation = uuid4()
        cls.donation_decision = FinancialAuthorization.objects.create(
            donation=cls.donation,
            decision="AUTHORISE",
            decided_by=cls.admin,
            reason="စစ်ဆေးပြီး <b>literal</b>",
            correlation_id=cls.correlation,
        )
        cls.fund_decision = FinancialAuthorization.objects.create(
            fund_transaction=cls.fund,
            decision="REJECT",
            decided_by=cls.pastor,
            reason="Insufficient supporting records",
        )
        cls.adjustment_decision = FinancialAuthorization.objects.create(
            adjustment=cls.adjustment,
            decision="AUTHORISE",
            decided_by=cls.pastor,
            reason=None,
        )
        cls.other_decision = FinancialAuthorization.objects.create(
            donation=cls.other_donation,
            decision="AUTHORISE",
            decided_by=cls.pastor,
            correlation_id=cls.correlation,
        )

    def setUp(self):
        self.url = reverse("financial-authorization-history")
        self.client.force_authenticate(user=self.pastor)
        self.params = {"entity_type": "Donation", "entity_id": self.target_id}

    def test_exact_target_type_and_uuid_and_response_fields(self):
        for entity_type, field, decision in (
            ("Donation", "donation_id", self.donation_decision),
            ("FundTransaction", "fund_transaction_id", self.fund_decision),
            ("FinancialAdjustment", "adjustment_id", self.adjustment_decision),
        ):
            with self.subTest(entity_type=entity_type):
                response = self.client.get(
                    self.url, {**self.params, "entity_type": entity_type}
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response["Cache-Control"], "no-store")
                self.assertEqual(response.data["count"], 1)
                item = response.data["results"][0]
                self.assertEqual(
                    set(item),
                    {
                        "id",
                        "donation_id",
                        "fund_transaction_id",
                        "adjustment_id",
                        "decision",
                        "decided_by",
                        "decided_at",
                        "reason",
                        "correlation_id",
                    },
                )
                self.assertEqual(item["id"], str(decision.id))
                self.assertEqual(item["decision"], decision.decision)
                self.assertEqual(str(item["decided_by"]), str(decision.decided_by_id))
                self.assertEqual(item["reason"], decision.reason)
                self.assertEqual(
                    item["correlation_id"],
                    str(decision.correlation_id) if decision.correlation_id else None,
                )
                self.assertEqual(item[field], str(self.target_id))
                for other in {"donation_id", "fund_transaction_id", "adjustment_id"} - {
                    field
                }:
                    self.assertIsNone(item[other])
                self.assertEqual(
                    datetime.fromisoformat(item["decided_at"].replace("Z", "+00:00")),
                    decision.decided_at,
                )

    def test_empty_target_returns_empty_list_without_object_lookup(self):
        response = self.client.get(self.url, {**self.params, "entity_id": uuid4()})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data, {"count": 0, "next": None, "previous": None, "results": []}
        )
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_missing_and_invalid_targets(self):
        for params in (
            {},
            {"entity_type": "Donation"},
            {"entity_id": self.target_id},
            {**self.params, "entity_type": "Member"},
            {**self.params, "entity_id": "bad"},
            {**self.params, "entity_type": ""},
        ):
            with self.subTest(params=params):
                response = self.client.get(self.url, params)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response["Cache-Control"], "no-store")
                self.assertNotIn("results", response.data)

    def test_role_boundary_and_permission_before_filter_validation(self):
        for user, expected in (
            (None, 401),
            (self.leader, 403),
            (self.roleless, 403),
            (self.admin, 200),
            (self.pastor, 200),
        ):
            with self.subTest(user=user):
                self.client.force_authenticate(user=user)
                response = self.client.get(
                    self.url, self.params if expected == 200 else {}
                )
                self.assertEqual(response.status_code, expected)
                self.assertEqual(response["Cache-Control"], "no-store")
                if expected != 200:
                    self.assertNotIn("results", response.data)

    def test_revoked_and_inactive_finance_account_denied(self):
        assignment = self.pastor.role_assignments.get(role__code="PASTOR")
        assignment.revoked_at = assignment.assigned_at
        assignment.save(update_fields=["revoked_at"])
        response = self.client.get(self.url, self.params)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")
        assignment.revoked_at = None
        assignment.save(update_fields=["revoked_at"])
        self.pastor.is_active = False
        self.pastor.save(update_fields=["is_active"])
        response = self.client.get(self.url, self.params)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response["Cache-Control"], "no-store")

    def test_pagination_and_deterministic_order(self):
        # Historical fixtures may contain several decisions for a target. This
        # does not introduce resubmission or repeated approval in write APIs.
        instant = datetime(2030, 1, 1, tzinfo=datetime_timezone.utc)
        with patch("django.utils.timezone.now", return_value=instant):
            FinancialAuthorization.objects.bulk_create(
                [
                    FinancialAuthorization(
                        donation=self.donation,
                        decided_by=self.admin,
                        decision="AUTHORISE",
                    )
                    for _ in range(105)
                ]
            )
        expected = list(
            FinancialAuthorization.objects.filter(donation=self.donation)
            .order_by("-decided_at", "-id")
            .values_list("id", flat=True)
        )
        response = self.client.get(self.url, self.params)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 106)
        self.assertEqual(
            [row["id"] for row in response.data["results"]],
            [str(value) for value in expected[:20]],
        )
        self.assertIsNotNone(response.data["next"])
        second = self.client.get(self.url, {**self.params, "page": 2})
        self.assertEqual(
            [row["id"] for row in second.data["results"]],
            [str(value) for value in expected[20:40]],
        )
        self.assertIsNotNone(second.data["previous"])
        capped = self.client.get(self.url, {**self.params, "page_size": 999})
        self.assertEqual(len(capped.data["results"]), 100)
        invalid = self.client.get(self.url, {**self.params, "page": 999})
        self.assertEqual(invalid.status_code, 404)
        self.assertEqual(invalid["Cache-Control"], "no-store")

    def test_read_only_methods_do_not_change_financial_or_audit_rows(self):
        models = (
            AuditLog,
            FinancialAuthorization,
            Donation,
            FundTransaction,
            FinancialAdjustment,
        )
        initial = [list(model.objects.order_by("id").values()) for model in models]
        for method in ("head", "options"):
            response = getattr(self.client, method)(self.url, self.params)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Cache-Control"], "no-store")
        response = self.client.get(self.url, self.params)
        self.assertEqual(response.status_code, 200)
        for method in ("post", "put", "patch", "delete"):
            response = getattr(self.client, method)(self.url, {}, format="json")
            self.assertEqual(response.status_code, 405)
            self.assertEqual(response["Cache-Control"], "no-store")
        self.assertEqual(
            [list(model.objects.order_by("id").values()) for model in models], initial
        )

    def test_real_financial_service_decision_is_visible_without_reconstruction(self):
        donation = DonationService.create_donation(
            actor=self.pastor,
            transaction_date=date(2026, 12, 7),
            amount=Decimal("17.25"),
            currency_code="MMK",
            category=self.category,
            payment_method="CASH",
        )
        reason = "Verified against original records."
        correlation = uuid4()
        decision = FinancialAuthorizationService.decide_donation(
            actor=self.admin,
            target_id=donation.id,
            decision="AUTHORISE",
            reason=reason,
            correlation_id=correlation,
        )
        params = {"entity_type": "Donation", "entity_id": donation.id}
        response = self.client.get(self.url, params)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        item = response.data["results"][0]
        self.assertEqual(item["id"], str(decision.id))
        self.assertEqual(item["reason"], reason)
        self.assertEqual(item["correlation_id"], str(correlation))
        audit = self.client.get(
            reverse("financial-audit-history"),
            {
                **params,
                "action": "AUTHORISE",
            },
        )
        self.assertEqual(audit.status_code, 200)
        self.assertEqual(audit.data["count"], 1)
        event = audit.data["results"][0]
        self.assertEqual(event["before_data"]["status"], "PENDING")
        self.assertEqual(event["after_data"]["status"], "AUTHORISED")
        self.assertEqual(event["correlation_id"], str(correlation))
        self.assertNotEqual(event["id"], item["id"])
        donation.refresh_from_db()
        self.assertEqual(donation.status, "AUTHORISED")
        self.assertEqual(donation.amount, Decimal("17.25"))
