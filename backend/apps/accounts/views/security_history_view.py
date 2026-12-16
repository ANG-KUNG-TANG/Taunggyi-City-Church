from datetime import timedelta

from django.core.paginator import Paginator
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.accounts.models.security_event import SecurityEvent
from apps.accounts.services.security_event_service import RETENTION_DAYS
from apps.accounts.views.session_view import SessionView
from django.db import transaction


class SecurityHistoryView(SessionView):
    http_method_names = ["get", "head", "options"]

    @transaction.atomic
    def get(self, request):
        user, _, _, now = self.locked_context(request)
        params = request.query_params
        if set(params) - {"kind", "days", "page"} or any(
            len(v) != 1 for _, v in params.lists()
        ):
            raise ValidationError("Unsupported or repeated filters.")
        kind = params.get("kind", "all")
        days = params.get("days", "30")
        page = params.get("page", "1")
        if kind not in {"all", *SecurityEvent.Kind.values} or days not in {
            "7",
            "30",
            str(RETENTION_DAYS),
        }:
            raise ValidationError("Invalid history filter.")
        if not page.isascii() or not page.isdecimal() or len(page) > 7 or int(page) < 1:
            raise ValidationError("Invalid page.")
        rows = SecurityEvent.objects.filter(
            user=user, occurred_at__gte=now - timedelta(days=int(days))
        )
        if kind != "all":
            rows = rows.filter(kind=kind)
        paginator = Paginator(rows, 10)
        result = paginator.get_page(int(page))
        return Response(
            {
                "page": result.number,
                "page_count": paginator.num_pages,
                "total": paginator.count,
                "events": [
                    {
                        "id": str(row.pk),
                        "kind": row.kind,
                        "browser": row.browser,
                        "operating_system": row.operating_system,
                        "count": row.count,
                        "occurred_at": row.occurred_at,
                    }
                    for row in result.object_list
                ],
            }
        )
