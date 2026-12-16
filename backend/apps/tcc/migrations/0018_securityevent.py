import uuid
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tcc", "0017_refreshtoken_session_metadata")]
    operations = [
        migrations.CreateModel(
            name="SecurityEvent",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        primary_key=True,
                        default=uuid.uuid4,
                        editable=False,
                        serialize=False,
                    ),
                ),
                (
                    "kind",
                    models.CharField(
                        max_length=32,
                        choices=[
                            ("login_success", "Successful sign-in"),
                            ("login_failed", "Failed sign-in"),
                            ("logout", "Signed out"),
                            ("password_changed", "Password changed"),
                            ("session_revoked", "Remote session revoked"),
                            ("other_sessions_revoked", "Other sessions revoked"),
                        ],
                    ),
                ),
                ("browser", models.CharField(max_length=20, blank=True, default="")),
                (
                    "operating_system",
                    models.CharField(max_length=20, blank=True, default=""),
                ),
                ("count", models.PositiveIntegerField(default=1)),
                ("occurred_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="security_events",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "account_security_events",
                "ordering": ["-occurred_at", "-id"],
                "indexes": [
                    models.Index(
                        fields=["user", "-occurred_at", "-id"],
                        name="sec_event_user_time_idx",
                    ),
                    models.Index(
                        fields=["occurred_at"], name="sec_event_retention_idx"
                    ),
                ],
            },
        ),
    ]
