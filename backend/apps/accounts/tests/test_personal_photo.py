import base64
from io import BytesIO
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models.profile_photo import ProfilePhoto
from apps.accounts.models.role import Role
from apps.accounts.models.user_role import UserRole
from apps.accounts.models.users import User
from apps.audit.models.audit_log import AuditLog
from common.jwt.jwtauth import JWTAuthentication


def upload(color="red", size=(400, 300)):
    buffer = BytesIO()
    Image.new("RGB", size, color).save(buffer, "PNG")
    return SimpleUploadedFile("avatar.png", buffer.getvalue(), content_type="image/png")


class PersonalPhotoTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="photo@example.com", password="Testing!4826"
        )
        self.other = User.objects.create_user(
            email="other-photo@example.com", password="Testing!4826"
        )
        for account in (self.user, self.other):
            role, _ = Role.objects.get_or_create(
                code="PASTOR", defaults={"name": "Pastor"}
            )
            UserRole.objects.create(user=account, role=role)
        self.client = self.authenticated(self.user)
        self.url = reverse("user-profile-photo")

    def authenticated(self, user):
        tokens = JWTAuthentication().jwt_backend.create_tokens_sync(
            user_id=str(user.pk)
        )
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access_token']}")
        return client

    def put(self, **fields):
        return self.client.put(self.url, fields, format="multipart")

    def test_default_and_anonymous_access(self):
        response = self.client.get(self.url)
        self.assertEqual(response.data, {"id": str(self.user.pk), "photo": None})
        self.assertEqual(response["Cache-Control"], "no-store")
        anonymous = APIClient()
        self.assertEqual(anonymous.get(self.url).status_code, 401)
        self.assertEqual(
            anonymous.put(
                self.url, {"photo": upload()}, format="multipart"
            ).status_code,
            401,
        )
        self.assertEqual(anonymous.delete(self.url).status_code, 401)

    def test_upload_normalizes_and_persists(self):
        response = self.put(photo=upload())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        with Image.open(BytesIO(base64.b64decode(response.data["photo"]))) as image:
            self.assertEqual(image.format, "JPEG")
            self.assertEqual(image.size, (256, 192))
            self.assertFalse(image.getexif())
        self.assertEqual(
            self.authenticated(self.user).get(self.url).data, response.data
        )
        event = AuditLog.objects.get(
            entity_id=self.user.pk, actor=self.user, action=AuditLog.Action.UPDATE
        )
        self.assertEqual(event.before_data, {"profile_photo_present": False})
        self.assertEqual(event.after_data, {"profile_photo_present": True})

    def test_replace_and_delete(self):
        first = self.put(photo=upload()).data["photo"]
        second = self.put(photo=upload("blue")).data["photo"]
        self.assertNotEqual(first, second)
        self.assertEqual(ProfilePhoto.objects.filter(user=self.user).count(), 1)
        self.assertEqual(self.client.delete(self.url).data["photo"], None)
        self.assertFalse(ProfilePhoto.objects.filter(user=self.user).exists())
        self.assertEqual(self.client.delete(self.url).status_code, 200)

    def test_invalid_content_and_limits(self):
        for bad in (
            SimpleUploadedFile("fake.png", b"not an image", content_type="image/png"),
            upload(size=(4097, 1)),
            SimpleUploadedFile("big.png", b"x" * (5 * 1024 * 1024 + 1)),
        ):
            with self.subTest(name=bad.name):
                self.assertEqual(self.put(photo=bad).status_code, 400)
        self.assertFalse(ProfilePhoto.objects.exists())

    def test_account_isolation_and_unknown_fields(self):
        self.assertEqual(
            self.put(photo=upload(), user_id=str(self.other.pk)).status_code, 400
        )
        self.assertEqual(self.put(photo=upload()).status_code, 200)
        other_client = self.authenticated(self.other)
        self.assertIsNone(other_client.get(self.url).data["photo"])
        self.assertEqual(other_client.delete(self.url).status_code, 200)
        self.assertTrue(ProfilePhoto.objects.filter(user=self.user).exists())

    def test_inactive_and_roleless_accounts(self):
        self.user.is_active = False
        self.user.save(update_fields=["is_active"])
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.other.role_assignments.all().delete()
        self.assertEqual(self.authenticated(self.other).get(self.url).status_code, 403)

    def test_audit_failure_rolls_back_replacement(self):
        self.assertEqual(self.put(photo=upload()).status_code, 200)
        before = bytes(ProfilePhoto.objects.get(user=self.user).image_bytes)
        with patch(
            "apps.accounts.views.profile_photo_view.AuditService.record_event",
            side_effect=RuntimeError("audit failed"),
        ):
            self.assertEqual(self.put(photo=upload("blue")).status_code, 500)
        self.assertEqual(
            bytes(ProfilePhoto.objects.get(user=self.user).image_bytes), before
        )

    def test_all_staff_roles(self):
        for code in ("ADMINISTRATOR", "ZONE_LEADER", "PASTOR"):
            with self.subTest(role=code):
                self.other.role_assignments.all().delete()
                role, _ = Role.objects.get_or_create(code=code, defaults={"name": code})
                UserRole.objects.create(user=self.other, role=role)
                client = self.authenticated(self.other)
                self.assertEqual(
                    client.put(
                        self.url, {"photo": upload()}, format="multipart"
                    ).status_code,
                    200,
                )
