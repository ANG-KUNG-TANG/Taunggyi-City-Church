import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { AuthorizationHistory } from "@/features/audit/components/AuthorizationHistory";
import { AuditEventMetadata } from "@/features/audit/components/AuditEventMetadata";
import { AuditPagination } from "@/features/audit/components/AuditPagination";
import {
  isAuditDenied,
  useAuditScope,
  useAuthorizationHistory,
  useFinancialAuditHistory,
} from "@/features/audit/hooks/useAuditReview";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import type {
  DecisionTarget,
  FinancialEntity,
} from "@/features/audit/types/audit.types";
import {
  formatAuditTime,
  isAuditDate,
  labelFor,
} from "@/features/audit/utils/auditFormatting";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import {
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  useFinanceLabels,
} from "@/features/finance/i18n/financeLabels";
import { financeService } from "@/features/finance/services/financeService";
import type {
  Donation,
  FinancialAdjustment,
  FinancialStatus,
  FundTransaction,
} from "@/features/finance/types/finance.types";

type Source = Donation | FundTransaction;
type RecordItem = Source | FinancialAdjustment;
type Filters = {
  status: FinancialStatus | "";
  category: string;
  start: string;
  end: string;
};
const emptyFilters: Filters = { status: "", category: "", start: "", end: "" };
const selectClass =
  "block w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/15";
const kinds: FinancialEntity[] = [
  "Donation",
  "FundTransaction",
  "FinancialAdjustment",
];

// Use the existing finance service but isolate these sensitive read caches by
// account, role and session, as in the financial audit workspace.
function useHistoryRead<T>(
  key: readonly unknown[],
  read: () => Promise<T>,
  enabled = true,
) {
  const { allowed, scope, session } = useAuditScope("financial");
  return useQuery<T>({
    queryKey: ["finance", "transaction-history", ...scope, ...key],
    enabled: allowed && enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const assertCurrent = () => {
        if (!allowed || signal.aborted || getAuthSessionVersion() !== session) {
          throw new Error("Financial history request is no longer current.");
        }
      };
      assertCurrent();
      const data = await read();
      assertCurrent();
      return data;
    },
  });
}

function isAdjustment(record: RecordItem): record is FinancialAdjustment {
  return "adjustment_type" in record;
}
function originalTarget(record: FinancialAdjustment): DecisionTarget | null {
  if (record.donation_id && !record.fund_transaction_id)
    return { entity_type: "Donation", entity_id: record.donation_id };
  if (record.fund_transaction_id && !record.donation_id)
    return {
      entity_type: "FundTransaction",
      entity_id: record.fund_transaction_id,
    };
  return null;
}
async function getRecord(target: DecisionTarget): Promise<RecordItem> {
  if (target.entity_type === "Donation")
    return financeService.getDonation(target.entity_id);
  if (target.entity_type === "FundTransaction")
    return financeService.getFundTransaction(target.entity_id);
  return financeService.getAdjustment(target.entity_id);
}
function validDates(filters: Filters) {
  return (
    (!filters.start || isAuditDate(filters.start)) &&
    (!filters.end || isAuditDate(filters.end)) &&
    (!filters.start || !filters.end || filters.start <= filters.end)
  );
}
function adjustmentDateMatches(record: FinancialAdjustment, filters: Filters) {
  if (!filters.start && !filters.end) return true;
  const created = new Date(record.created_at);
  if (!Number.isFinite(created.getTime())) return false;
  const date = created.toISOString().slice(0, 10);
  return (
    (!filters.start || date >= filters.start) &&
    (!filters.end || date <= filters.end)
  );
}
async function getRecords(
  kind: FinancialEntity,
  filters: Filters,
): Promise<RecordItem[]> {
  const status = filters.status ? { status: filters.status } : {};
  if (kind === "FinancialAdjustment") {
    const records = await financeService.getAdjustments(status);
    return records.filter((record) => adjustmentDateMatches(record, filters));
  }
  const params = {
    ...status,
    ...(filters.category ? { category_id: filters.category } : {}),
    ...(filters.start ? { start_date: filters.start } : {}),
    ...(filters.end ? { end_date: filters.end } : {}),
  };
  return kind === "Donation"
    ? financeService.getDonations(params)
    : financeService.getFundTransactions(params);
}
function Status({ status }: { status: FinancialStatus }) {
  const { l } = useFinanceLabels();
  return (
    <Badge
      variant={
        status === "AUTHORISED"
          ? "success"
          : status === "REJECTED"
            ? "danger"
            : "warning"
      }
    >
      {financeStatusLabel(status, l)}
    </Badge>
  );
}
function Fields({ fields }: { fields: [string, string][] }) {
  return (
    <dl className="grid gap-3 rounded-lg bg-sage/30 p-4 text-sm sm:grid-cols-2">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-text-secondary">{label}</dt>
          <dd className="whitespace-pre-wrap break-words text-text-primary">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function ReadError({ error, retry }: { error: unknown; retry: () => void }) {
  const { l, errorMessage } = useFinanceLabels();
  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-danger">
        {errorMessage(error, l.historyError)}
      </p>
      <Button variant="outline" onClick={retry}>
        {l.tryAgain}
      </Button>
    </div>
  );
}

function HistoryDetail({
  target,
  onClose,
  onSelect,
}: {
  target: DecisionTarget;
  onClose: () => void;
  onSelect: (target: DecisionTarget) => void;
}) {
  const { l, locale, language } = useFinanceLabels();
  const a = auditLabels[language];
  const [decisionPage, setDecisionPage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const detail = useHistoryRead(["detail", target], () => getRecord(target));
  const record =
    detail.isSuccess && detail.data.id === target.entity_id
      ? detail.data
      : undefined;
  const adjustment = record && isAdjustment(record) ? record : undefined;
  const original = adjustment ? originalTarget(adjustment) : null;
  const sourceQuery = useHistoryRead(
    ["original", original],
    async () => {
      if (!original) throw new Error("Missing linked record.");
      const source = await getRecord(original);
      if (isAdjustment(source) || source.id !== original.entity_id)
        throw new Error("Invalid linked record.");
      return source;
    },
    original !== null,
  );
  const source =
    sourceQuery.isSuccess &&
    !sourceQuery.isFetching &&
    sourceQuery.data.id === original?.entity_id
      ? sourceQuery.data
      : undefined;
  const linked = useHistoryRead(
    ["linked", target],
    () =>
      financeService.getAdjustments(
        target.entity_type === "Donation"
          ? { donation_id: target.entity_id }
          : { fund_transaction_id: target.entity_id },
      ),
    target.entity_type !== "FinancialAdjustment" && Boolean(record),
  );
  const decisions = useAuthorizationHistory(
    record ? target : null,
    decisionPage,
  );
  const events = useFinancialAuditHistory({
    entity_type: target.entity_type,
    entity_id: target.entity_id,
    page: eventPage,
    page_size: 20,
  });
  const denied = [
    detail.error,
    sourceQuery.error,
    linked.error,
    decisions.error,
    events.error,
  ].some(isAuditDenied);
  const fields: [string, string][] = record
    ? [
        [l.authRecordId, record.id],
        [l.authRecordType, labelFor(a.entities, target.entity_type)],
        [l.status, financeStatusLabel(record.status, l)],
        [l.historyCreatedBy, record.created_by],
        [l.historyCreatedAt, formatAuditTime(record.created_at, locale)],
        [l.historyUpdatedBy, record.updated_by ?? a.notRecorded],
        [l.historyUpdatedAt, formatAuditTime(record.updated_at, locale)],
      ]
    : [];
  if (record && !isAdjustment(record)) {
    fields.push(
      [l.transactionDate, formatFinanceDate(record.transaction_date, locale)],
      [
        l.amount,
        `${formatFinanceAmount(record.amount, locale)} ${record.currency_code}`,
      ],
      [a.category_id, record.category_id],
      [l.historyAuthorisedBy, record.authorised_by ?? a.notRecorded],
      [
        l.historyAuthorisedAt,
        record.authorised_at
          ? formatAuditTime(record.authorised_at, locale)
          : a.notRecorded,
      ],
    );
    if ("payment_method" in record)
      fields.push(
        [l.paymentMethod, record.payment_method],
        [a.is_anonymous, record.is_anonymous ? a.yes : a.no],
      );
    else
      fields.push([
        l.fundTransactionType,
        labelFor(a.values, record.transaction_type),
      ]);
  }
  if (adjustment)
    fields.push(
      [l.authAdjustmentType, labelFor(a.values, adjustment.adjustment_type)],
      [l.authOriginalId, original?.entity_id ?? a.unavailable],
      [
        l.authDelta,
        `${formatFinanceAmount(adjustment.amount_delta, locale)} ${source?.currency_code ?? `(${l.historyCurrencyUnavailable})`}`,
      ],
      [l.authAdjustmentReason, adjustment.reason],
    );
  return (
    <Card padding="sm">
      <CardHeader>
        <CardTitle>{l.historyDetails}</CardTitle>
        <Button variant="outline" onClick={onClose}>
          {a.close}
        </Button>
      </CardHeader>
      {denied ? (
        <p role="alert">{l.accessDenied}</p>
      ) : detail.isError ? (
        <ReadError error={detail.error} retry={() => void detail.refetch()} />
      ) : detail.isFetching ? (
        <Spinner label={l.authLoadingDetail} />
      ) : !record ? (
        <ReadError error={null} retry={() => void detail.refetch()} />
      ) : (
        <div className="space-y-3">
          <Fields fields={fields} />
          {adjustment && (
            <section aria-label={l.historyOriginal} className="space-y-2">
              <h3 className="font-semibold">{l.historyOriginal}</h3>
              {!original ? (
                <p role="alert">{l.historyCurrencyUnavailable}</p>
              ) : sourceQuery.isError ? (
                <ReadError
                  error={sourceQuery.error}
                  retry={() => void sourceQuery.refetch()}
                />
              ) : sourceQuery.isFetching ? (
                <Spinner label={l.authLoadingDetail} />
              ) : !source ? (
                <ReadError
                  error={null}
                  retry={() => void sourceQuery.refetch()}
                />
              ) : (
                <>
                  <Fields
                    fields={[
                      [
                        l.authRecordType,
                        labelFor(a.entities, original.entity_type),
                      ],
                      [
                        l.authOriginalAmount,
                        `${formatFinanceAmount(source.amount, locale)} ${source.currency_code}`,
                      ],
                      [l.status, financeStatusLabel(source.status, l)],
                    ]}
                  />
                  <Button variant="outline" onClick={() => onSelect(original)}>
                    {l.historyOpenOriginal}
                  </Button>
                </>
              )}
            </section>
          )}
          {!adjustment && (
            <section aria-label={l.historyLinked} className="space-y-3">
              <h3 className="font-semibold">{l.historyLinked}</h3>
              {linked.isError ? (
                <ReadError
                  error={linked.error}
                  retry={() => void linked.refetch()}
                />
              ) : linked.isFetching ? (
                <Spinner label={l.historyLoading} />
              ) : !linked.data?.length ? (
                <p>{l.historyNoLinked}</p>
              ) : (
                linked.data.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-lg border border-border p-3"
                  >
                    <Fields
                      fields={[
                        [l.authRecordId, item.id],
                        [
                          l.authAdjustmentType,
                          labelFor(a.values, item.adjustment_type),
                        ],
                        [l.status, financeStatusLabel(item.status, l)],
                        [
                          l.historyCreatedAt,
                          formatAuditTime(item.created_at, locale),
                        ],
                      ]}
                    />
                    <Button
                      variant="outline"
                      onClick={() =>
                        onSelect({
                          entity_type: "FinancialAdjustment",
                          entity_id: item.id,
                        })
                      }
                    >
                      {l.historyView}
                    </Button>
                  </div>
                ))
              )}
            </section>
          )}
          <AuthorizationHistory
            query={decisions}
            page={decisionPage}
            onPage={setDecisionPage}
          />
          <section
            aria-label={a.results}
            className="space-y-3 rounded-lg border border-border p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{a.results}</h3>
              <Button
                variant="outline"
                disabled={events.isFetching}
                onClick={() => void events.refetch()}
              >
                {a.refresh}
              </Button>
            </div>
            {events.isError ? (
              <ReadError
                error={events.error}
                retry={() => void events.refetch()}
              />
            ) : events.isFetching ? (
              <Spinner label={a.loading} />
            ) : (
              events.data && (
                <>
                  {!events.data.results.length ? (
                    <p>{a.empty}</p>
                  ) : (
                    events.data.results.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <AuditEventMetadata event={event} mode="financial" />
                      </div>
                    ))
                  )}
                  <AuditPagination
                    page={eventPage}
                    count={events.data.count}
                    next={events.data.next}
                    previous={events.data.previous}
                    busy={events.isFetching}
                    onPage={setEventPage}
                  />
                </>
              )
            )}
          </section>
        </div>
      )}
    </Card>
  );
}

function HistoryContent() {
  const { l, locale, language } = useFinanceLabels();
  const a = auditLabels[language];
  const [kind, setKind] = useState<FinancialEntity>("Donation");
  const [search] = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => {
    const next = {
      ...emptyFilters,
      start: search.get("start_date") ?? "",
      end: search.get("end_date") ?? "",
    };
    return validDates(next) ? next : emptyFilters;
  });
  const [selected, setSelected] = useState<DecisionTarget | null>(null);
  const [page, setPage] = useState(1);
  const valid = validDates(filters);
  const query = useHistoryRead(
    ["list", kind, filters],
    () => getRecords(kind, filters),
    valid,
  );
  const categories = useHistoryRead(
    ["categories", kind],
    () =>
      financeService.getFinancialCategories(
        kind === "Donation" ? "DONATION" : "FUND",
      ),
    kind !== "FinancialAdjustment",
  );
  const records = query.isSuccess && valid ? query.data : [];
  const pageCount = Math.max(1, Math.ceil(records.length / 20));
  const currentPage = Math.min(page, pageCount);
  const denied =
    isAuditDenied(query.error) ||
    (kind !== "FinancialAdjustment" && isAuditDenied(categories.error));
  function change<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setSelected(null);
    setPage(1);
  }
  function reset() {
    setFilters(emptyFilters);
    setSelected(null);
    setPage(1);
  }
  return (
    <div className="min-w-0 space-y-4">
      <Link
        to="/finance"
        className="text-sm font-medium text-primary hover:underline"
      >
        {a.backFinancial}
      </Link>
      <header>
        <h1 className="text-2xl font-bold text-text-primary">
          {l.historyManagement}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {l.historyDescription}
        </p>
        <p className="text-sm text-text-secondary">
          {a.readOnly} · {a.timezone}
        </p>
      </header>
      <Card padding="sm">
        <CardHeader className="flex-wrap">
          <CardTitle>{l.historyRecords}</CardTitle>
          <Button
            variant="outline"
            disabled={!valid || query.isFetching}
            onClick={() => {
              setSelected(null);
              void query.refetch();
              if (kind !== "FinancialAdjustment") void categories.refetch();
            }}
          >
            {l.historyRefresh}
          </Button>
        </CardHeader>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span>{l.authRecordType}</span>
            <select
              className={selectClass}
              value={kind}
              onChange={(event) => {
                const nextKind = event.target.value as FinancialEntity;
                setKind(nextKind);
                setFilters((previous) =>
                  kind !== "FinancialAdjustment" &&
                  nextKind !== "FinancialAdjustment"
                    ? {
                        ...emptyFilters,
                        start: previous.start,
                        end: previous.end,
                      }
                    : emptyFilters,
                );
                setSelected(null);
                setPage(1);
              }}
            >
              {kinds.map((value) => (
                <option key={value} value={value}>
                  {labelFor(a.entities, value)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>{l.status}</span>
            <select
              className={selectClass}
              value={filters.status}
              onChange={(event) =>
                change("status", event.target.value as Filters["status"])
              }
            >
              <option value="">{l.allStatuses}</option>
              {(["PENDING", "AUTHORISED", "REJECTED"] as const).map(
                (status) => (
                  <option key={status} value={status}>
                    {financeStatusLabel(status, l)}
                  </option>
                ),
              )}
            </select>
          </label>
          {kind !== "FinancialAdjustment" && (
            <label className="space-y-1 text-sm">
              <span>{l.category}</span>
              <select
                className={selectClass}
                value={filters.category}
                disabled={categories.isLoading || categories.isError}
                onChange={(event) => change("category", event.target.value)}
              >
                <option value="">{l.allCategories}</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Input
            type="date"
            label={l.fromDate}
            value={filters.start}
            onChange={(event) => change("start", event.target.value)}
          />
          <Input
            type="date"
            label={l.toDate}
            value={filters.end}
            min={filters.start || undefined}
            onChange={(event) => change("end", event.target.value)}
          />
        </div>
        {kind === "FinancialAdjustment" && (
          <p className="mt-2 text-sm text-text-secondary">
            {l.historyAdjustmentDates}
          </p>
        )}
        <Button className="my-3" variant="outline" onClick={reset}>
          {l.clearFilters}
        </Button>
        {denied ? (
          <p role="alert">{l.accessDenied}</p>
        ) : !valid ? (
          <p role="alert">{a.invalidRange}</p>
        ) : (
          <>
            {kind !== "FinancialAdjustment" && categories.isError && (
              <ReadError
                error={categories.error}
                retry={() => void categories.refetch()}
              />
            )}
            {query.isError ? (
              <ReadError
                error={query.error}
                retry={() => void query.refetch()}
              />
            ) : query.isFetching ? (
              <Spinner label={l.historyLoading} />
            ) : !records.length ? (
              <p>{l.historyEmpty}</p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table
                    aria-label={l.historyRecords}
                    className="w-full min-w-[700px] text-left text-sm"
                  >
                    <thead>
                      <tr className="border-b border-border bg-sage/40">
                        {[
                          l.authRecordId,
                          l.date,
                          l.category,
                          l.amount,
                          l.status,
                          l.action,
                        ].map((heading) => (
                          <th key={heading} scope="col" className="p-3">
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {records
                        .slice((currentPage - 1) * 20, currentPage * 20)
                        .map((record) => (
                          <tr
                            key={record.id}
                            className="border-b border-border"
                          >
                            <td className="break-all p-3">{record.id}</td>
                            <td className="p-3">
                              {isAdjustment(record)
                                ? formatAuditTime(record.created_at, locale)
                                : formatFinanceDate(
                                    record.transaction_date,
                                    locale,
                                  )}
                            </td>
                            <td className="p-3">
                              {isAdjustment(record)
                                ? "—"
                                : (categories.data?.find(
                                    (category) =>
                                      category.id === record.category_id,
                                  )?.name ?? record.category_id)}
                            </td>
                            <td className="p-3">
                              {isAdjustment(record)
                                ? l.historySeeDetails
                                : `${formatFinanceAmount(record.amount, locale)} ${record.currency_code}`}
                            </td>
                            <td className="p-3">
                              <Status status={record.status} />
                            </td>
                            <td className="p-3">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setSelected({
                                    entity_type: kind,
                                    entity_id: record.id,
                                  })
                                }
                              >
                                {l.historyView}
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      setPage(currentPage - 1);
                      setSelected(null);
                    }}
                  >
                    {a.previous}
                  </Button>
                  <span>
                    {a.page} {new Intl.NumberFormat(locale).format(currentPage)}{" "}
                    / {new Intl.NumberFormat(locale).format(pageCount)}
                  </span>
                  <Button
                    variant="outline"
                    disabled={currentPage >= pageCount}
                    onClick={() => {
                      setPage(currentPage + 1);
                      setSelected(null);
                    }}
                  >
                    {a.next}
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </Card>
      {!denied && valid && selected && (
        <HistoryDetail
          key={`${selected.entity_type}:${selected.entity_id}`}
          target={selected}
          onClose={() => setSelected(null)}
          onSelect={setSelected}
        />
      )}
    </div>
  );
}

export function FinancialTransactionHistoryPage() {
  const { allowed, scope } = useAuditScope("financial");
  const { l } = useFinanceLabels();
  return allowed ? (
    <HistoryContent key={JSON.stringify(scope)} />
  ) : (
    <p role="alert">{l.accessDenied}</p>
  );
}
