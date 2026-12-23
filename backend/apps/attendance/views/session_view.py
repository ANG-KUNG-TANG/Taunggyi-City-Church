"""
Attendance session API views.
"""

from uuid import UUID

from django.core.exceptions import (
    PermissionDenied as DjangoPermissionDenied,
    ValidationError as DjangoValidationError,
)
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.activities.models.activity import Activity
from apps.attendance.permissions.attendance_permissions import (
    IsAttendanceActor,
    IsAttendancePastor,
)
from apps.attendance.selectors.session_selector import AttendanceSessionSelector
from apps.attendance.models.member_attendance import MemberAttendance
from apps.attendance.selectors.attendance_selector import AttendanceSelector
from apps.attendance.serializers.attendance_serializer import (
    AttendanceCorrectionSerializer,
    MemberAttendanceBulkSerializer,
    MemberAttendanceSerializer,
)
from apps.attendance.serializers.session_serializers import (
    AttendanceSessionCreateSerializer,
    AttendanceSessionSerializer,
    AttendanceSessionUpdateSerializer,
)
from apps.attendance.serializers.visitor_count_serializer import (
    VisitorCountCorrectionSerializer,
    VisitorCountInputSerializer,
    VisitorCountSerializer,
)
from apps.attendance.services.attendance_service import AttendanceService
from apps.zones.models.zones import Zone


def _raise_service_error(exc):
    """Translate Django service exceptions into DRF API exceptions."""
    if isinstance(exc, DjangoValidationError):
        detail = getattr(exc, "message_dict", None) or exc.messages
        raise ValidationError(detail)

    if isinstance(exc, (DjangoPermissionDenied, PermissionError)):
        raise PermissionDenied() from None

    raise exc


def _correlation_id(request):
    """Read and validate the optional X-Request-ID header."""
    value = request.headers.get("X-Request-ID")

    if not value:
        return None

    try:
        return UUID(value)
    except (ValueError, TypeError, AttributeError):
        raise ValidationError({"X-Request-ID": "A valid UUID is required."})


def _get_accessible_session(user, session_id):
    """Return a session only if it is visible to the requesting user."""
    session = AttendanceSessionSelector.get_session_for_user(
        user=user,
        session_id=session_id,
    )

    if session is None:
        raise NotFound("Attendance session not found.")

    return session


class AttendanceSessionListCreateView(APIView):
    """List accessible sessions or create a new DRAFT session."""

    permission_classes = [IsAttendanceActor]

    def get(self, request):
        sessions = (
            AttendanceSessionSelector.get_sessions_for_user(request.user)
            .select_related(
                "activity",
                "zone",
                "created_by",
                "updated_by",
            )
            .order_by(
                "-date",
                "-start_time",
            )
        )

        zone_id = request.query_params.get("zone_id")
        if zone_id:
            sessions = sessions.filter(zone_id=zone_id)

        session_status = request.query_params.get("status")
        if session_status:
            sessions = sessions.filter(status=session_status)

        serializer = AttendanceSessionSerializer(
            sessions,
            many=True,
        )
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = AttendanceSessionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        zone = None
        zone_id = data.get("zone_id")

        if zone_id is not None:
            zone = Zone.objects.filter(pk=zone_id).first()
            if zone is None:
                raise NotFound("Zone not found.")

        activity = None
        activity_id = data.get("activity_id")

        if activity_id is not None:
            activity = Activity.objects.filter(pk=activity_id).first()
            if activity is None:
                raise NotFound("Activity not found.")

        try:
            session = AttendanceService.create_session(
                actor=request.user,
                date=data["date"],
                start_time=data["start_time"],
                scope=data["scope"],
                zone=zone,
                activity=activity,
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            AttendanceSessionSerializer(session).data,
            status=status.HTTP_201_CREATED,
        )


class AttendanceSessionDetailView(APIView):
    """Retrieve or update an accessible session."""

    permission_classes = [IsAttendanceActor]

    def get(self, request, session_id):
        session = _get_accessible_session(
            request.user,
            session_id,
        )

        return Response(
            AttendanceSessionSerializer(session).data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request, session_id):
        session = _get_accessible_session(
            request.user,
            session_id,
        )

        serializer = AttendanceSessionUpdateSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        activity = None
        if "activity_id" in data:
            activity = Activity.objects.filter(pk=data["activity_id"]).first()

            if activity is None:
                raise NotFound("Activity not found.")

        try:
            updated_session = AttendanceService.update_session(
                actor=request.user,
                session_id=session.id,
                date=data.get("date"),
                start_time=data.get("start_time"),
                activity=activity,
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            AttendanceSessionSerializer(updated_session).data,
            status=status.HTTP_200_OK,
        )


class AttendanceSessionOpenView(APIView):
    """Open an accessible DRAFT session."""

    permission_classes = [IsAttendanceActor]

    def post(self, request, session_id):
        _get_accessible_session(request.user, session_id)

        try:
            session = AttendanceService.open_session(
                actor=request.user,
                session_id=session_id,
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            AttendanceSessionSerializer(session).data,
            status=status.HTTP_200_OK,
        )


class AttendanceSessionCloseView(APIView):
    """Close an accessible OPEN session."""

    permission_classes = [IsAttendanceActor]

    def post(self, request, session_id):
        _get_accessible_session(request.user, session_id)

        try:
            session = AttendanceService.close_session(
                actor=request.user,
                session_id=session_id,
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            AttendanceSessionSerializer(session).data,
            status=status.HTTP_200_OK,
        )


class AttendanceSessionRecordsView(APIView):
    """Bulk record or update attendance for an accessible session."""

    permission_classes = [IsAttendanceActor]

    def post(self, request, session_id):
        session = _get_accessible_session(
            request.user,
            session_id,
        )

        serializer = MemberAttendanceBulkSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        try:
            records = AttendanceService.bulk_record_member_attendance(
                actor=request.user,
                session_id=session.id,
                records=serializer.validated_data["records"],
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            MemberAttendanceSerializer(records, many=True).data,
            status=status.HTTP_200_OK,
        )

    def get(self, request, session_id):
        """Retrieve saved member attendance for an accessible session."""

        session = _get_accessible_session(
            request.user,
            session_id,
        )

        records = AttendanceSelector.get_member_records_for_session(
            user=request.user,
            session_id=session.id,
        ).order_by("member__full_name")

        serializer = MemberAttendanceSerializer(
            records,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )


class AttendanceSessionVisitorCountView(APIView):
    """Record or update the aggregate visitor count for a session."""

    permission_classes = [IsAttendanceActor]

    def get_permissions(self):
        permissions = super().get_permissions()
        if self.request.method == "PATCH":
            permissions.append(IsAttendancePastor())
        return permissions

    def patch(self, request, session_id):
        """Correct an existing visitor count after session closure."""
        session = _get_accessible_session(request.user, session_id)
        serializer = VisitorCountCorrectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            visitor_count = AttendanceService.correct_visitor_count(
                actor=request.user,
                session_id=session.id,
                count=serializer.validated_data["count"],
                reason=serializer.validated_data["reason"],
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            VisitorCountSerializer(visitor_count).data,
            status=status.HTTP_200_OK,
        )

    def post(self, request, session_id):
        session = _get_accessible_session(
            request.user,
            session_id,
        )

        serializer = VisitorCountInputSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        try:
            visitor_count = AttendanceService.record_visitor_count(
                actor=request.user,
                session_id=session.id,
                count=serializer.validated_data["count"],
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            VisitorCountSerializer(visitor_count).data,
            status=status.HTTP_200_OK,
        )

    def get(self, request, session_id):
        """Retrieve the saved visitor count for an accessible session."""

        session = _get_accessible_session(
            request.user,
            session_id,
        )

        visitor_count = AttendanceSelector.get_visitor_count_for_session(
            user=request.user,
            session_id=session.id,
        ).first()

        if visitor_count is None:
            return Response(
                None,
                status=status.HTTP_200_OK,
            )

        return Response(
            VisitorCountSerializer(visitor_count).data,
            status=status.HTTP_200_OK,
        )


class AttendanceRecordCorrectionView(APIView):
    """Correct an existing attendance record."""

    permission_classes = [IsAttendanceActor]

    def patch(self, request, record_id):
        serializer = AttendanceCorrectionSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        session_id = (
            MemberAttendance.objects.filter(pk=record_id)
            .values_list("session_id", flat=True)
            .first()
        )

        if session_id is None:
            raise NotFound("Attendance record not found.")

        record = (
            AttendanceSelector.get_member_records_for_session(
                user=request.user,
                session_id=session_id,
            )
            .filter(pk=record_id)
            .first()
        )

        if record is None:
            raise NotFound("Attendance record not found.")

        try:
            corrected = AttendanceService.correct_member_attendance(
                actor=request.user,
                session_id=record.session_id,
                member_id=record.member_id,
                status=serializer.validated_data["status"],
                reason=serializer.validated_data["reason"],
                correlation_id=_correlation_id(request),
            )
        except (
            DjangoValidationError,
            DjangoPermissionDenied,
            PermissionError,
        ) as exc:
            _raise_service_error(exc)

        return Response(
            MemberAttendanceSerializer(corrected).data,
            status=status.HTTP_200_OK,
        )
