"""Tests for the financial category API."""

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase, APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.finance.models import FinancialCategory


class FinancialCategoryAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.pastor = User.objects.create_user(
            email="category-pastor@example.com",
            password="test-password",
        )
        cls.administrator = User.objects.create_user(
            email="category-admin@example.com",
            password="test-password",
        )
        cls.zone_leader = User.objects.create_user(
            email="category-zone@example.com",
            password="test-password",
        )

        for user, role_code in (
            (cls.pastor, "PASTOR"),
            (cls.administrator, "ADMINISTRATOR"),
            (cls.zone_leader, "ZONE_LEADER"),
        ):
            UserRole.objects.create(
                user=user,
                role=Role.objects.get(code=role_code),
            )

        cls.donation_category = FinancialCategory.objects.create(
            code="CATEGORY_DONATION",
            name="Donations",
            scope=FinancialCategory.Scope.DONATION,
            created_by=cls.pastor,
        )
        cls.fund_category = FinancialCategory.objects.create(
            code="CATEGORY_FUND",
            name="Fund Income",
            scope=FinancialCategory.Scope.FUND,
            created_by=cls.pastor,
        )
        cls.shared_category = FinancialCategory.objects.create(
            code="CATEGORY_BOTH",
            name="General Contributions",
            scope=FinancialCategory.Scope.BOTH,
            created_by=cls.pastor,
        )
        cls.inactive_category = FinancialCategory.objects.create(
            code="CATEGORY_INACTIVE",
            name="Inactive Category",
            scope=FinancialCategory.Scope.DONATION,
            is_active=False,
            created_by=cls.pastor,
        )

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(user=self.pastor)
        self.url = reverse("financial-category-list")

    def test_pastor_can_list_categories(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_administrator_can_list_categories(self):
        self.client.force_authenticate(user=self.administrator)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_zone_leader_cannot_list_categories(self):
        self.client.force_authenticate(user=self.zone_leader)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_unauthenticated_user_cannot_list_categories(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_inactive_categories_are_excluded(self):
        response = self.client.get(self.url)
        returned_ids = {item["id"] for item in response.data}

        self.assertNotIn(str(self.inactive_category.id), returned_ids)

    def test_donation_scope_includes_both_categories(self):
        response = self.client.get(self.url, {"scope": "DONATION"})
        returned_ids = {item["id"] for item in response.data}

        self.assertIn(str(self.donation_category.id), returned_ids)
        self.assertIn(str(self.shared_category.id), returned_ids)
        self.assertNotIn(str(self.fund_category.id), returned_ids)

    def test_fund_scope_includes_both_categories(self):
        response = self.client.get(self.url, {"scope": "FUND"})
        returned_ids = {item["id"] for item in response.data}

        self.assertIn(str(self.fund_category.id), returned_ids)
        self.assertIn(str(self.shared_category.id), returned_ids)
        self.assertNotIn(str(self.donation_category.id), returned_ids)

    def test_invalid_scope_returns_bad_request(self):
        response = self.client.get(self.url, {"scope": "INVALID"})
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
