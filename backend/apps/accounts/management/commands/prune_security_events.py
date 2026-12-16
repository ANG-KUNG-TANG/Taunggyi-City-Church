from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.services.security_event_service import RETENTION_DAYS


class Command(BaseCommand):
    help = "Count or remove expired private account security events (not audit logs)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--delete",
            action="store_true",
            help="Actually delete events older than the retention window.",
        )

    def handle(self, *args, **options):
        expired = SecurityEvent.objects.filter(
            occurred_at__lt=timezone.now() - timedelta(days=RETENTION_DAYS)
        )
        if options["delete"]:
            count, _ = expired.delete()
            self.stdout.write(f"Deleted {count} expired security events.")
        else:
            self.stdout.write(
                f"Dry run: {expired.count()} expired security events. Pass --delete to remove them."
            )
