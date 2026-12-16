import base64
from io import BytesIO

from django.db import transaction
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models.profile_photo import ProfilePhoto
from apps.accounts.models.users import User
from apps.accounts.views.profile_view import CanManageOwnProfile
from apps.audit.models.audit_log import AuditLog
from apps.audit.services.audit_service import AuditService


MAX_UPLOAD = 5 * 1024 * 1024
MAX_EDGE = 4096
MAX_STORED = 262144


def normalize_photo(upload):
    if not upload or not 0 < upload.size <= MAX_UPLOAD:
        raise ValidationError({"photo": "Upload a photo no larger than 5 MB."})
    try:
        with Image.open(upload, formats=["JPEG", "PNG", "WEBP"]) as image:
            if (
                not 0 < image.width <= MAX_EDGE
                or not 0 < image.height <= MAX_EDGE
                or getattr(image, "is_animated", False)
            ):
                raise ValueError("Unsupported dimensions or animation")
            image.load()
            oriented = ImageOps.exif_transpose(image)
            oriented.thumbnail((256, 256), Image.Resampling.LANCZOS)
            rgba = oriented.convert("RGBA")
            clean = Image.new("RGB", rgba.size, "white")
            clean.paste(rgba, mask=rgba.getchannel("A"))
            buffer = BytesIO()
            clean.save(buffer, format="JPEG", quality=85, optimize=True)
            result = buffer.getvalue()
    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        SyntaxError,
        Image.DecompressionBombError,
    ) as exc:
        raise ValidationError(
            {
                "photo": "Choose a valid JPEG, PNG or WebP image up to 4096 pixels per side."
            }
        ) from exc
    if len(result) > MAX_STORED:
        raise ValidationError({"photo": "The processed photo is too large."})
    return result


def photo_data(user_id, photo=None):
    return {
        "id": str(user_id),
        "photo": (
            base64.b64encode(bytes(photo.image_bytes)).decode("ascii")
            if photo
            else None
        ),
    }


def lock_current_user(request):
    user = (
        User.objects.select_for_update()
        .filter(pk=request.user.pk, is_active=True)
        .first()
    )
    if (
        user is None
        or not user.role_assignments.filter(
            revoked_at__isnull=True, role__code__in=CanManageOwnProfile.allowed_roles
        ).exists()
    ):
        raise PermissionDenied("An active staff account is required.")
    return user


def audit_change(user, before, after):
    # Never put raw image bytes or a data URL in the audit trail.
    AuditService.record_event(
        actor=user,
        entity_type="User",
        entity_id=user.pk,
        action=AuditLog.Action.UPDATE,
        before_data={"profile_photo_present": before},
        after_data={"profile_photo_present": after},
    )


class PersonalPhotoView(APIView):
    permission_classes = [CanManageOwnProfile]
    parser_classes = [MultiPartParser]
    http_method_names = ["get", "put", "delete", "head", "options"]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response

    def get(self, request):
        photo = ProfilePhoto.objects.filter(user_id=request.user.pk).first()
        return Response(photo_data(request.user.pk, photo))

    def put(self, request):
        if (
            set(request.data) != {"photo"}
            or len(request.data.getlist("photo")) != 1
            or len(request.FILES.getlist("photo")) != 1
        ):
            raise ValidationError(
                {"photo": "Supply exactly one photo and no other fields."}
            )
        content = normalize_photo(request.FILES["photo"])
        with transaction.atomic():
            user = lock_current_user(request)
            previous = ProfilePhoto.objects.filter(user=user).first()
            if previous is not None and bytes(previous.image_bytes) == content:
                return Response(photo_data(user.pk, previous))
            photo, created = ProfilePhoto.objects.update_or_create(
                user=user, defaults={"image_bytes": content}
            )
            audit_change(user, not created, True)
            return Response(photo_data(user.pk, photo))

    @transaction.atomic
    def delete(self, request):
        if request.data:
            raise ValidationError("No fields are accepted for photo removal.")
        user = lock_current_user(request)
        deleted, _ = ProfilePhoto.objects.filter(user=user).delete()
        if deleted:
            audit_change(user, True, False)
        return Response(photo_data(user.pk))
