from django.conf import settings
from django.db import models


class ProfilePhoto(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="profile_photo",
    )
    image_bytes = models.BinaryField(max_length=262144, editable=False)

    class Meta:
        app_label = "tcc"
        db_table = "profile_photos"
