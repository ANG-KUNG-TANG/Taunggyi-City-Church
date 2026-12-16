import uuid

from django.db import models
from django.contrib.auth.models import AbstractBaseUser

from ..user_manager import UserManager


class User(AbstractBaseUser):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    email = models.EmailField(unique=True)

    first_name = models.CharField(
        max_length=150,
        blank=True,
    )

    last_name = models.CharField(
        max_length=150,
        blank=True,
    )

    display_name = models.CharField(max_length=150, blank=True, default="")
    phone_number = models.CharField(max_length=40, blank=True, default="")
    biography = models.CharField(max_length=500, blank=True, default="")

    workspace_theme = models.CharField(
        max_length=6,
        choices=[("light", "Light"), ("dark", "Dark"), ("system", "System")],
        default="light",
    )
    workspace_density = models.CharField(
        max_length=11,
        choices=[("compact", "Compact"), ("comfortable", "Comfortable")],
        default="compact",
    )
    sidebar_collapsed = models.BooleanField(default=False)
    reduce_motion = models.BooleanField(default=False)
    notify_announcements = models.BooleanField(default=True)
    notify_activities = models.BooleanField(default=True)
    notify_administration = models.BooleanField(default=False)

    class Language(models.TextChoices):
        ENGLISH = "en", "English"
        BURMESE = "my", "Burmese"

    preferred_language = models.CharField(
        max_length=2,
        choices=Language.choices,
        default=Language.ENGLISH,
    )
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        app_label = "tcc"
        db_table = "users"
        ordering = ["email"]
        verbose_name = "User"
        verbose_name_plural = "Users"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(preferred_language__in=["en", "my"]),
                name="user_preferred_language_valid_ck",
            ),
        ]

    def __str__(self):
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name or self.email
