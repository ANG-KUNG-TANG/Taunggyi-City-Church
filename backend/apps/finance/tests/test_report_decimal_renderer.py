import json
from decimal import Decimal

from django.test import SimpleTestCase

from apps.finance.views.financial_report_views import (
    FinancialReportJSONRenderer,
)


class FinancialReportDecimalRendererTests(SimpleTestCase):
    def test_preserves_exact_nested_decimal_values(self):
        data = {
            "results": [
                {
                    "confirmed_total": Decimal("9999999999999999.30"),
                    "authorised_adjustment_total": Decimal("-0.01"),
                    "pending_total": Decimal("0.00"),
                }
            ],
            "year": 2026,
            "month": 12,
        }
        rendered = json.loads(FinancialReportJSONRenderer().render(data))
        self.assertEqual(
            rendered["results"][0],
            {
                "confirmed_total": "9999999999999999.30",
                "authorised_adjustment_total": "-0.01",
                "pending_total": "0.00",
            },
        )
        self.assertEqual(rendered["year"], 2026)
        self.assertEqual(rendered["month"], 12)

    def test_preserves_existing_strings_and_nulls(self):
        data = {"amount": "12.30", "start_date": None, "results": []}
        self.assertEqual(json.loads(FinancialReportJSONRenderer().render(data)), data)
