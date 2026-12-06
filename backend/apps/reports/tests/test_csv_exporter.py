import csv

from django.test import SimpleTestCase

from apps.reports.exporters.csv_exporter import export_csv


class CSVExporterSafetyTests(SimpleTestCase):
    def test_formula_prefixes_are_neutralised(self):
        dangerous_values = [
            '=HYPERLINK("https://example.com","Click")',
            "+SUM(1,2)",
            "-1+2",
            "@SUM(1,2)",
            "  =1+1",
            "\t=1+1",
        ]

        for value in dangerous_values:
            with self.subTest(value=value):
                response = export_csv(
                    filename="test.csv",
                    headers=["Name"],
                    rows=[[value]],
                )

                content = response.content.decode("utf-8-sig")
                exported_rows = list(csv.reader(content.splitlines()))

                self.assertEqual(exported_rows[1][0], f"'{value}")

    def test_normal_values_are_preserved(self):
        response = export_csv(
            filename="test.csv",
            headers=["Name"],
            rows=[["John Smith"], ["member@example.com"], [123]],
        )

        content = response.content.decode("utf-8-sig")
        exported_rows = list(csv.reader(content.splitlines()))

        self.assertEqual(exported_rows[1][0], "John Smith")
        self.assertEqual(exported_rows[2][0], "member@example.com")
        self.assertEqual(exported_rows[3][0], "123")
