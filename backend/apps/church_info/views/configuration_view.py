"""Administrator-only system configuration API endpoints."""

from uuid import UUID

from django.conf import settings
from django.contrib.auth import get_user_model

from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import JSONParser
from rest_framework.response import Response

from apps.accounts.views.staff_management_view import (
    AdministrationAPIView,
)

from apps.church_info.models.church_information import (
    ChurchInformation,
)

from apps.church_info.serializers.configuration_serializers import (
    ChurchInformationConfigurationSerializer,
)

from apps.church_info.services.church_information_service import (
    ChurchInformationService,
)

from apps.finance.models import (
    Donation,
    FinancialCategory,
    FundTransaction,
)

from apps.finance.models.donation import currency_validator


def get_correlation_id(request):
    """Validate the optional audit correlation header."""

    value = request.headers.get("X-Correlation-ID")

    if value is None:
        return None

    try:
        return UUID(value)

    except (TypeError, ValueError, AttributeError):
        raise ValidationError(
            {
                "X-Correlation-ID": ("A valid UUID is required."),
            }
        ) from None


class SystemConfigurationView(AdministrationAPIView):
    """Expose only approved, read-only system configuration."""

    http_method_names = [
        "get",
        "head",
        "options",
    ]

    def get(self, request):
        User = get_user_model()

        information = ChurchInformation.objects.filter(
            pk=1,
        ).first()

        return Response(
            {
                "church_information": {
                    "configured": information is not None,
                    "is_published": (
                        information.is_published if information is not None else False
                    ),
                },
                "regional": {
                    "timezone": settings.TIME_ZONE,
                    "use_timezone": settings.USE_TZ,
                    "supported_languages": list(User.Language.values),
                    "default_language": User._meta.get_field(
                        "preferred_language"
                    ).default,
                },
                "financial": {
                    "currency_code_pattern": (currency_validator.regex.pattern),
                    "currency_code_max_length": (
                        Donation._meta.get_field("currency_code").max_length
                    ),
                    "payment_method_max_length": (
                        Donation._meta.get_field("payment_method").max_length
                    ),
                    "fund_transaction_types": list(
                        FundTransaction.TransactionType.values
                    ),
                    "category_scopes": list(FinancialCategory.Scope.values),
                },
                "system": {
                    "application": "Taunggyi City Church",
                    "api_version": "v1",
                    "database_engine": (
                        settings.DATABASES["default"]["ENGINE"].rsplit(".", 1)[-1]
                    ),
                },
            }
        )


class ChurchInformationConfigurationView(AdministrationAPIView):
    """Retrieve, create or update private church configuration."""

    parser_classes = [
        JSONParser,
    ]

    http_method_names = [
        "get",
        "put",
        "patch",
        "head",
        "options",
    ]

    def get(self, request):
        information = ChurchInformationService.get_information()

        serializer = ChurchInformationConfigurationSerializer(
            information,
        )

        return Response(
            serializer.data,
        )

    def put(self, request):
        return self.save_information(
            request,
            partial=False,
        )

    def patch(self, request):
        return self.save_information(
            request,
            partial=True,
        )

    def save_information(self, request, *, partial):
        information, created = ChurchInformationService.save_information(
            actor=request.user,
            payload=request.data,
            partial=partial,
            correlation_id=get_correlation_id(request),
        )

        serializer = ChurchInformationConfigurationSerializer(
            information,
        )

        return Response(
            serializer.data,
            status=(status.HTTP_201_CREATED if created else status.HTTP_200_OK),
        )
