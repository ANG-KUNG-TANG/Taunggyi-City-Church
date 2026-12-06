import os

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.zones.models.zones import Zone, ZoneLeaderAssignment
from apps.zones.services.zone_service import (
    assign_zone_leader,
    create_zone,
)


DEMO_USERS = (
    {
        "email": "pastor.test@tcc.local",
        "first_name": "Pastor",
        "last_name": "Demo",
        "role": "PASTOR",
    },
    {
        "email": "admin.test@tcc.local",
        "first_name": "Administrator",
        "last_name": "Demo",
        "role": "ADMINISTRATOR",
    },
    {
        "email": "leader.test@tcc.local",
        "first_name": "Zone Leader",
        "last_name": "Demo",
        "role": "ZONE_LEADER",
    },
)


class Command(BaseCommand):
    help = "Create local development demo accounts and their role assignments."

    def _check_local_database(self):
        if not settings.DEBUG:
            raise CommandError(
                "Refusing to seed demo accounts because DEBUG is not enabled."
            )

        database = settings.DATABASES.get("default")
        if not database:
            raise CommandError("The default database configuration is missing.")

        if database.get("ENGINE") != "django.db.backends.postgresql":
            raise CommandError(
                "This command requires the local PostgreSQL development " "database."
            )

        host = database.get("HOST", "").lower()
        if host not in ("127.0.0.1", "localhost", "::1"):
            raise CommandError(
                "Refusing to seed accounts on a non-local database host."
            )

        database_name = str(database.get("NAME", "")).lower()
        if any(word in database_name for word in ("prod", "production", "live")):
            raise CommandError(
                "Refusing to seed accounts into a production-like database."
            )

    def _get_password(self):
        password = os.environ.get("TCC_DEMO_PASSWORD", "")

        if len(password) < 12:
            raise CommandError(
                "Set TCC_DEMO_PASSWORD to a password of at least 12 " "characters."
            )

        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc

        return password

    def _get_or_create_user(self, details, password):
        matches = User.objects.filter(email__iexact=details["email"])

        if matches.count() > 1:
            raise CommandError(
                f"Multiple accounts match {details['email']}. " "Resolve this manually."
            )

        user = matches.first()

        if user:
            if not user.is_active:
                raise CommandError(
                    f"{details['email']} already exists but is inactive. "
                    "No existing account was changed."
                )

            self.stdout.write(f"Preserving existing account: {user.email}")
            return user

        user = User.objects.create_user(
            email=details["email"],
            password=password,
            first_name=details["first_name"],
            last_name=details["last_name"],
            is_active=True,
        )

        self.stdout.write(self.style.SUCCESS(f"Created account: {user.email}"))
        return user

    def _ensure_role(self, user, role, assigned_by=None):
        existing = UserRole.objects.filter(
            user=user,
            role=role,
            revoked_at__isnull=True,
        ).exists()

        if existing:
            self.stdout.write(
                f"Preserving existing active role {role.code}: {user.email}"
            )
            return

        UserRole.objects.create(
            user=user,
            role=role,
            assigned_by=assigned_by,
        )

        self.stdout.write(self.style.SUCCESS(f"Assigned {role.code} to {user.email}"))

    def _get_or_create_demo_zone(self, pastor):
        matches = Zone.objects.filter(name__iexact="Demo Zone")

        if matches.count() > 1:
            raise CommandError(
                "Multiple zones match 'Demo Zone'. Resolve this manually."
            )

        zone = matches.first()

        if zone:
            if not zone.is_active:
                raise CommandError(
                    "'Demo Zone' exists but is inactive. "
                    "It will not be reactivated automatically."
                )

            self.stdout.write("Using existing active zone: Demo Zone")
            return zone

        zone = create_zone(
            name="Demo Zone",
            description="Local development zone for dashboard testing.",
            actor=pastor,
        )

        self.stdout.write(self.style.SUCCESS("Created Demo Zone with an audit record."))
        return zone

    def _ensure_zone_assignment(self, zone, leader, pastor):
        existing = ZoneLeaderAssignment.objects.filter(
            zone=zone,
            user=leader,
            effective_to__isnull=True,
        ).exists()

        if existing:
            self.stdout.write("Preserving existing open-ended Demo Zone assignment.")
            return

        assign_zone_leader(
            zone=zone,
            user=leader,
            actor=pastor,
            effective_from=timezone.now(),
        )

        self.stdout.write(
            self.style.SUCCESS(
                "Assigned leader.test@tcc.local to Demo Zone with an audit " "record."
            )
        )

    @transaction.atomic
    def handle(self, *args, **options):
        self._check_local_database()
        password = self._get_password()

        roles = {}
        for role_code in ("PASTOR", "ADMINISTRATOR", "ZONE_LEADER"):
            try:
                roles[role_code] = Role.objects.get(code=role_code)
            except Role.DoesNotExist as exc:
                raise CommandError(
                    f"Required system role {role_code} does not exist. "
                    "Run the project migrations first."
                ) from exc

        users = {}
        for details in DEMO_USERS:
            users[details["role"]] = self._get_or_create_user(
                details,
                password,
            )

        pastor = users["PASTOR"]
        admin = users["ADMINISTRATOR"]
        leader = users["ZONE_LEADER"]

        self._ensure_role(pastor, roles["PASTOR"])
        self._ensure_role(admin, roles["ADMINISTRATOR"], assigned_by=pastor)
        self._ensure_role(leader, roles["ZONE_LEADER"], assigned_by=pastor)

        zone = self._get_or_create_demo_zone(pastor)
        self._ensure_zone_assignment(zone, leader, pastor)

        self.stdout.write("")
        self.stdout.write(self.style.SUCCESS("Demo user seeding completed."))
        self.stdout.write("Accounts:")
        self.stdout.write("  admin.test@tcc.local       ADMINISTRATOR")
        self.stdout.write("  pastor.test@tcc.local      PASTOR")
        self.stdout.write("  leader.test@tcc.local      ZONE_LEADER")
        self.stdout.write("Zone: Demo Zone")
        self.stdout.write(
            "Existing account passwords were not changed. "
            "New account passwords were not displayed."
        )
