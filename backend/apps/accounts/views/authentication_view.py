from collections.abc import Mapping

from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware, get_token
from django.utils.cache import add_never_cache_headers

from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    PermissionDenied,
    ValidationError,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from common.jwt.jwt_backend import JWTBackend, TokenType
from common.security.bot_protection import verify_login_challenge
from common.security.throttling import enforce

from apps.accounts.serializers.authentication_serializer import (
    LoginSerializer,
    RefreshSerializer,
)
from apps.accounts.services.authentication_service import (
    AuthenticationService,
)

COOKIE_TRANSPORT_HEADER = "X-Auth-Transport"
COOKIE_TRANSPORT_VALUE = "cookie"


def _is_cookie_transport(request):
    return request.headers.get(COOKIE_TRANSPORT_HEADER) == COOKIE_TRANSPORT_VALUE


def _enforce_csrf(request):
    """
    Explicitly enforce CSRF protection for cookie-based authentication.

    DRF marks APIView callbacks as csrf_exempt, so the standard
    csrf_protect decorator on dispatch is insufficient here.
    """
    middleware = CsrfViewMiddleware(lambda django_request: None)

    failure_response = middleware.process_view(
        request._request,
        lambda django_request: None,
        (),
        {},
    )

    if failure_response is not None:
        raise PermissionDenied("CSRF verification failed.")


def _set_refresh_cookie(response, refresh_token):
    response.set_cookie(
        key=settings.AUTH_REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=settings.AUTH_REFRESH_COOKIE_MAX_AGE,
        path=settings.AUTH_REFRESH_COOKIE_PATH,
        domain=settings.AUTH_REFRESH_COOKIE_DOMAIN,
        secure=settings.AUTH_REFRESH_COOKIE_SECURE,
        httponly=settings.AUTH_REFRESH_COOKIE_HTTPONLY,
        samesite=settings.AUTH_REFRESH_COOKIE_SAMESITE,
    )


def _clear_refresh_cookie(response):
    response.delete_cookie(
        key=settings.AUTH_REFRESH_COOKIE_NAME,
        path=settings.AUTH_REFRESH_COOKIE_PATH,
        domain=settings.AUTH_REFRESH_COOKIE_DOMAIN,
        samesite=settings.AUTH_REFRESH_COOKIE_SAMESITE,
    )


class AuthenticationResponseView(APIView):
    """Prevent browser and intermediary caching of authentication responses."""

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        add_never_cache_headers(response)
        return response


class CSRFView(AuthenticationResponseView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        get_token(request._request)

        return Response(
            {"detail": "CSRF cookie initialized."},
            status=status.HTTP_200_OK,
        )


class LoginView(AuthenticationResponseView):
    permission_classes = [AllowAny]

    def post(self, request):
        cookie_transport = _is_cookie_transport(request)

        if cookie_transport:
            _enforce_csrf(request)

        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Reserve an account attempt before password verification to prevent races.
        # Same policy applies to known and unknown accounts.
        enforce("login-account", serializer.validated_data["email"].strip().lower(), 5, 300)
        verify_login_challenge(request.data.get("turnstile_token"))

        tokens = AuthenticationService.login(
            email=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
            **(
                {"user_agent": request.META["HTTP_USER_AGENT"]}
                if request.META.get("HTTP_USER_AGENT")
                else {}
            ),
        )

        response_data = tokens.copy()

        if cookie_transport:
            response_data.pop("refresh_token", None)

        response = Response(
            response_data,
            status=status.HTTP_200_OK,
        )

        if cookie_transport:
            _set_refresh_cookie(response, tokens["refresh_token"])

        return response


class RefreshView(AuthenticationResponseView):
    permission_classes = [AllowAny]

    def post(self, request):
        cookie_transport = _is_cookie_transport(request)

        if cookie_transport:
            _enforce_csrf(request)

            refresh_token = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE_NAME)

            if not refresh_token:
                raise AuthenticationFailed("Authentication failed.")

            if not isinstance(request.data, Mapping):
                raise ValidationError("Expected an object.")
            expected_session = request.data.get("session_id")
            if expected_session is not None:
                if not isinstance(expected_session, str) or not expected_session:
                    raise ValidationError({"session_id": "Invalid session identifier."})
                valid, payload = JWTBackend.get_instance().verify_token_sync(
                    refresh_token, TokenType.REFRESH
                )
                if (
                    not valid
                    or not payload
                    or payload.get("session_id") != expected_session
                ):
                    raise AuthenticationFailed("Authentication session changed.")
        else:
            serializer = RefreshSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            refresh_token = serializer.validated_data["refresh_token"]

        tokens = AuthenticationService.refresh(
            refresh_token=refresh_token,
        )

        response_data = tokens.copy()

        if cookie_transport:
            response_data.pop("refresh_token", None)

        response = Response(
            response_data,
            status=status.HTTP_200_OK,
        )

        if cookie_transport:
            _set_refresh_cookie(response, tokens["refresh_token"])

        return response


class LogoutView(AuthenticationResponseView):
    """
    Revoke the authenticated session and clear the browser refresh cookie.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        cookie_transport = _is_cookie_transport(request)

        if cookie_transport:
            _enforce_csrf(request)

        user_id = str(request.user.pk)
        session_id = getattr(request, "session_id", None)

        if not session_id:
            return Response(
                {"detail": "Authenticated session information is missing."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        AuthenticationService.logout(
            user_id=user_id,
            session_id=session_id,
        )

        response = Response(
            {"detail": "Successfully logged out."},
            status=status.HTTP_200_OK,
        )

        if cookie_transport:
            _clear_refresh_cookie(response)

        return response


class CookieLogoutView(AuthenticationResponseView):
    """End the browser cookie session even when its access token has expired."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        _enforce_csrf(request)
        if not isinstance(request.data, Mapping):
            raise ValidationError("Expected an object.")
        expected_session = request.data.get("session_id")
        if expected_session is not None and (
            not isinstance(expected_session, str) or not expected_session
        ):
            raise ValidationError({"session_id": "Invalid session identifier."})

        refresh_token = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE_NAME)
        if refresh_token:
            valid, payload = JWTBackend.get_instance().verify_token_sync(
                refresh_token, TokenType.REFRESH
            )
            if valid and payload:
                if (
                    expected_session is not None
                    and payload["session_id"] != expected_session
                ):
                    # Do not revoke or delete another tab's newer session.
                    return Response(
                        {"detail": "Authentication session changed."},
                        status=status.HTTP_409_CONFLICT,
                    )
                AuthenticationService.logout(
                    user_id=payload["sub"], session_id=payload["session_id"]
                )

        response = Response({"detail": "Successfully logged out."})
        _clear_refresh_cookie(response)
        return response
