"""System configuration API and concurrency regression tests."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from django.conf import settings

from django.db import (
    close_old_connections,
    connection,
    connections,
    transaction,
)

from django.test import (
    TestCase,
    TransactionTestCase,
    skipUnlessDBFeature,
)

from django.utils import timezone

from rest_framework.test import APIClient

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User

from apps.audit.models.audit_log import AuditLog

from apps.church_info.models.church_information import (
    ChurchInformation,
)

from apps.church_info.services.church_information_service import (
    CHURCH_INFORMATION_AUDIT_ID,
    CHURCH_INFORMATION_ENTITY_TYPE,
    ChurchInformationService,
    ConfigurationConflict,
)


CONFIGURATION_URL = "/api/v1/administration/configuration/"

CHURCH_INFORMATION_URL = "/api/v1/administration/configuration/church-info/"

PUBLIC_URL = "/api/v1/public/church-info"


def create_account(
    name,
    role_codes=(),
    is_active=True,
):
    account = User.objects.create_user(
        email=f"{name}@example.com",
        password="Configuration-Test!4826",
        is_active=is_active,
    )

    for code in role_codes:
        role, _ = Role.objects.get_or_create(
            code=code,
            defaults={
                "name": code.replace("_", " ").title(),
            },
        )

        UserRole.objects.create(
            user=account,
            role=role,
        )

    return account


def configuration_payload(
    expected_updated_at=None,
):
    return {
        "church_name": "Taunggyi City Church",
        "description": "A church community in Taunggyi.",
        "address": "Taunggyi, Myanmar",
        "phone": "+959123456789",
        "email": "church@example.com",
        "website": "https://example.com",
        "service_times": [
            {
                "day": "Sunday",
                "time": "09:00",
            },
        ],
        "social_links": [
            {
                "platform": "Facebook",
                "url": "https://facebook.com/example",
            },
        ],
        "is_published": False,
        "expected_updated_at": expected_updated_at,
    }


def configuration_audits():
    return AuditLog.objects.filter(
        entity_type=CHURCH_INFORMATION_ENTITY_TYPE,
        entity_id=CHURCH_INFORMATION_AUDIT_ID,
    )


class ConfigurationAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = create_account(
            "configuration-admin",
            ("ADMINISTRATOR",),
        )

        cls.pastor = create_account(
            "configuration-pastor",
            ("PASTOR",),
        )

        cls.leader = create_account(
            "configuration-leader",
            ("ZONE_LEADER",),
        )

        cls.roleless = create_account(
            "configuration-roleless",
        )

        cls.inactive = create_account(
            "configuration-inactive",
            ("ADMINISTRATOR",),
            is_active=False,
        )

        cls.revoked = create_account(
            "configuration-revoked",
            ("ADMINISTRATOR",),
        )

        UserRole.objects.filter(
            user=cls.revoked,
        ).update(
            revoked_at=timezone.now(),
        )

        cls.multi_role = create_account(
            "configuration-multi-role",
            ("ADMINISTRATOR", "PASTOR"),
        )

    def setUp(self):
        self.client = APIClient()

        self.client.force_authenticate(
            user=self.admin,
        )

    def create_information(self):
        response = self.client.put(
            CHURCH_INFORMATION_URL,
            configuration_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            201,
            response.data,
        )

        return response.data

    def update_information(
        self,
        version,
        **changes,
    ):
        return self.client.patch(
            CHURCH_INFORMATION_URL,
            {
                "expected_updated_at": version,
                **changes,
            },
            format="json",
        )

    # ---------------------------------------------------------
    # Read-only configuration overview
    # ---------------------------------------------------------

    def test_configuration_overview_uses_safe_allowlist(self):
        response = self.client.get(
            CONFIGURATION_URL,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response["Cache-Control"],
            "no-store",
        )

        self.assertEqual(
            set(response.data),
            {
                "church_information",
                "regional",
                "financial",
                "system",
            },
        )

        self.assertEqual(
            response.data["church_information"],
            {
                "configured": False,
                "is_published": False,
            },
        )

        self.assertEqual(
            response.data["regional"],
            {
                "timezone": settings.TIME_ZONE,
                "use_timezone": settings.USE_TZ,
                "supported_languages": ["en", "my"],
                "default_language": "en",
            },
        )

        self.assertEqual(
            response.data["financial"]["fund_transaction_types"],
            ["INCOME", "EXPENSE"],
        )

        self.assertEqual(
            set(response.data["system"]),
            {
                "application",
                "api_version",
                "database_engine",
            },
        )

        self.assertEqual(
            configuration_audits().count(),
            0,
        )

    # ---------------------------------------------------------
    # Role and authentication boundaries
    # ---------------------------------------------------------

    def test_unauthorized_accounts_cannot_access_configuration(self):
        accounts = (
            (None, 401),
            (self.pastor, 403),
            (self.leader, 403),
            (self.roleless, 403),
            (self.inactive, 403),
            (self.revoked, 403),
        )

        for account, expected_status in accounts:
            self.client.force_authenticate(
                user=account,
            )

            cases = (
                ("get", CONFIGURATION_URL),
                ("get", CHURCH_INFORMATION_URL),
                ("put", CHURCH_INFORMATION_URL),
                ("patch", CHURCH_INFORMATION_URL),
            )

            for method, url in cases:
                with self.subTest(
                    account=getattr(
                        account,
                        "email",
                        "anonymous",
                    ),
                    method=method,
                    url=url,
                ):
                    request = getattr(
                        self.client,
                        method,
                    )

                    if method == "get":
                        response = request(url)

                    else:
                        response = request(
                            url,
                            configuration_payload(),
                            format="json",
                        )

                    self.assertEqual(
                        response.status_code,
                        expected_status,
                    )

                    self.assertEqual(
                        response["Cache-Control"],
                        "no-store",
                    )

        self.assertFalse(ChurchInformation.objects.exists())

        self.assertEqual(
            configuration_audits().count(),
            0,
        )

    def test_multiple_roles_preserve_administrator_access(self):
        self.client.force_authenticate(
            user=self.multi_role,
        )

        response = self.client.get(
            CONFIGURATION_URL,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.create_information()

        event = configuration_audits().get()

        self.assertEqual(
            event.actor_id,
            self.multi_role.pk,
        )

    # ---------------------------------------------------------
    # Creation and retrieval
    # ---------------------------------------------------------

    def test_missing_configuration_returns_404(self):
        response = self.client.get(
            CHURCH_INFORMATION_URL,
        )

        self.assertEqual(
            response.status_code,
            404,
        )

        self.assertEqual(
            response["Cache-Control"],
            "no-store",
        )

    def test_create_singleton_with_audit_event(self):
        data = self.create_information()

        information = ChurchInformation.objects.get()

        self.assertEqual(
            information.pk,
            1,
        )

        self.assertEqual(
            information.church_name,
            "Taunggyi City Church",
        )

        self.assertFalse(information.is_published)

        self.assertNotIn(
            "expected_updated_at",
            data,
        )

        self.assertIn(
            "updated_at",
            data,
        )

        event = configuration_audits().get()

        self.assertEqual(
            event.action,
            AuditLog.Action.CREATE,
        )

        self.assertEqual(
            event.actor_id,
            self.admin.pk,
        )

        self.assertIsNone(event.before_data)

        self.assertEqual(
            event.after_data,
            ChurchInformationService.snapshot(information),
        )

        response = self.client.get(
            CHURCH_INFORMATION_URL,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.data,
            data,
        )

    # ---------------------------------------------------------
    # Publication
    # ---------------------------------------------------------

    def test_publish_and_unpublish_controls_public_access(self):
        data = self.create_information()

        visitor = APIClient()

        self.assertEqual(
            visitor.get(PUBLIC_URL).status_code,
            404,
        )

        response = self.update_information(
            data["updated_at"],
            is_published=True,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertTrue(response.data["is_published"])

        event = configuration_audits().get(
            action=AuditLog.Action.PUBLISH,
        )

        self.assertFalse(event.before_data["is_published"])

        self.assertTrue(event.after_data["is_published"])

        self.assertEqual(
            visitor.get(PUBLIC_URL).status_code,
            200,
        )

        response = self.update_information(
            response.data["updated_at"],
            is_published=False,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertFalse(response.data["is_published"])

        self.assertEqual(
            visitor.get(PUBLIC_URL).status_code,
            404,
        )

        self.assertEqual(
            configuration_audits().count(),
            3,
        )

    # ---------------------------------------------------------
    # Complete replacement and partial update
    # ---------------------------------------------------------

    def test_put_replaces_existing_configuration(self):
        data = self.create_information()

        payload = configuration_payload(data["updated_at"])

        payload["church_name"] = "Updated Church Name"
        payload["service_times"] = []
        payload["social_links"] = []

        response = self.client.put(
            CHURCH_INFORMATION_URL,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            ChurchInformation.objects.count(),
            1,
        )

        self.assertEqual(
            response.data["church_name"],
            "Updated Church Name",
        )

        self.assertEqual(
            response.data["service_times"],
            [],
        )

        self.assertEqual(
            response.data["social_links"],
            [],
        )

    def test_patch_preserves_unsubmitted_fields_and_unicode(self):
        data = self.create_information()

        burmese_description = "တောင်ကြီးမြို့ အသင်းတော်"

        response = self.update_information(
            data["updated_at"],
            description=burmese_description,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.data["description"],
            burmese_description,
        )

        self.assertEqual(
            response.data["church_name"],
            data["church_name"],
        )

        self.assertEqual(
            response.data["service_times"],
            data["service_times"],
        )

        event = configuration_audits().get(
            action=AuditLog.Action.UPDATE,
        )

        self.assertEqual(
            event.before_data["description"],
            data["description"],
        )

        self.assertEqual(
            event.after_data["description"],
            burmese_description,
        )

    def test_identical_values_do_not_create_another_audit(self):
        data = self.create_information()

        response = self.update_information(
            data["updated_at"],
            church_name=data["church_name"],
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.data["updated_at"],
            data["updated_at"],
        )

        self.assertEqual(
            configuration_audits().count(),
            1,
        )

    # ---------------------------------------------------------
    # Optimistic concurrency
    # ---------------------------------------------------------

    def test_stale_version_cannot_overwrite_newer_information(self):
        data = self.create_information()

        first_update = self.update_information(
            data["updated_at"],
            church_name="First Administrator Update",
        )

        self.assertEqual(
            first_update.status_code,
            200,
        )

        second_update = self.update_information(
            data["updated_at"],
            church_name="Stale Administrator Update",
        )

        self.assertEqual(
            second_update.status_code,
            409,
        )

        information = ChurchInformation.objects.get()

        self.assertEqual(
            information.church_name,
            "First Administrator Update",
        )

        self.assertEqual(
            configuration_audits().count(),
            2,
        )

    def test_patch_cannot_create_missing_singleton(self):
        response = self.update_information(
            None,
            church_name="Unexpected Creation",
        )

        self.assertEqual(
            response.status_code,
            404,
        )

        self.assertFalse(ChurchInformation.objects.exists())

    # ---------------------------------------------------------
    # Strict request validation
    # ---------------------------------------------------------

    def test_invalid_configuration_requests_are_rejected(self):
        cases = (
            {"church_name": ""},
            {"church_name": "x" * 201},
            {"email": "invalid-email"},
            {"phone": "1" * 31},
            {"website": "javascript:alert(1)"},
            {"website": "ftp://example.com"},
            {"website": "https://user:pass@example.com"},
            {"unknown_field": "unexpected"},
            {"id": 99},
            {"updated_at": "2026-12-07T00:00:00Z"},
            {"expected_updated_at": "invalid-date"},
        )

        for changes in cases:
            with self.subTest(changes=changes):
                payload = configuration_payload()

                payload.update(changes)

                response = self.client.put(
                    CHURCH_INFORMATION_URL,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    400,
                )

        self.assertFalse(ChurchInformation.objects.exists())

        self.assertEqual(
            configuration_audits().count(),
            0,
        )

    def test_invalid_nested_configuration_is_rejected(self):
        cases = (
            {
                "service_times": [
                    {"day": "Sunday"},
                ],
            },
            {
                "service_times": [
                    {"day": "", "time": "09:00"},
                ],
            },
            {
                "service_times": [
                    {
                        "day": "Sunday",
                        "time": "09:00",
                        "unexpected": True,
                    },
                ],
            },
            {
                "service_times": [
                    {"day": "Sunday", "time": "09:00"} for _ in range(31)
                ],
            },
            {
                "social_links": [
                    {"platform": "Facebook"},
                ],
            },
            {
                "social_links": [
                    {
                        "platform": "Facebook",
                        "url": "javascript:alert(1)",
                    },
                ],
            },
        )

        for changes in cases:
            with self.subTest(changes=changes):
                payload = configuration_payload()

                payload.update(changes)

                response = self.client.put(
                    CHURCH_INFORMATION_URL,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    400,
                )

        self.assertFalse(ChurchInformation.objects.exists())

    def test_wrong_json_types_and_missing_version_are_rejected(self):
        cases = (
            {"church_name": 123},
            {"is_published": "true"},
            {"is_published": 1},
            {"description": None},
            {"service_times": "Sunday"},
            {"social_links": {}},
        )

        for changes in cases:
            with self.subTest(changes=changes):
                payload = configuration_payload()

                payload.update(changes)

                response = self.client.put(
                    CHURCH_INFORMATION_URL,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    400,
                )

        payload = configuration_payload()

        payload.pop("expected_updated_at")

        response = self.client.put(
            CHURCH_INFORMATION_URL,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

        self.assertFalse(ChurchInformation.objects.exists())

    # ---------------------------------------------------------
    # Public API compatibility
    # ---------------------------------------------------------

    def test_public_response_remains_backward_compatible(self):
        payload = configuration_payload()

        payload["is_published"] = True

        response = self.client.put(
            CHURCH_INFORMATION_URL,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            201,
        )

        response = APIClient().get(
            PUBLIC_URL,
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            set(response.data),
            {
                "church_name",
                "description",
                "address",
                "phone",
                "email",
                "website",
                "service_times",
                "social_links",
                "updated_at",
            },
        )

    # ---------------------------------------------------------
    # Audit integrity
    # ---------------------------------------------------------

    def test_audit_correlation_id_is_preserved(self):
        correlation_id = uuid4()

        response = self.client.put(
            CHURCH_INFORMATION_URL,
            configuration_payload(),
            format="json",
            HTTP_X_CORRELATION_ID=str(correlation_id),
        )

        self.assertEqual(
            response.status_code,
            201,
        )

        event = configuration_audits().get()

        self.assertEqual(
            event.correlation_id,
            correlation_id,
        )

    def test_audit_failure_rolls_back_configuration_update(self):
        data = self.create_information()

        with patch(
            "apps.church_info.services."
            "church_information_service."
            "AuditService.record_event",
            side_effect=RuntimeError("Simulated audit failure"),
        ):
            response = self.update_information(
                data["updated_at"],
                church_name="Must Not Persist",
            )

        self.assertEqual(
            response.status_code,
            500,
        )

        information = ChurchInformation.objects.get()

        self.assertEqual(
            information.church_name,
            data["church_name"],
        )

        self.assertEqual(
            configuration_audits().count(),
            1,
        )

    def test_unsupported_configuration_mutations_are_rejected(self):
        self.create_information()

        cases = (
            ("delete", CHURCH_INFORMATION_URL),
            ("post", CHURCH_INFORMATION_URL),
            ("post", CONFIGURATION_URL),
            ("put", CONFIGURATION_URL),
            ("patch", CONFIGURATION_URL),
        )

        for method, url in cases:
            with self.subTest(
                method=method,
                url=url,
            ):
                response = getattr(
                    self.client,
                    method,
                )(
                    url,
                    {},
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    405,
                )

        self.assertEqual(
            ChurchInformation.objects.count(),
            1,
        )

        self.assertEqual(
            configuration_audits().count(),
            1,
        )


@skipUnlessDBFeature("has_select_for_update")
class ConfigurationConcurrencyTests(TransactionTestCase):
    """Verify competing configuration writes on PostgreSQL."""

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("These tests require PostgreSQL.")

        # Preserve the role definitions expected by the test suite
        # after TransactionTestCase database flushes.
        for code in (
            "ADMINISTRATOR",
            "PASTOR",
            "ZONE_LEADER",
        ):
            Role.objects.get_or_create(
                code=code,
                defaults={
                    "name": code.replace("_", " ").title(),
                },
            )

        self.admin_a = create_account(
            "configuration-concurrency-a",
            ("ADMINISTRATOR",),
        )

        self.admin_b = create_account(
            "configuration-concurrency-b",
            ("ADMINISTRATOR",),
        )

    def run_competing_writes(
        self,
        payload_a,
        payload_b,
        *,
        partial,
    ):
        barrier = Barrier(2)

        def worker(
            account_id,
            payload,
        ):
            close_old_connections()

            try:
                actor = User.objects.get(
                    pk=account_id,
                )

                try:
                    with transaction.atomic():
                        with connection.cursor() as cursor:
                            cursor.execute("SET LOCAL lock_timeout = '10s'")

                            cursor.execute("SET LOCAL statement_timeout = '15s'")

                        barrier.wait(
                            timeout=15,
                        )

                        information, _ = ChurchInformationService.save_information(
                            actor=actor,
                            payload=payload,
                            partial=partial,
                        )

                        return (
                            "saved",
                            information.church_name,
                        )

                except ConfigurationConflict:
                    return (
                        "conflict",
                        None,
                    )

            finally:
                connections.close_all()

        with ThreadPoolExecutor(
            max_workers=2,
        ) as executor:
            future_a = executor.submit(
                worker,
                self.admin_a.pk,
                payload_a,
            )

            future_b = executor.submit(
                worker,
                self.admin_b.pk,
                payload_b,
            )

            return [
                future_a.result(timeout=40),
                future_b.result(timeout=40),
            ]

    def assert_single_winner(self, results):
        self.assertEqual(
            sorted(result[0] for result in results),
            ["conflict", "saved"],
        )

        winner = next(result[1] for result in results if result[0] == "saved")

        information = ChurchInformation.objects.get()

        self.assertEqual(
            information.church_name,
            winner,
        )

        self.assertEqual(
            ChurchInformation.objects.count(),
            1,
        )

    def test_concurrent_creation_produces_one_singleton(self):
        payload_a = configuration_payload()

        payload_a["church_name"] = "Church Created by A"

        payload_b = configuration_payload()

        payload_b["church_name"] = "Church Created by B"

        results = self.run_competing_writes(
            payload_a,
            payload_b,
            partial=False,
        )

        self.assert_single_winner(
            results,
        )

        self.assertEqual(
            configuration_audits().count(),
            1,
        )

    def test_concurrent_updates_prevent_lost_changes(self):
        information, _ = ChurchInformationService.save_information(
            actor=self.admin_a,
            payload=configuration_payload(),
        )

        version = information.updated_at.isoformat()

        results = self.run_competing_writes(
            {
                "expected_updated_at": version,
                "church_name": "Concurrent Update A",
            },
            {
                "expected_updated_at": version,
                "church_name": "Concurrent Update B",
            },
            partial=True,
        )

        self.assert_single_winner(
            results,
        )

        self.assertEqual(
            configuration_audits().count(),
            2,
        )
