from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed

from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.services.security_event_service import record_security_event
from apps.accounts.services.session_metadata import classify_user_agent
from apps.tcc.models.refresh_token import RefreshToken
from common.jwt.jwt_backend import JWTBackend


class AuthenticationService:
    """Business logic for authentication and session management."""

    @staticmethod
    def login(email: str, password: str, user_agent: str = "") -> dict:
        User = get_user_model()
        browser, operating_system = classify_user_agent(user_agent)
        # Commit failed-attempt history before returning the existing generic 401.
        # Keep password verification and token issuance under the A.7 user lock.
        with transaction.atomic():
            user = User.objects.select_for_update().filter(email__iexact=email).first()
            if user is None:
                make_password(password)
            elif not user.check_password(password) or not user.is_active:
                if user.is_active:
                    record_security_event(
                        user,
                        SecurityEvent.Kind.LOGIN_FAILED,
                        browser=browser,
                        operating_system=operating_system,
                    )
            else:
                jwt_backend = JWTBackend.get_instance()
                try:
                    tokens = jwt_backend.create_tokens_sync(user_id=str(user.pk))
                except ValueError:
                    raise AuthenticationFailed(
                        "Unable to authenticate this account."
                    ) from None
                RefreshToken.objects.filter(
                    user=user, session_id=tokens["session_id"]
                ).update(
                    browser=browser,
                    operating_system=operating_system,
                    session_started_at=F("created_at"),
                )
                record_security_event(
                    user,
                    SecurityEvent.Kind.LOGIN_SUCCESS,
                    browser=browser,
                    operating_system=operating_system,
                )
                return tokens
        raise AuthenticationFailed("Invalid email or password.")

    @staticmethod
    def refresh(refresh_token: str) -> dict:
        """Validate and rotate a refresh token."""
        jwt_backend = JWTBackend.get_instance()
        try:
            return jwt_backend.refresh_tokens_sync(refresh_token=refresh_token)
        except ValueError:
            raise AuthenticationFailed("Authentication failed.") from None

    @staticmethod
    @transaction.atomic
    def logout(user_id: str, session_id: str) -> int:
        """Revoke a session and record only a real active-session logout."""
        User = get_user_model()
        user = User.objects.select_for_update().filter(pk=user_id).first()
        if user is None:
            return 0
        record = RefreshToken.objects.filter(
            user=user,
            session_id=session_id,
            revoked_at__isnull=True,
            consumed_at__isnull=True,
            expires_at__gt=timezone.now(),
        ).first()
        count = JWTBackend.get_instance().revoke_session_sync(
            user_id=user_id, session_id=session_id
        )
        if count and record is not None:
            record_security_event(
                user,
                SecurityEvent.Kind.LOGOUT,
                browser=record.browser,
                operating_system=record.operating_system,
            )
        return count
