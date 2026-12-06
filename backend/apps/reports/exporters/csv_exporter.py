"""CSV export utilities for operational reports."""

import csv
import re

from django.http import HttpResponse


FORMULA_PREFIX = re.compile(r"^[\s\x00-\x20]*[=+\-@]")


def safe_csv_value(value):
    """Prevent spreadsheet applications from evaluating CSV values as formulas."""

    if isinstance(value, str) and FORMULA_PREFIX.match(value):
        return f"'{value}"

    return value


def export_csv(*, filename, headers, rows):
    """Return a formula-safe CSV response for download."""

    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.write("\ufeff")

    writer = csv.writer(response)
    writer.writerow([safe_csv_value(value) for value in headers])
    writer.writerows([safe_csv_value(value) for value in row] for row in rows)

    return response
