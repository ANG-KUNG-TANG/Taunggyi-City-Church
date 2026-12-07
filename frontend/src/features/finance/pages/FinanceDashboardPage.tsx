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
import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import { Button } from "@/components/ui/Button";

function formatDecimalAmount(amount: DecimalString): string {
  const [integerPart, fractionalPart] = amount.split(".");
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return fractionalPart !== undefined
    ? `${formattedInteger}.${fractionalPart}`
    : formattedInteger;
}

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
        <Badge variant="success">Authorised</Badge>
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
                {formatDecimalAmount(amount)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-4 text-sm text-text-secondary">
          No authorised totals available.
        </p>
      )}
    </Card>
  );
}

interface PendingCountCardProps {
  title: string;
  count: number;
}

function PendingCountCard({ title, count }: PendingCountCardProps) {
  return (
    <Card className="h-full">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-text-secondary">{title}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-text-primary">
            {count}
          </p>
        </div>

        <Badge variant={count > 0 ? "warning" : "success"}>
          {count > 0 ? "Pending" : "Clear"}
        </Badge>
      </div>
    </Card>
  );
}

export default function FinanceDashboardPage() {
  const summaryQuery = useFinancialSummary();
  const pendingQuery = usePendingAuthorisationsReport();
  const navigate = useNavigate();
  const { language } = useLanguage();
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
            Finance Management
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Monitor church donations, fund transactions, and financial
            authorisations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => navigate("/finance/donations")}>
            Manage Donations
          </Button>
          <Link
            to="/finance/audit-history"
            className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
          >
            {audit.financial}
          </Link>
          <Badge variant="info">Financial Overview</Badge>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Confirmed Financial Summary
          </h2>
          <p className="text-sm text-text-secondary">
            Authorised financial totals, displayed separately by currency.
          </p>
        </div>
        {summaryQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label="Loading financial summary" />
          </div>
        ) : summaryQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">
                Unable to load the financial summary. Please try again.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void summaryQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : summary ? (
          <>
            <p className="text-xs text-text-secondary">
              Reporting period: {summary.start_date ?? "All available dates"}
              {" — "}
              {summary.end_date ?? "Present"}
            </p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <FinancialTotalCard
                title="Donations"
                description="Authorised donation income"
                totals={summary.confirmed.donations}
              />

              <FinancialTotalCard
                title="Fund Income"
                description="Authorised fund income"
                totals={summary.confirmed.fund_income}
              />

              <FinancialTotalCard
                title="Fund Expenses"
                description="Authorised fund expenses"
                totals={summary.confirmed.fund_expenses}
              />
            </div>
          </>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">
              No financial summary is currently available.
            </p>
          </Card>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              Pending Authorisations
            </h2>
            <p className="text-sm text-text-secondary">
              Financial records awaiting an authorisation decision.
            </p>
          </div>

          {pendingQuery.isSuccess && (
            <Badge variant={totalPending > 0 ? "warning" : "success"}>
              {totalPending} pending record{totalPending === 1 ? "" : "s"}
            </Badge>
          )}
        </div>

        {pendingQuery.isLoading ? (
          <div className="flex justify-center rounded-xl border border-border bg-white p-10">
            <Spinner size="lg" label="Loading pending authorisations" />
          </div>
        ) : pendingQuery.isError ? (
          <Card>
            <div className="space-y-3">
              <p className="text-sm text-red-700">
                Unable to load pending authorisations. Please try again.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void pendingQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : pending ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <PendingCountCard
              title="Pending Donations"
              count={pendingDonations}
            />

            <PendingCountCard
              title="Pending Fund Transactions"
              count={pendingFundTransactions}
            />

            <PendingCountCard
              title="Pending Adjustments"
              count={pendingAdjustments}
            />
          </div>
        ) : (
          <Card>
            <p className="text-sm text-text-secondary">
              No pending authorisation information is currently available.
            </p>
          </Card>
        )}
      </section>

      <section>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Financial Control</CardTitle>
              <CardDescription>
                Overview of the financial management principles applied by this
                system.
              </CardDescription>
            </div>
          </CardHeader>

          <ul className="list-inside list-disc space-y-2 text-sm text-text-secondary">
            <li>
              Only authorised financial records contribute to confirmed
              financial totals.
            </li>
            <li>
              Different currencies are displayed independently and are never
              combined without an approved conversion process.
            </li>
            <li>
              Pending records remain separate until an authorisation decision is
              made.
            </li>
            <li>
              Authorised financial records must be corrected through financial
              adjustments rather than direct modification.
            </li>
          </ul>
        </Card>
      </section>
    </div>
  );
}
