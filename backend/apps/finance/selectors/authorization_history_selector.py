"""Read existing authorization decisions for exactly one financial target."""

from apps.finance.models.financial_authorization import FinancialAuthorization


TARGET_FIELDS = {
    "Donation": "donation_id",
    "FundTransaction": "fund_transaction_id",
    "FinancialAdjustment": "adjustment_id",
}


def get_authorization_history(*, entity_type, entity_id):
    target_field = TARGET_FIELDS[entity_type]
    return FinancialAuthorization.objects.filter(**{target_field: entity_id}).order_by(
        "-decided_at", "-id"
    )
