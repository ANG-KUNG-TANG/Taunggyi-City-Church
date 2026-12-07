from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework.exceptions import (
    PermissionDenied,
    ValidationError,
)

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole

from apps.accounts.serializers.staff_serializer import (
    STAFF_ROLE_CODES,
)

from apps.accounts.services.staff_management_service import (
    StaffManagementService,
)

from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService

from apps.tcc.models.refresh_token import RefreshToken


class StaffLifecycleService:
    """
    Audited account status and role management.

    The shared administration lock serializes staff-management
    changes. User-row locks coordinate changes with JWT issuance.
    """

    @staticmethod
    def _lock_target(actor, account_id):
        actor = StaffManagementService._lock_administration(actor)

        User = get_user_model()

        account = get_object_or_404(
            User.objects.select_for_update(),
            pk=account_id,
        )

        if actor.pk == account.pk:
            raise PermissionDenied(
                "Administrators cannot change their own "
                "account status or role assignments."
            )

        return actor, account

    @staticmethod
    def _active_roles(account):
        return sorted(
            set(
                UserRole.objects.filter(
                    user=account,
                    revoked_at__isnull=True,
                ).values_list(
                    "role__code",
                    flat=True,
                )
            )
        )

    @staticmethod
    def _require_another_administrator(account):
        """
        Preserve at least one other active Administrator.
        """
        User = get_user_model()

        another_exists = (
            User.objects.filter(
                is_active=True,
                role_assignments__role__code="ADMINISTRATOR",
                role_assignments__revoked_at__isnull=True,
            )
            .exclude(pk=account.pk)
            .exists()
        )

        if not another_exists:
            raise ValidationError(
                "The last active Administrator cannot "
                "be deactivated or lose the Administrator role."
            )

    @staticmethod
    def _revoke_sessions(account):
        """
        Revoke all existing refresh-token records.

        JWTAuthentication also checks session validity, so old
        access tokens cannot continue using revoked sessions.
        """
        return RefreshToken.objects.filter(
            user=account,
            revoked_at__isnull=True,
        ).update(
            revoked_at=timezone.now(),
        )

    @staticmethod
    @transaction.atomic
    def set_active(*, actor, account_id, is_active):
        actor, account = StaffLifecycleService._lock_target(
            actor,
            account_id,
        )

        if account.is_active == is_active:
            return StaffManagementService.get_account(account.pk)

        roles = StaffLifecycleService._active_roles(account)

        if is_active and not set(roles).intersection(STAFF_ROLE_CODES):
            raise ValidationError(
                "Assign at least one supported staff role "
                "before activating this account."
            )

        if not is_active and "ADMINISTRATOR" in roles:
            StaffLifecycleService._require_another_administrator(account)

        before_data = {
            "is_active": account.is_active,
        }

        account.is_active = is_active

        account.save(
            update_fields=["is_active"],
        )

        StaffLifecycleService._revoke_sessions(account)

        AuditService.record_event(
            actor=actor,
            entity_type="User",
            entity_id=account.pk,
            action=AuditLog.Action.UPDATE,
            before_data=before_data,
            after_data={
                "is_active": account.is_active,
            },
        )

        return StaffManagementService.get_account(account.pk)

    @staticmethod
    @transaction.atomic
    def change_role(
        *,
        actor,
        account_id,
        role,
        action,
    ):
        if action not in ("assign", "revoke"):
            raise ValidationError({"action": "Invalid role operation."})

        if role not in STAFF_ROLE_CODES:
            raise ValidationError({"role": "Unsupported staff role."})

        actor, account = StaffLifecycleService._lock_target(
            actor,
            account_id,
        )

        role_object = get_object_or_404(
            Role.objects.all(),
            code=role,
        )

        before_roles = StaffLifecycleService._active_roles(account)

        assignments = UserRole.objects.filter(
            user=account,
            role=role_object,
            revoked_at__isnull=True,
        )

        if action == "assign":
            if role in before_roles:
                return StaffManagementService.get_account(account.pk)

            UserRole.objects.create(
                user=account,
                role=role_object,
                assigned_by=actor,
            )

        else:
            if role not in before_roles:
                return StaffManagementService.get_account(account.pk)

            remaining_roles = set(before_roles) - {role}

            if account.is_active and not remaining_roles.intersection(STAFF_ROLE_CODES):
                raise ValidationError(
                    "An active account must retain at least "
                    "one supported staff role. Deactivate "
                    "the account before revoking its final role."
                )

            if account.is_active and role == "ADMINISTRATOR":
                StaffLifecycleService._require_another_administrator(account)

            assignments.update(
                revoked_at=timezone.now(),
            )

        after_roles = StaffLifecycleService._active_roles(account)

        StaffLifecycleService._revoke_sessions(account)

        AuditService.record_event(
            actor=actor,
            entity_type="User",
            entity_id=account.pk,
            action=AuditLog.Action.ROLE_CHANGE,
            before_data={
                "roles": before_roles,
            },
            after_data={
                "roles": after_roles,
                "changed_role": role,
                "operation": action,
            },
        )

        return StaffManagementService.get_account(account.pk)

    @staticmethod
    def role_history(account_id):
        account = StaffManagementService.get_account(account_id)

        return (
            UserRole.objects.filter(
                user=account,
            )
            .select_related("role")
            .order_by("-assigned_at", "-id")
        )
