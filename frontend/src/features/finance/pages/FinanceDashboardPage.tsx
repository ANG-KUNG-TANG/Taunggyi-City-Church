import {
  useFinanceLabels,
  formatFinanceAmount,
  formatFinanceDate,
} from "@/features/finance/i18n/financeLabels";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import {
  useFinancialSummary,
  usePendingAuthorisationsReport,
} from "@/features/finance/hooks/useFinance";
import type { DecimalString } from "@/features/finance/types/finance.types";
import { Link, useNavigate } from "react-router-dom";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import { Button } from "@/components/ui/Button";

interface FinancialTotalCardProps {
  title: string;
  description: string;
  totals: Record<string, DecimalString>;
}

function FinancialTotalCard({
  title,
  description,
  totals,
}: FinancialTotalCardProps) {
  const { l, locale } = useFinanceLabels();
  const currencies = Object.entries(totals).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge variant="success">{l.authorised}</Badge>
      </CardHeader>

      {currencies.length > 0 ? (
        <div className="space-y-3">
          {currencies.map(([currency, amount]) => (
            <div
              key={currency}
              className="flex items-center justify-between gap-3 border-b border-border pb-2 last:border-0 last:pb-0"
            >
              <span className="text-sm font-medium text-text-secondary">
                {currency}
              </span>
              <span className="text-lg font-semibold tabular-nums text-text-primary">
                {formatFinanceAmount(amount, locale)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-4 text-sm text-text-secondary">{l.noTotals}</p>
      )}
    </Card>
  );
}

interface PendingCountCardProps {
  title: string;
  count: number;
}

function PendingCountCard({ title, count }: PendingCountCardProps) {
  const { l, locale } = useFinanceLabels();
  return (
    <Card className="h-full">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-secondary">{title}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-text-primary">
            {new Intl.NumberFormat(locale).format(count)}
          </p>
        </div>

        <Badge variant={count > 0 ? "warning" : "success"}>
          {count > 0 ? l.pending : l.clear}
        </Badge>
      </div>
    </Card>
  );
}

export default function FinanceDashboardPage() {
  const summaryQuery = useFinancialSummary();
  const pendingQuery = usePendingAuthorisationsReport();
  const navigate = useNavigate();
  const { language, l, locale, formatMessage } = useFinanceLabels();
  const audit = auditLabels[language];

  const summary = summaryQuery.data;
  const pending = pendingQuery.data?.pending;

  const pendingDonations = pending?.donations.length ?? 0;
  const pendingFundTransactions = pending?.fund_transactions.length ?? 0;
  const pendingAdjustments = pending?.adjustments.length ?? 0;

  const totalPending =
    pendingDonations + pendingFundTransactions + pendingAdjustments;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {l.financeManagement}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {l.financeDescription}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => navigate("/finance/donations")}>
            {l.manageDonations}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/finance/fund-transactions")}
          >
            {l.manageFunds}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/finance/authorisations")}
          >
            {l.manageAuthorisations}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/finance/history")}
          >
            {l.historyManagement}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/finance/adjustments")}
          >
            {l.adjustmentManagement}
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/finance/reports")}
          >
            {l.frTitle}
          </Button>
          <Link
            to="/finance/audit-history"
            className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
          >
            {audit.financial}
          </Link>
          <Badge variant="info">{l.financialOverview}</Badge>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            {l.confirmedSummary}
          </h2>
          <p className="text-sm text-text-secondary">{l.summaryDescription}</p>
        </div>
        {summaryQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label={l.loadingSummary} />
          </div>
        ) : summaryQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">{l.loadSummaryError}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void summaryQuery.refetch()}
              >
                {l.retry}
              </Button>
            </div>
          </Card>
        ) : summary ? (
          <>
            <p className="text-xs text-text-secondary">
              {formatMessage(l.reportingPeriod, {
                start: summary.start_date
                  ? formatFinanceDate(summary.start_date, locale)
                  : l.allDates,
                end: summary.end_date
                  ? formatFinanceDate(summary.end_date, locale)
                  : l.untilPresent,
              })}
            </p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <FinancialTotalCard
                title={l.donations}
                description={l.donationIncome}
                totals={summary.confirmed.donations}
              />

              <FinancialTotalCard
                title={l.fundIncome}
                description={l.fundIncomeDescription}
                totals={summary.confirmed.fund_income}
              />

              <FinancialTotalCard
                title={l.fundExpenses}
                description={l.fundExpensesDescription}
                totals={summary.confirmed.fund_expenses}
              />
            </div>
          </>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">{l.noSummary}</p>
          </Card>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              {l.pendingAuthorisations}
            </h2>
            <p className="text-sm text-text-secondary">
              {l.pendingDescription}
            </p>
          </div>

          {pendingQuery.isSuccess && (
            <Badge variant={totalPending > 0 ? "warning" : "success"}>
              {formatMessage(
                totalPending === 1 ? l.pendingOne : l.pendingMany,
                { count: totalPending },
              )}
            </Badge>
          )}
        </div>

        {pendingQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label={l.loadingPending} />
          </div>
        ) : pendingQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">{l.loadPendingError}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void pendingQuery.refetch()}
              >
                {l.retry}
              </Button>
            </div>
          </Card>
        ) : pending ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <PendingCountCard
              title={l.pendingDonations}
              count={pendingDonations}
            />

            <PendingCountCard
              title={l.pendingFunds}
              count={pendingFundTransactions}
            />

            <PendingCountCard
              title={l.pendingAdjustments}
              count={pendingAdjustments}
            />
          </div>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">{l.noPending}</p>
          </Card>
        )}
      </section>

      <section>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{l.financialControl}</CardTitle>
              <CardDescription>{l.controlDescription}</CardDescription>
            </div>
          </CardHeader>

          <ul className="list-inside list-disc space-y-2 text-sm text-text-secondary">
            <li>{l.confirmedRule}</li>
            <li>{l.currencyRule}</li>
            <li>{l.pendingRule}</li>
            <li>{l.adjustmentRule}</li>
          </ul>
        </Card>
      </section>
    </div>
  );
}
