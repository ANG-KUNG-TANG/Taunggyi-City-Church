from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers.preference_serializer import (
    UserPreferenceSerializer,
)


class UserPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserPreferenceSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        serializer = UserPreferenceSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.preferred_language = serializer.validated_data["preferred_language"]

        user.save(update_fields=["preferred_language"])

        return Response(UserPreferenceSerializer(user).data)
