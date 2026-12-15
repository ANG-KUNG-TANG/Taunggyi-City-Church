import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import {
  isAuditDenied,
  useAuditScope,
} from "@/features/audit/hooks/useAuditReview";
import {
  useCreateFinancialAdjustment,
  useUpdateFinancialAdjustment,
} from "@/features/finance/hooks/useFinance";
import {
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  useFinanceLabels,
} from "@/features/finance/i18n/financeLabels";
import { financeService } from "@/features/finance/services/financeService";
import type {
  AdjustmentType,
  Donation,
  FinancialAdjustment,
  FundTransaction,
} from "@/features/finance/types/finance.types";

type SourceKind = "Donation" | "FundTransaction";
type Source = Donation | FundTransaction;
type Draft = {
  id: string | null;
  originalVersion?: string;
  type: AdjustmentType;
  amount: string;
  reason: string;
};
const selectClass =
  "block w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm focus:border-primary focus:ring-2 focus:ring-primary/15";

export function validAdjustmentAmount(value: string) {
  return /^-?\d{1,12}(?:\.\d{1,2})?$/.test(value) && /[1-9]/.test(value);
}

// Scope financial reads to the authenticated account and session, following the
// existing financial history workspace. Do not reuse stale inactive reads.
function useAdjustmentRead<T>(
  key: readonly unknown[],
  read: () => Promise<T>,
  enabled = true,
) {
  const { allowed, scope, session } = useAuditScope("financial");
  return useQuery<T>({
    queryKey: ["finance", "adjustment-workspace", ...scope, ...key],
    enabled: allowed && enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const assertCurrent = () => {
        if (!allowed || signal.aborted || getAuthSessionVersion() !== session)
          throw new Error("Financial adjustment request is no longer current.");
      };
      assertCurrent();
      const result = await read();
      assertCurrent();
      return result;
    },
  });
}

export function FinancialAdjustmentManagementPage() {
  const { l } = useFinanceLabels();
  const { allowed, scope, session } = useAuditScope("financial");
  if (!allowed) return <p role="alert">{l.accessDenied}</p>;
  return <AdjustmentWorkspace key={JSON.stringify(scope)} session={session} />;
}

function AdjustmentWorkspace({ session }: { session: number }) {
  const { l, locale, errorMessage } = useFinanceLabels();
  const [kind, setKind] = useState<SourceKind>("Donation");
  const [sourceId, setSourceId] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const create = useCreateFinancialAdjustment();
  const update = useUpdateFinancialAdjustment();
  const busy = create.isPending || update.isPending;
  const sources = useAdjustmentRead<Source[]>(["sources", kind], () =>
    kind === "Donation"
      ? financeService.getDonations({ status: "AUTHORISED" })
      : financeService.getFundTransactions({ status: "AUTHORISED" }),
  );
  const categories = useAdjustmentRead(["categories"], () =>
    financeService.getFinancialCategories(),
  );
  const eligible = sources.isSuccess
    ? sources.data.filter((record) => record.status === "AUTHORISED")
    : [];
  const source = eligible.find((record) => record.id === sourceId);
  const linked = useAdjustmentRead(
    ["linked", kind, sourceId],
    () =>
      financeService.getAdjustments(
        kind === "Donation"
          ? { donation_id: sourceId }
          : { fund_transaction_id: sourceId },
      ),
    Boolean(source),
  );
  const records = linked.isSuccess
    ? linked.data.filter((record) =>
        kind === "Donation"
          ? record.donation_id === sourceId && !record.fund_transaction_id
          : record.fund_transaction_id === sourceId && !record.donation_id,
      )
    : [];
  const denied = [sources.error, categories.error, linked.error, failure].some(
    isAuditDenied,
  );
  const activeEdit = draft?.id
    ? records.find(
        (record) =>
          record.id === draft.id &&
          record.status === "PENDING" &&
          record.adjustment_type === draft.type &&
          record.updated_at === draft.originalVersion,
      )
    : null;
  const canReview = Boolean(
    source &&
    linked.isSuccess &&
    !sources.isFetching &&
    !linked.isFetching &&
    (!draft?.id || activeEdit),
  );
  const reviewVersion = JSON.stringify([
    source?.id,
    source?.updated_at,
    records.map((record) => [
      record.id,
      record.updated_at,
      record.status,
      record.amount_delta,
    ]),
  ]);
  const confirmed = confirmation === reviewVersion;
  const valid = Boolean(
    draft &&
    validAdjustmentAmount(draft.amount.trim()) &&
    draft.reason.trim() &&
    Array.from(draft.reason.trim()).length <= 500,
  );
  const labelType = (type: AdjustmentType) =>
    type === "CORRECTION" ? l.authCorrection : l.authReversal;
  const money = (amount: string, currency: string) =>
    `${formatFinanceAmount(amount, locale)} ${currency}`;

  function resetDraft() {
    setDraft(null);
    setConfirmation(null);
    setFailed(false);
    setFailure(null);
    setSaved(false);
    create.reset();
    update.reset();
  }
  function changeKind(next: SourceKind) {
    resetDraft();
    setKind(next);
    setSourceId("");
  }
  function changeSource(next: string) {
    resetDraft();
    setSourceId(next);
  }
  function openDraft(record?: FinancialAdjustment) {
    if (!source || !linked.isSuccess || busy || submitting.current) return;
    if (record && record.status !== "PENDING") return;
    resetDraft();
    setDraft(
      record
        ? {
            id: record.id,
            originalVersion: record.updated_at,
            type: record.adjustment_type,
            amount: record.amount_delta,
            reason: record.reason,
          }
        : { id: null, type: "CORRECTION", amount: "", reason: "" },
    );
  }
  function changeDraft(patch: Partial<Draft>) {
    setDraft((old) => (old ? { ...old, ...patch } : null));
    setConfirmation(null);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !draft ||
      !source ||
      !canReview ||
      !valid ||
      !confirmed ||
      busy ||
      failed ||
      submitting.current ||
      getAuthSessionVersion() !== session
    )
      return;
    submitting.current = true;
    setSaved(false);
    setFailure(null);
    const payload = {
      amount_delta: draft.amount.trim(),
      reason: draft.reason.trim(),
    };
    try {
      if (draft.id) await update.mutateAsync({ id: draft.id, payload });
      else
        await create.mutateAsync({
          ...payload,
          adjustment_type: draft.type,
          ...(kind === "Donation"
            ? { donation_id: source.id }
            : { fund_transaction_id: source.id }),
        });
      if (getAuthSessionVersion() === session) {
        resetDraft();
        setSaved(true);
      }
    } catch (error) {
      if (getAuthSessionVersion() === session) {
        setFailure(error);
        setFailed(true);
        setConfirmation(null);
      }
    } finally {
      submitting.current = false;
    }
  }
  async function refresh() {
    setConfirmation(null);
    const result = await sources.refetch();
    if (
      result.isSuccess &&
      sourceId &&
      result.data.some(
        (record) => record.id === sourceId && record.status === "AUTHORISED",
      )
    ) {
      const refreshed = await linked.refetch();
      if (refreshed.isSuccess) {
        setFailed(false);
        setFailure(null);
      }
    } else if (result.isSuccess) {
      resetDraft();
      setSourceId("");
    }
    void categories.refetch();
  }
  if (denied) return <p role="alert">{l.accessDenied}</p>;
  return (
    <div className="min-w-0 space-y-4">
      <Link
        to="/finance"
        className="text-sm font-medium text-primary hover:underline"
      >
        {l.financeManagement}
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-text-primary">
          {l.adjustmentManagement}
        </h1>
        <p className="text-sm text-text-secondary">{l.adjustmentDescription}</p>
        <p className="text-sm text-text-secondary">
          {l.adjustmentOriginalRule}
        </p>
        <Link
          to="/finance/authorisations"
          className="text-sm font-medium text-primary hover:underline"
        >
          {l.manageAuthorisations}
        </Link>
      </header>
      {saved && (
        <output className="block text-sm text-primary">
          {l.adjustmentSaved}
        </output>
      )}
      <Card padding="sm">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-text-primary">
              {l.historyOriginal}
            </h2>
            <Button
              variant="outline"
              disabled={busy || sources.isFetching || linked.isFetching}
              onClick={() => void refresh()}
            >
              {l.authRefresh}
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label htmlFor="adjust-source-kind">{l.authRecordType}</label>
              <select
                id="adjust-source-kind"
                className={selectClass}
                value={kind}
                disabled={busy || Boolean(draft)}
                onChange={(event) =>
                  changeKind(event.target.value as SourceKind)
                }
              >
                <option value="Donation">{l.donations}</option>
                <option value="FundTransaction">{l.fundRecords}</option>
              </select>
            </div>
            <div>
              <label htmlFor="adjust-source">{l.adjustmentSelectSource}</label>
              <select
                id="adjust-source"
                className={selectClass}
                value={sourceId}
                disabled={busy || Boolean(draft) || !sources.isSuccess}
                onChange={(event) => changeSource(event.target.value)}
              >
                <option value="">{l.adjustmentChooseSource}</option>
                {eligible.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.id} ·{" "}
                    {formatFinanceDate(record.transaction_date, locale)} ·{" "}
                    {money(record.amount, record.currency_code)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {sources.isPending ? (
            <Spinner label={l.historyLoading} />
          ) : sources.isError ? (
            <p role="alert">{errorMessage(sources.error, l.historyError)}</p>
          ) : eligible.length === 0 ? (
            <p>{l.adjustmentNoSource}</p>
          ) : null}
          {source && (
            <dl className="grid gap-3 rounded-lg bg-sage/20 p-4 sm:grid-cols-2">
              {[
                [l.authOriginalId, source.id],
                [
                  l.transactionDate,
                  formatFinanceDate(source.transaction_date, locale),
                ],
                [
                  l.category,
                  categories.data?.find(
                    (category) => category.id === source.category_id,
                  )?.name ?? source.category_id,
                ],
                [
                  l.authOriginalAmount,
                  money(source.amount, source.currency_code),
                ],
                [l.status, financeStatusLabel(source.status, l)],
                ...("transaction_type" in source
                  ? [
                      [
                        l.fundTransactionType,
                        source.transaction_type === "INCOME"
                          ? l.fundTypeIncome
                          : l.fundTypeExpense,
                      ],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-text-secondary">{label}</dt>
                  <dd className="break-all text-sm">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Card>
      {source && (
        <Card padding="sm">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">{l.historyLinked}</h2>
              <Button
                disabled={!canReview || busy || Boolean(draft)}
                onClick={() => openDraft()}
              >
                {l.adjustmentCreate}
              </Button>
            </div>
            {linked.isPending ? (
              <Spinner label={l.historyLoading} />
            ) : linked.isError ? (
              <p role="alert">{errorMessage(linked.error, l.historyError)}</p>
            ) : records.length === 0 ? (
              <p>{l.historyNoLinked}</p>
            ) : (
              <div className="space-y-3">
                {records.map((record) => (
                  <article
                    key={record.id}
                    className="space-y-2 rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <strong>{labelType(record.adjustment_type)}</strong>
                      <span>
                        {money(record.amount_delta, source.currency_code)}
                      </span>
                      <Badge
                        variant={
                          record.status === "AUTHORISED"
                            ? "success"
                            : record.status === "REJECTED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {financeStatusLabel(record.status, l)}
                      </Badge>
                    </div>
                    <p className="break-all text-xs text-text-secondary">
                      {record.id}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {record.reason}
                    </p>
                    {record.status === "PENDING" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy || Boolean(draft) || !canReview}
                        onClick={() => openDraft(record)}
                      >
                        {l.edit}
                      </Button>
                    ) : (
                      <span className="text-xs text-text-secondary">
                        {l.locked}
                      </span>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}
      {draft && source && (
        <Card padding="sm">
          <form className="w-full max-w-4xl space-y-3" onSubmit={submit}>
            <h2 className="font-semibold">
              {draft.id ? l.adjustmentEdit : l.adjustmentCreate}
            </h2>
            <p className="text-sm text-text-secondary">
              {l.adjustmentPendingRule}
            </p>
            <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="adjust-type">{l.authAdjustmentType}</label>
                <select
                  id="adjust-type"
                  className={selectClass}
                  disabled={Boolean(draft.id)}
                  value={draft.type}
                  onChange={(event) =>
                    changeDraft({ type: event.target.value as AdjustmentType })
                  }
                >
                  <option value="CORRECTION">{l.authCorrection}</option>
                  <option value="REVERSAL">{l.authReversal}</option>
                </select>
              </div>
              <Input
                label={l.authDelta}
                required
                inputMode="decimal"
                value={draft.amount}
                onChange={(event) =>
                  changeDraft({ amount: event.target.value })
                }
                hint={`${l.adjustmentAmountHint} (${source.currency_code})`}
                error={
                  draft.amount && !validAdjustmentAmount(draft.amount.trim())
                    ? l.adjustmentAmountInvalid
                    : undefined
                }
              />
              {draft.type === "REVERSAL" && (
                <p className="text-sm text-text-secondary md:col-span-2">
                  {l.adjustmentReversalHint}
                </p>
              )}
              <div className="md:col-span-2">
                <label htmlFor="adjust-reason">{l.authAdjustmentReason}</label>
                <textarea
                  id="adjust-reason"
                  rows={3}
                  required
                  maxLength={500}
                  className={selectClass}
                  value={draft.reason}
                  onChange={(event) =>
                    changeDraft({ reason: event.target.value })
                  }
                />
              </div>
              <label className="flex items-start gap-2 md:col-span-2">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={!canReview || !valid || failed}
                  onChange={(event) =>
                    setConfirmation(event.target.checked ? reviewVersion : null)
                  }
                />
                {l.adjustmentConfirm}
              </label>
            </fieldset>
            {!canReview && !sources.isFetching && !linked.isFetching && (
              <p role="alert">{l.authUnavailable}</p>
            )}
            {failed && (
              <p role="alert">{errorMessage(failure, l.adjustmentSaveError)}</p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={resetDraft}>
                {l.cancel}
              </Button>
              <Button
                type="submit"
                isLoading={busy}
                disabled={!canReview || !valid || !confirmed || failed}
              >
                {draft.id ? l.saveChanges : l.adjustmentSave}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
