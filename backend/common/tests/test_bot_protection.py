from unittest.mock import patch

from django.test import SimpleTestCase, override_settings
from rest_framework.exceptions import PermissionDenied

from common.security.bot_protection import verify_login_challenge
from common.security.throttling import SecurityUnavailable


@override_settings(
    TCC_TURNSTILE_REQUIRED=True,
    TCC_TURNSTILE_SECRET="test-secret",
    TCC_TURNSTILE_HOSTNAMES=["church.test"],
)
class BotProtectionTests(SimpleTestCase):
    def test_missing_token_denied(self):
        with self.assertRaises(PermissionDenied):
            verify_login_challenge("")

    @patch("common.security.bot_protection.urlopen")
    def test_wrong_hostname_denied(self, open_mock):
        response = open_mock.return_value.__enter__.return_value
        response.read.return_value = (
            b'{"success":true,"hostname":"wrong.test","action":"login"}'
        )
        with self.assertRaises(PermissionDenied):
            verify_login_challenge("token")

    @patch("common.security.bot_protection.claim_challenge", return_value=False)
    @patch("common.security.bot_protection.urlopen")
    def test_replayed_token_denied(self, open_mock, _):
        response = open_mock.return_value.__enter__.return_value
        response.read.return_value = (
            b'{"success":true,"hostname":"church.test","action":"login"}'
        )
        with self.assertRaises(PermissionDenied):
            verify_login_challenge("token")

    @patch("common.security.bot_protection.claim_challenge", return_value=True)
    @patch("common.security.bot_protection.urlopen")
    def test_valid_token_accepted(self, open_mock, _):
        response = open_mock.return_value.__enter__.return_value
        response.read.return_value = (
            b'{"success":true,"hostname":"church.test","action":"login"}'
        )
        verify_login_challenge("token")

    @patch("common.security.bot_protection.urlopen", side_effect=OSError)
    def test_provider_failure_denied(self, _):
        with self.assertRaises(SecurityUnavailable):
            verify_login_challenge("token")
