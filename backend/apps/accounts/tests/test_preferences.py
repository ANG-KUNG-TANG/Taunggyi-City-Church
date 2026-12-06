from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models.users import User
from common.jwt.jwtauth import JWTAuthentication


class UserPreferenceTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="preferences@example.com",
            password="test-password",
        )

        self.other_user = User.objects.create_user(
            email="other@example.com",
            password="test-password",
        )

        self.url = reverse("user-preferences")
        self.client = self.authenticated_client(self.user)

    def authenticated_client(self, user):
        backend = JWTAuthentication().jwt_backend

        tokens = backend.create_tokens_sync(
            user_id=str(user.pk),
        )

        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=(f"Bearer {tokens['access_token']}"))

        return client

    def test_default_language_is_english(self):
        self.assertEqual(
            self.user.preferred_language,
            "en",
        )

    def test_authenticated_user_can_read_preference(self):
        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            response.data["preferred_language"],
            "en",
        )

    def test_authenticated_user_can_change_language(self):
        response = self.client.patch(
            self.url,
            {"preferred_language": "my"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.user.refresh_from_db()

        self.assertEqual(
            self.user.preferred_language,
            "my",
        )
        self.assertEqual(
            response.data["preferred_language"],
            "my",
        )

    def test_preference_persists_across_sessions(self):
        self.client.patch(
            self.url,
            {"preferred_language": "my"},
            format="json",
        )

        new_client = self.authenticated_client(self.user)
        response = new_client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            response.data["preferred_language"],
            "my",
        )

    def test_invalid_language_is_rejected(self):
        for language in ("fr", "", "invalid", None):
            with self.subTest(language=language):
                response = self.client.patch(
                    self.url,
                    {"preferred_language": language},
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        self.user.refresh_from_db()
        self.assertEqual(
            self.user.preferred_language,
            "en",
        )

    def test_anonymous_user_cannot_read_preference(self):
        response = APIClient().get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_anonymous_user_cannot_update_preference(self):
        response = APIClient().patch(
            self.url,
            {"preferred_language": "my"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_accounts_have_independent_preferences(self):
        response = self.client.patch(
            self.url,
            {"preferred_language": "my"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.other_user.refresh_from_db()

        self.assertEqual(
            self.other_user.preferred_language,
            "en",
        )

    def test_cannot_target_another_user(self):
        response = self.client.patch(
            self.url,
            {
                "preferred_language": "my",
                "user_id": str(self.other_user.pk),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.user.refresh_from_db()
        self.other_user.refresh_from_db()

        self.assertEqual(
            self.user.preferred_language,
            "en",
        )
        self.assertEqual(
            self.other_user.preferred_language,
            "en",
        )

    def test_cannot_update_account_security_fields(self):
        response = self.client.patch(
            self.url,
            {
                "preferred_language": "my",
                "roles": ["ADMINISTRATOR"],
                "is_active": False,
                "email": "changed@example.com",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.user.refresh_from_db()

        self.assertTrue(self.user.is_active)
        self.assertEqual(
            self.user.email,
            "preferences@example.com",
        )
        self.assertEqual(
            self.user.preferred_language,
            "en",
        )

    def test_inactive_user_cannot_update_preference(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])

        response = self.client.patch(
            self.url,
            {"preferred_language": "my"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
