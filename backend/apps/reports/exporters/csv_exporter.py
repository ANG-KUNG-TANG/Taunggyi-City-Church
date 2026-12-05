"""CSV export utilities for operational reports."""

import csv

from django.http import HttpResponse


def export_csv(*, filename, headers, rows):
    """Return CSV content as a downloadable HTTP response."""

    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.write("\ufeff")

    writer = csv.writer(response)
    writer.writerow(headers)
    writer.writerows(rows)

    return response
