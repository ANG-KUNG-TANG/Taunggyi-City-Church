from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404

from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole

from apps.accounts.serializers.staff_serializer import STAFF_ROLE_CODES

from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService


class StaffManagementService:
    """Application service for audited staff account administration."""

    @staticmethod
    def queryset():
        User = get_user_model()

        active_assignments = (
            UserRole.objects.filter(
                revoked_at__isnull=True,
            )
            .select_related("role")
            .order_by("role__code")
        )

        return User.objects.prefetch_related(
            Prefetch(
                "role_assignments",
                queryset=active_assignments,
                to_attr="active_staff_roles",
            )
        ).order_by("email", "id")

    @staticmethod
    def list_accounts(*, search="", status="all"):
        queryset = StaffManagementService.queryset()

        if search:
            queryset = queryset.filter(
                Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
            )

        if status == "active":
            queryset = queryset.filter(is_active=True)

        elif status == "inactive":
            queryset = queryset.filter(is_active=False)

        return queryset

    @staticmethod
    def get_account(account_id):
        return get_object_or_404(
            StaffManagementService.queryset(),
            pk=account_id,
        )

    @staticmethod
    def _lock_administration(actor):
        """
        Serialize staff-management writes and recheck the actor's
        current role within the transaction.

        Future role/lifecycle services must use this same lock.
        """
        Role.objects.select_for_update().get(
            code="ADMINISTRATOR",
        )

        User = get_user_model()

        current_actor = (
            User.objects.select_for_update().filter(pk=actor.pk, is_active=True).first()
        )

        if current_actor is None:
            raise PermissionDenied("An active Administrator is required.")

        if not current_actor.role_assignments.filter(
            role__code="ADMINISTRATOR",
            revoked_at__isnull=True,
        ).exists():
            raise PermissionDenied("An active Administrator is required.")

        return current_actor

    @staticmethod
    def _profile_snapshot(user):
        """Never include passwords, tokens or authentication hashes."""
        return {
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_active": user.is_active,
        }

    @staticmethod
    def create_account(
        *,
        actor,
        email,
        password,
        roles,
        first_name="",
        last_name="",
    ):
        User = get_user_model()

        email = email.strip().lower()

        if (
            not roles
            or len(roles) != len(set(roles))
            or not set(roles).issubset(STAFF_ROLE_CODES)
        ):
            raise ValidationError({"roles": "Invalid initial staff roles."})

        try:
            with transaction.atomic():
                actor = StaffManagementService._lock_administration(actor)

                if User.objects.filter(
                    email__iexact=email,
                ).exists():
                    raise ValidationError(
                        {"email": ("An account with this email " "already exists.")}
                    )

                role_objects = list(
                    Role.objects.filter(
                        code__in=roles,
                    ).order_by("code")
                )

                if len(role_objects) != len(roles):
                    raise ValidationError({"roles": "A requested role is unavailable."})

                candidate = User(
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                )

                try:
                    validate_password(
                        password,
                        user=candidate,
                    )

                except DjangoValidationError as exc:
                    raise ValidationError({"password": exc.messages}) from exc

                account = User.objects.create_user(
                    email=email,
                    password=password,
                    first_name=first_name,
                    last_name=last_name,
                    is_active=True,
                )

                for role in role_objects:
                    UserRole.objects.create(
                        user=account,
                        role=role,
                        assigned_by=actor,
                    )

                AuditService.record_event(
                    actor=actor,
                    entity_type="User",
                    entity_id=account.pk,
                    action=AuditLog.Action.CREATE,
                    after_data=StaffManagementService._profile_snapshot(account),
                )

                AuditService.record_event(
                    actor=actor,
                    entity_type="User",
                    entity_id=account.pk,
                    action=AuditLog.Action.ROLE_CHANGE,
                    before_data={"roles": []},
                    after_data={
                        "roles": [role.code for role in role_objects],
                    },
                )

        except IntegrityError:
            # Database constraints remain the final integrity barrier.
            if User.objects.filter(email__iexact=email).exists():
                raise ValidationError(
                    {"email": "An account with this email already exists."}
                ) from None

            raise

        return StaffManagementService.get_account(account.pk)

    @staticmethod
    @transaction.atomic
    def update_account(*, actor, account_id, changes):
        actor = StaffManagementService._lock_administration(actor)

        User = get_user_model()

        account = get_object_or_404(
            User.objects.select_for_update(),
            pk=account_id,
        )

        if not changes or not set(changes).issubset({"first_name", "last_name"}):
            raise ValidationError("Only staff names may be edited here.")

        before_data = StaffManagementService._profile_snapshot(account)

        changed_fields = []

        for field, value in changes.items():
            if getattr(account, field) != value:
                setattr(account, field, value)
                changed_fields.append(field)

        if changed_fields:
            account.save(update_fields=changed_fields)

            AuditService.record_event(
                actor=actor,
                entity_type="User",
                entity_id=account.pk,
                action=AuditLog.Action.UPDATE,
                before_data=before_data,
                after_data=StaffManagementService._profile_snapshot(account),
            )

        return StaffManagementService.get_account(account.pk)
