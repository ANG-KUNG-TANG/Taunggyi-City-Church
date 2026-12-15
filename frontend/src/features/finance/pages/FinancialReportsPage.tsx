import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import {
  isAuditDenied,
  useAuditScope,
} from "@/features/audit/hooks/useAuditReview";
import { isAuditDate } from "@/features/audit/utils/auditFormatting";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import {
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  useFinanceLabels,
} from "@/features/finance/i18n/financeLabels";
import { financeService } from "@/features/finance/services/financeService";
import type {
  DailyDonationReportResponse,
  DailyFundReportResponse,
  MonthlyDonationReportResponse,
  MonthlyIncomeReportResponse,
} from "@/features/finance/types/finance.types";

type ReportKind =
  "dailyDonations" | "dailyFunds" | "monthlyDonations" | "monthlyIncome";
type Period = { kind: ReportKind; date: string; month: string };
type Report =
  | { kind: "dailyDonations"; value: DailyDonationReportResponse }
  | { kind: "dailyFunds"; value: DailyFundReportResponse }
  | { kind: "monthlyDonations"; value: MonthlyDonationReportResponse }
  | { kind: "monthlyIncome"; value: MonthlyIncomeReportResponse };
const daily = (kind: ReportKind) =>
  kind === "dailyDonations" || kind === "dailyFunds";
export function validReportPeriod(period: Period) {
  return daily(period.kind)
    ? isAuditDate(period.date)
    : /^\d{4}-(0[1-9]|1[0-2])$/.test(period.month) &&
        !period.month.startsWith("0000");
}
function initialPeriod(): Period {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return { kind: "dailyDonations", date, month: date.slice(0, 7) };
}
async function readReport(period: Period): Promise<Report> {
  const [year, month] = period.month.split("-").map(Number);
  switch (period.kind) {
    case "dailyDonations":
      return {
        kind: period.kind,
        value: await financeService.getDailyDonationReport(period.date),
      };
    case "dailyFunds":
      return {
        kind: period.kind,
        value: await financeService.getDailyFundReport(period.date),
      };
    case "monthlyDonations":
      return {
        kind: period.kind,
        value: await financeService.getMonthlyDonationReport(year, month),
      };
    case "monthlyIncome":
      return {
        kind: period.kind,
        value: await financeService.getMonthlyIncomeReport(year, month),
      };
  }
}

export function FinancialReportsPage() {
  const { allowed, scope } = useAuditScope("financial");
  const { l } = useFinanceLabels();
  if (!allowed) return <p role="alert">{l.accessDenied}</p>;
  return <ReportsContent key={JSON.stringify(scope)} />;
}
function ReportsContent() {
  const { l, locale, errorMessage } = useFinanceLabels();
  const { allowed, scope, session } = useAuditScope("financial");
  const [draft, setDraft] = useState(initialPeriod);
  const [applied, setApplied] = useState(initialPeriod);
  const query = useQuery({
    queryKey: ["finance", "reports", "workspace", ...scope, applied],
    enabled: allowed && validReportPeriod(applied),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      if (!allowed || signal.aborted || session !== getAuthSessionVersion())
        throw new Error("Session unavailable");
      const result = await readReport(applied);
      if (signal.aborted || session !== getAuthSessionVersion())
        throw new Error("Session changed");
      return result;
    },
  });
  const names: Record<ReportKind, string> = {
    dailyDonations: l.frDailyDonations,
    dailyFunds: l.frDailyFunds,
    monthlyDonations: l.frMonthlyDonations,
    monthlyIncome: l.frMonthlyIncome,
  };
  const changed =
    draft.kind !== applied.kind ||
    (daily(draft.kind)
      ? draft.date !== applied.date
      : draft.month !== applied.month);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validReportPeriod(draft)) return;
    if (changed) setApplied({ ...draft });
    else void query.refetch();
  }
  const periodLabel = daily(applied.kind)
    ? formatFinanceDate(applied.date, locale)
    : new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${applied.month}-01T00:00:00Z`));
  return (
    <div className="min-w-0 space-y-4">
      <Link
        className="text-sm font-medium text-primary hover:underline"
        to="/finance"
      >
        {l.financeManagement}
      </Link>
      <header>
        <h1 className="text-2xl font-bold text-text-primary">{l.frTitle}</h1>
        <p className="text-sm text-text-secondary">{l.frDescription}</p>
      </header>
      <Card padding="sm">
        <form className="w-full max-w-3xl space-y-3" onSubmit={submit}>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              {l.frType}
              <select
                className="block w-full rounded-lg border border-border bg-white p-2"
                value={draft.kind}
                onChange={(e) =>
                  setDraft({ ...draft, kind: e.target.value as ReportKind })
                }
              >
                {Object.entries(names).map(([kind, name]) => (
                  <option key={kind} value={kind}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {daily(draft.kind) ? (
              <label className="space-y-1 text-sm">
                {l.frDate}
                <input
                  className="block w-full rounded-lg border border-border p-2"
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </label>
            ) : (
              <label className="space-y-1 text-sm">
                {l.frMonth}
                <input
                  className="block w-full rounded-lg border border-border p-2"
                  type="month"
                  required
                  value={draft.month}
                  onChange={(e) =>
                    setDraft({ ...draft, month: e.target.value })
                  }
                />
              </label>
            )}
          </div>
          {!validReportPeriod(draft) && <p role="alert">{l.frInvalid}</p>}
          <Button
            type="submit"
            disabled={!validReportPeriod(draft) || query.isFetching}
          >
            {l.frGenerate}
          </Button>
        </form>
      </Card>
      <Card padding="sm" className="min-w-0 space-y-3">
        <h2 className="text-lg font-semibold">
          {names[applied.kind]} — {periodLabel}
        </h2>
        <p className="text-sm text-text-secondary">
          {l.currencyRule} {l.frBasis}
        </p>
        {changed && <p className="text-sm text-text-secondary">{l.frDraft}</p>}
        {query.isError ? (
          <div className="space-y-2">
            <p role="alert">
              {isAuditDenied(query.error)
                ? l.accessDenied
                : errorMessage(query.error, l.frError)}
            </p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {l.retry}
            </Button>
          </div>
        ) : query.isFetching ? (
          <Spinner label={l.frLoading} />
        ) : query.data ? (
          <ReportResults report={query.data} />
        ) : null}
      </Card>
    </div>
  );
}
function ReportResults({ report }: { report: Report }) {
  const { l, locale } = useFinanceLabels();
  const money = (value: string, currency: string) =>
    `${formatFinanceAmount(value, locale)} ${currency}`;
  if (report.value.results.length === 0) return <p>{l.frEmpty}</p>;
  if (report.kind === "monthlyIncome")
    return (
      <>
        <p className="text-sm">{l.frIncomeNote}</p>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr>
                {[
                  l.currencyCode,
                  l.donationIncome,
                  l.fundIncome,
                  l.frTotalIncome,
                ].map((label) => (
                  <th key={label} scope="col" className="p-2 text-left">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.value.results.map((row) => (
                <tr key={row.currency_code} className="border-t border-border">
                  <th scope="row" className="p-2 text-left">
                    {row.currency_code}
                  </th>
                  {[
                    ["donation", row.donation_income],
                    ["fund", row.fund_income],
                    ["total", row.total_income],
                  ].map(([key, value]) => (
                    <td key={key} className="p-2 tabular-nums">
                      {money(value, row.currency_code)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  return (
    <>
      {report.kind === "dailyDonations" && (
        <p className="text-sm">{l.frDailyNote}</p>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {report.value.results.map((row) => {
          const kind =
            "transaction_type" in row
              ? row.transaction_type === "INCOME"
                ? l.fundTypeIncome
                : l.fundTypeExpense
              : "payment_method" in row
                ? row.payment_method
                : "";
          const key = JSON.stringify([
            row.category_id,
            row.currency_code,
            "transaction_type" in row
              ? row.transaction_type
              : "payment_method" in row
                ? row.payment_method
                : null,
          ]);
          const fields = [
            [l.authorised, row.authorised_total],
            [l.pending, row.pending_total],
            [l.rejected, row.rejected_total],
            ...("authorised_adjustment_total" in row
              ? [[l.frAdjustments, row.authorised_adjustment_total]]
              : []),
            [l.frConfirmed, row.confirmed_total],
          ];
          return (
            <section
              key={key}
              className="min-w-0 rounded-lg border border-border p-3 space-y-2"
            >
              <h3 className="font-semibold break-words">
                {row.category_name} · {row.currency_code}
                {kind ? ` · ${kind}` : ""}
              </h3>
              <dl className="space-y-2">
                {fields.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-wrap justify-between gap-2 border-b border-border pb-1"
                  >
                    <dt>{label}</dt>
                    <dd className="font-medium tabular-nums break-all">
                      {money(value, row.currency_code)}
                    </dd>
                  </div>
                ))}
              </dl>
              {"donations" in row && (
                <details>
                  <summary className="cursor-pointer text-sm font-medium">
                    {l.frDonationDetails}
                  </summary>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full min-w-[420px] text-sm">
                      <thead>
                        <tr>
                          {[l.authRecordId, l.date, l.amount, l.status].map(
                            (label) => (
                              <th
                                scope="col"
                                key={label}
                                className="p-2 text-left"
                              >
                                {label}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {row.donations.map((d) => (
                          <tr key={d.id} className="border-t border-border">
                            <td className="p-2 break-all">{d.id}</td>
                            <td className="p-2">
                              {formatFinanceDate(d.transaction_date, locale)}
                            </td>
                            <td className="p-2 tabular-nums">
                              {money(d.amount, d.currency_code)}
                            </td>
                            <td className="p-2">
                              {financeStatusLabel(d.status, l)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
