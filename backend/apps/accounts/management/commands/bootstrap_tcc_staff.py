"""Create the first staff account on a fresh database, via a trusted shell."""

from getpass import getpass

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService


class Command(BaseCommand):
    help = "Create the first staff account on an empty TCC database."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)
        parser.add_argument(
            "--role", choices=["ADMINISTRATOR", "PASTOR"], default="ADMINISTRATOR"
        )

    def handle(self, *args, **options):
        if User.objects.exists():
            raise CommandError("Database already contains users; bootstrap refused.")
        email = options["email"].strip().lower()
        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError("Enter a valid email address.") from exc
        password = getpass("New staff password: ")
        if len(password) < 12 or password != getpass("Confirm password: "):
            raise CommandError(
                "Passwords must match and contain at least 12 characters."
            )
        try:
            validate_password(password, user=User(email=email))
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc
        with transaction.atomic():
            # Lock all role rows consistently to serialize competing bootstraps.
            roles = {
                role.code: role
                for role in Role.objects.select_for_update().order_by("pk")
            }
            if User.objects.exists():
                raise CommandError(
                    "Database already contains users; bootstrap refused."
                )
            role = roles.get(options["role"])
            if role is None:
                raise CommandError("Run database migrations before bootstrap.")
            user = User.objects.create_user(email=email, password=password)
            UserRole.objects.create(user=user, role=role)
            AuditService.record_event(
                actor=user,
                entity_type="User",
                entity_id=user.pk,
                action=AuditLog.Action.CREATE,
                after_data={"operation": "initial_staff_bootstrap", "role": role.code},
            )
        self.stdout.write(self.style.SUCCESS("Initial staff account created."))
