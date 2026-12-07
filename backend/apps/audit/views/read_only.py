"""Common HTTP policy for the protected audit read interfaces."""

from rest_framework.permissions import BasePermission
from rest_framework.views import APIView


class DenyAuditAccess(BasePermission):
    def has_permission(self, request, view):
        return False


class AuditReadOnlyAPIView(APIView):
    """Concrete views must declare their existing domain permission class."""

    permission_classes = [DenyAuditAccess]
    http_method_names = ["get", "head", "options"]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response
