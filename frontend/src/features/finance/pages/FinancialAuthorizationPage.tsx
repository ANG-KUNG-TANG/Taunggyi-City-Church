import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import {
  useAuthoriseDonation,
  useAuthoriseFinancialAdjustment,
  useAuthoriseFundTransaction,
  useDonation,
  useFinancialAdjustment,
  useFundTransaction,
  usePendingAuthorisationsReport,
} from "@/features/finance/hooks/useFinance";
import {
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  useFinanceLabels,
} from "@/features/finance/i18n/financeLabels";
import type {
  AuthorizationDecision,
  DonationReportItem,
  FinancialAdjustmentReportItem,
  FundTransactionReportItem,
} from "@/features/finance/types/finance.types";

type Target =
  | { kind: "donation"; record: DonationReportItem }
  | { kind: "fund"; record: FundTransactionReportItem }
  | { kind: "adjustment"; record: FinancialAdjustmentReportItem };

function DecisionReview({
  target,
  onCancel,
  onSaved,
}: {
  target: Target;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { l, locale, errorMessage } = useFinanceLabels();
  const [decision, setDecision] = useState<AuthorizationDecision | "">("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const submitting = useRef(false);
  const id = target.record.id;
  const adjustmentQuery = useFinancialAdjustment(
    target.kind === "adjustment" ? id : "",
  );
  const adjustment =
    target.kind === "adjustment" ? adjustmentQuery.data : undefined;
  // Fetch the original for an adjustment; its report item has no currency.
  const donationId =
    target.kind === "donation" ? id : (adjustment?.donation_id ?? "");
  const fundId =
    target.kind === "fund" ? id : (adjustment?.fund_transaction_id ?? "");
  const donationQuery = useDonation(donationId);
  const fundQuery = useFundTransaction(fundId);
  const donation = donationId ? donationQuery.data : undefined;
  const fund = fundId ? fundQuery.data : undefined;
  const original = donation ?? fund;
  const current = target.kind === "adjustment" ? adjustment : original;
  const queries = [
    ...(target.kind === "adjustment" ? [adjustmentQuery] : []),
    ...(donationId ? [donationQuery] : []),
    ...(fundId ? [fundQuery] : []),
  ];
  const loading = queries.some((query) => query.isLoading || query.isFetching);
  const loadError = queries.find((query) => query.isError);
  const linkValid =
    target.kind !== "adjustment" ||
    (Boolean(donationId) !== Boolean(fundId) &&
      original?.status === "AUTHORISED");
  const ready =
    !loading &&
    !loadError &&
    current?.id === id &&
    current.status === "PENDING" &&
    Boolean(original) &&
    linkValid;
  const authoriseDonation = useAuthoriseDonation();
  const authoriseFund = useAuthoriseFundTransaction();
  const authoriseAdjustment = useAuthoriseFinancialAdjustment();
  const mutation =
    target.kind === "donation"
      ? authoriseDonation
      : target.kind === "fund"
        ? authoriseFund
        : authoriseAdjustment;
  const busy = mutation.isPending;
  const reviewVersion = JSON.stringify([current, original]);
  const valid =
    ready &&
    Boolean(decision) &&
    confirmed === reviewVersion &&
    (decision !== "REJECT" || Boolean(reason.trim()));
  // A failure requires a fresh review, not an automatic repeat of a financial decision.
  async function refresh() {
    setConfirmed("");
    setFailure(null);
    mutation.reset();
    await Promise.all(queries.map((query) => query.refetch()));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !decision || submitting.current || busy || failure) return;
    submitting.current = true;
    try {
      await mutation.mutateAsync({
        id,
        payload: { decision, reason: reason.trim() || null },
      });
      onSaved();
    } catch (error) {
      setFailure({ error });
      setConfirmed("");
    } finally {
      submitting.current = false;
    }
  }
  return (
    <Card padding="sm">
      <CardHeader>
        <div>
          <CardTitle>{l.authReview}</CardTitle>
          <CardDescription>{l.authReviewDescription}</CardDescription>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            if (!submitting.current) onCancel();
          }}
          disabled={busy}
        >
          {l.cancel}
        </Button>
      </CardHeader>
      <p className="mb-3 break-all text-sm text-text-secondary">
        {l.authRecordId}: {id}
      </p>
      {loading ? (
        <Spinner label={l.authLoadingDetail} />
      ) : loadError ? (
        <div className="space-y-3">
          <p role="alert" className="text-danger">
            {errorMessage(loadError.error, l.authDetailError)}
          </p>
          <Button variant="outline" onClick={() => void refresh()}>
            {l.tryAgain}
          </Button>
        </div>
      ) : !ready || !original ? (
        <div className="space-y-3">
          <p role="alert">{l.authUnavailable}</p>
          <Button variant="outline" onClick={() => void refresh()}>
            {l.retry}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="w-full max-w-4xl space-y-3">
          <dl className="grid gap-3 rounded-lg bg-sage/30 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt>{l.status}</dt>
              <dd>
                <Badge variant="warning">
                  {financeStatusLabel("PENDING", l)}
                </Badge>
              </dd>
            </div>
            <div>
              <dt>{l.transactionDate}</dt>
              <dd>{formatFinanceDate(original.transaction_date, locale)}</dd>
            </div>
            <div>
              <dt>{adjustment ? l.authOriginalAmount : l.amount}</dt>
              <dd>
                {formatFinanceAmount(original.amount, locale)}{" "}
                {original.currency_code}
              </dd>
            </div>
            {target.kind !== "adjustment" && (
              <div>
                <dt>{l.category}</dt>
                <dd>
                  {target.record.category_id === original.category_id
                    ? target.record.category_name
                    : original.category_id}
                </dd>
              </div>
            )}
            {fund && (
              <div>
                <dt>{l.fundTransactionType}</dt>
                <dd>
                  {fund.transaction_type === "INCOME"
                    ? l.fundTypeIncome
                    : l.fundTypeExpense}
                </dd>
              </div>
            )}
            {donation && (
              <div>
                <dt>{l.paymentMethod}</dt>
                <dd>{donation.payment_method}</dd>
              </div>
            )}
            {adjustment && (
              <>
                <div>
                  <dt>{l.authOriginalId}</dt>
                  <dd className="break-all">{original.id}</dd>
                </div>
                <div>
                  <dt>{l.authAdjustmentType}</dt>
                  <dd>
                    {adjustment.adjustment_type === "CORRECTION"
                      ? l.authCorrection
                      : l.authReversal}
                  </dd>
                </div>
                <div>
                  <dt>{l.authDelta}</dt>
                  <dd>
                    {formatFinanceAmount(adjustment.amount_delta, locale)}{" "}
                    {original.currency_code}
                  </dd>
                </div>
                <div>
                  <dt>{l.authAdjustmentReason}</dt>
                  <dd className="whitespace-pre-wrap break-words">
                    {adjustment.reason}
                  </dd>
                </div>
              </>
            )}
            {original.notes && (
              <div>
                <dt>{l.notes}</dt>
                <dd className="whitespace-pre-wrap break-words">
                  {original.notes}
                </dd>
              </div>
            )}
          </dl>
          <fieldset disabled={busy || Boolean(failure)} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="finance-decision">{l.authDecision}</label>
              <select
                id="finance-decision"
                required
                value={decision}
                onChange={(event) => {
                  setDecision(event.target.value as AuthorizationDecision | "");
                  setConfirmed("");
                }}
                className="block w-full rounded-lg border border-border bg-white p-2"
              >
                <option value="">{l.authChoose}</option>
                <option value="AUTHORISE">{l.authApprove}</option>
                <option value="REJECT">{l.authReject}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="finance-decision-reason">{l.authReason}</label>
              <textarea
                id="finance-decision-reason"
                rows={3}
                required={decision === "REJECT"}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setConfirmed("");
                }}
                className="block w-full rounded-lg border border-border bg-white p-2"
              />
              <p className="text-sm text-text-secondary">{l.authReasonHint}</p>
            </div>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={confirmed === reviewVersion}
                onChange={(event) =>
                  setConfirmed(event.target.checked ? reviewVersion : "")
                }
                disabled={!decision}
              />
              <span>{l.authConfirm}</span>
            </label>
          </fieldset>
          {failure && (
            <div className="space-y-2">
              <p role="alert" className="text-danger">
                {errorMessage(failure.error, l.authSaveError)}
              </p>
              <Button variant="outline" onClick={() => void refresh()}>
                {l.authRefresh}
              </Button>
            </div>
          )}
          <div className="flex justify-end">
            <Button
              type="submit"
              variant={decision === "REJECT" ? "danger" : "primary"}
              isLoading={busy}
              disabled={!valid || Boolean(failure)}
            >
              {l.authSubmit}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function FinancialAuthorizationPage() {
  const { l, locale, errorMessage } = useFinanceLabels();
  const queue = usePendingAuthorisationsReport();
  const [selected, setSelected] = useState<Target | null>(null);
  const [saved, setSaved] = useState(false);
  const data = queue.data?.pending;
  const targets: Target[] = [
    ...(data?.donations ?? [])
      .filter((record) => record.status === "PENDING")
      .map((record): Target => ({ kind: "donation", record })),
    ...(data?.fund_transactions ?? [])
      .filter((record) => record.status === "PENDING")
      .map((record): Target => ({ kind: "fund", record })),
    ...(data?.adjustments ?? [])
      .filter((record) => record.status === "PENDING")
      .map((record): Target => ({ kind: "adjustment", record })),
  ];
  const [decided, setDecided] = useState<string[]>([]);
  const keyFor = (target: Target) => `${target.kind}:${target.record.id}`;
  const visible = targets.filter((target) => !decided.includes(keyFor(target)));
  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {l.authManagement}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">{l.authDescription}</p>
      </div>
      {saved && <output>{l.authSaved}</output>}
      {selected && (
        <DecisionReview
          key={keyFor(selected)}
          target={selected}
          onCancel={() => setSelected(null)}
          onSaved={() => {
            setDecided((previous) => [...previous, keyFor(selected)]);
            setSelected(null);
            setSaved(true);
            void queue.refetch();
          }}
        />
      )}
      <Card padding="sm">
        <CardHeader>
          <CardTitle>{l.pendingAuthorisations}</CardTitle>
          <Button
            variant="outline"
            onClick={() => void queue.refetch()}
            disabled={queue.isFetching || Boolean(selected)}
          >
            {l.authRefresh}
          </Button>
        </CardHeader>
        {queue.isLoading ? (
          <Spinner label={l.loadingPending} />
        ) : queue.isError ? (
          <p role="alert" className="text-danger">
            {errorMessage(queue.error, l.loadPendingError)}
          </p>
        ) : visible.length === 0 ? (
          <p>{l.authEmpty}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.pendingAuthorisations}
              className="w-full min-w-[700px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40">
                  {[
                    l.authRecordType,
                    l.authRecordId,
                    l.date,
                    l.amount,
                    l.action,
                  ].map((heading) => (
                    <th key={heading} scope="col" className="px-3 py-2">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((target) => (
                  <tr key={keyFor(target)} className="border-b border-border">
                    <td className="px-3 py-2">
                      {target.kind === "donation"
                        ? l.donations
                        : target.kind === "fund"
                          ? l.fundRecords
                          : l.authAdjustments}
                    </td>
                    <td className="break-all px-3 py-2">{target.record.id}</td>
                    <td className="px-3 py-2">
                      {target.kind === "adjustment"
                        ? "—"
                        : formatFinanceDate(
                            target.record.transaction_date,
                            locale,
                          )}
                    </td>
                    <td className="px-3 py-2">
                      {target.kind === "adjustment"
                        ? l.authAmountOnReview
                        : `${formatFinanceAmount(target.record.amount, locale)} ${target.record.currency_code}`}
                    </td>
                    <td className="px-3 py-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={Boolean(selected) || queue.isFetching}
                        onClick={() => {
                          setSaved(false);
                          setSelected(target);
                        }}
                      >
                        {l.authReview}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
