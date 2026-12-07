"""Transactional and audited church information configuration."""

from uuid import NAMESPACE_URL, uuid5

from django.db import transaction

from rest_framework.exceptions import (
    APIException,
    NotFound,
    PermissionDenied,
)

from apps.accounts.services.staff_management_service import (
    StaffManagementService,
)

from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService

from apps.church_info.models.church_information import (
    ChurchInformation,
)

from apps.church_info.serializers.configuration_serializers import (
    CHURCH_INFORMATION_FIELDS,
    ChurchInformationFieldsSerializer,
    ChurchInformationWriteSerializer,
)


CHURCH_INFORMATION_ENTITY_TYPE = "ChurchInformation"

# ChurchInformation has integer primary key 1.
# AuditLog requires a UUID.
# This deterministic identifier permanently maps that singleton
# to its audit entity without changing either database schema.
CHURCH_INFORMATION_AUDIT_ID = uuid5(
    NAMESPACE_URL,
    "urn:tcc:church-information:1",
)


class ConfigurationConflict(APIException):
    """A configuration version no longer matches the current record."""

    status_code = 409

    default_detail = (
        "Church information has changed. "
        "Reload the current configuration before saving again."
    )

    default_code = "configuration_conflict"


class ChurchInformationService:
    """Manage the existing singleton through audited operations."""

    @staticmethod
    def get_information():
        information = ChurchInformation.objects.filter(
            pk=1,
        ).first()

        if information is None:
            raise NotFound("Church information has not been configured.")

        return information

    @staticmethod
    def snapshot(information):
        """Return explicitly approved configuration fields only."""

        return {
            field_name: getattr(information, field_name)
            for field_name in CHURCH_INFORMATION_FIELDS
        }

    @staticmethod
    @transaction.atomic
    def save_information(
        *,
        actor,
        payload,
        partial=False,
        correlation_id=None,
    ):
        """Create or update the singleton with conflict protection."""

        if actor is None or not actor.is_authenticated or actor.pk is None:
            raise PermissionDenied("An active Administrator is required.")

        # Serialize configuration writes, including first creation.
        #
        # A singleton row cannot be locked before it exists.
        # The existing Administrator role lock protects that case.
        #
        # The same helper also rechecks the actor's current role
        # and active account status inside the transaction.
        actor = StaffManagementService._lock_administration(
            actor,
        )

        serializer = ChurchInformationWriteSerializer(
            data=payload,
            context={"patch": partial},
        )

        serializer.is_valid(
            raise_exception=True,
        )

        changes = dict(serializer.validated_data)

        expected_updated_at = changes.pop("expected_updated_at")

        information = ChurchInformation.objects.select_for_update().filter(pk=1).first()

        # -----------------------------------------------------
        # Initial creation
        # -----------------------------------------------------

        if information is None:
            if partial:
                raise NotFound("Church information has not been configured.")

            if expected_updated_at is not None:
                raise ConfigurationConflict()

            information = ChurchInformation(
                **changes,
            )

            information.save(
                force_insert=True,
            )

            AuditService.record_event(
                actor=actor,
                entity_type=CHURCH_INFORMATION_ENTITY_TYPE,
                entity_id=CHURCH_INFORMATION_AUDIT_ID,
                action=AuditLog.Action.CREATE,
                before_data=None,
                after_data=ChurchInformationService.snapshot(
                    information,
                ),
                correlation_id=correlation_id,
            )

            return information, True

        # -----------------------------------------------------
        # Existing record
        # -----------------------------------------------------

        if expected_updated_at != information.updated_at:
            raise ConfigurationConflict()

        before_data = ChurchInformationService.snapshot(
            information,
        )

        # Validate the resulting complete configuration.
        # PATCH cannot publish an invalid legacy configuration.
        candidate = {
            **before_data,
            **changes,
        }

        complete_serializer = ChurchInformationFieldsSerializer(
            data=candidate,
        )

        complete_serializer.is_valid(
            raise_exception=True,
        )

        changed_fields = []

        for field_name in changes:
            value = complete_serializer.validated_data[field_name]

            if getattr(information, field_name) != value:
                setattr(
                    information,
                    field_name,
                    value,
                )

                changed_fields.append(
                    field_name,
                )

        # No-op requests do not alter the timestamp or audit log.
        if not changed_fields:
            return information, False

        information.save(
            update_fields=[
                *changed_fields,
                "updated_at",
            ],
        )

        action = AuditLog.Action.UPDATE

        if not before_data["is_published"] and information.is_published:
            action = AuditLog.Action.PUBLISH

        AuditService.record_event(
            actor=actor,
            entity_type=CHURCH_INFORMATION_ENTITY_TYPE,
            entity_id=CHURCH_INFORMATION_AUDIT_ID,
            action=action,
            before_data=before_data,
            after_data=ChurchInformationService.snapshot(
                information,
            ),
            correlation_id=correlation_id,
        )

        return information, False
