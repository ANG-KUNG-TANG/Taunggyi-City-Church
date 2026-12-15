import { useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import {
  useCreateFundTransaction,
  useFinancialCategories,
  useFundTransactions,
  useUpdateFundTransaction,
} from "@/features/finance/hooks/useFinance";
import {
  financeStatusLabel,
  formatFinanceAmount,
  formatFinanceDate,
  useFinanceLabels,
} from "@/features/finance/i18n/financeLabels";
import type {
  FinancialStatus,
  FundTransaction,
  FundTransactionCreatePayload,
  FundTransactionListFilters,
  FundTransactionType,
} from "@/features/finance/types/finance.types";

const selectClass =
  "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60";

function newDraft(): FundTransactionCreatePayload {
  const now = new Date();
  return {
    transaction_date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    transaction_type: "INCOME",
    category_id: "",
    amount: "",
    currency_code: "MMK",
    notes: "",
  };
}

// Match the API's Decimal(14, 2) positive amount contract without coercing to a float.
function validAmount(value: string): boolean {
  return /^\d{1,12}(\.\d{1,2})?$/.test(value) && /[1-9]/.test(value);
}

function statusVariant(status: FinancialStatus) {
  if (status === "AUTHORISED") return "success" as const;
  if (status === "REJECTED") return "danger" as const;
  return "warning" as const;
}

export function FundTransactionManagementPage() {
  const { l, locale, errorMessage, formatMessage } = useFinanceLabels();
  const [filters, setFilters] = useState<FundTransactionListFilters>({});
  const [draft, setDraft] = useState<FundTransactionCreatePayload | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const submitting = useRef(false);
  const recordsQuery = useFundTransactions(filters);
  const categoriesQuery = useFinancialCategories("FUND");
  const create = useCreateFundTransaction();
  const update = useUpdateFundTransaction();
  const records = recordsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const busy = create.isPending || update.isPending;
  const mutationError = create.error ?? update.error;

  function typeLabel(type: FundTransactionType) {
    return type === "INCOME" ? l.fundTypeIncome : l.fundTypeExpense;
  }

  function changeFilter<K extends keyof FundTransactionListFilters>(
    key: K,
    value: FundTransactionListFilters[K],
  ) {
    setFilters((previous) => {
      const next = { ...previous, [key]: value };
      if (!value) delete next[key];
      // Never send an inverted range. Keep the date the user just changed.
      if (next.start_date && next.end_date && next.start_date > next.end_date) {
        if (key === "start_date") delete next.end_date;
        else delete next.start_date;
      }
      return next;
    });
  }

  function changeDraft<K extends keyof FundTransactionCreatePayload>(
    key: K,
    value: FundTransactionCreatePayload[K],
  ) {
    setDraft((previous) =>
      previous ? { ...previous, [key]: value } : previous,
    );
  }

  function openForm(record?: FundTransaction) {
    if (submitting.current || (record && record.status !== "PENDING")) return;
    create.reset();
    update.reset();
    setSaved(false);
    setEditingId(record?.id ?? null);
    setDraft(
      record
        ? {
            transaction_date: record.transaction_date,
            transaction_type: record.transaction_type,
            category_id: record.category_id,
            amount: record.amount,
            currency_code: record.currency_code,
            notes: record.notes ?? "",
          }
        : newDraft(),
    );
  }

  function closeForm() {
    if (submitting.current) return;
    setDraft(null);
    setEditingId(null);
    create.reset();
    update.reset();
  }

  const canSave = Boolean(
    draft &&
    draft.transaction_date &&
    validAmount(draft.amount.trim()) &&
    /^[A-Z]{3}$/.test(draft.currency_code.trim()) &&
    categories.some((category) => category.id === draft.category_id) &&
    !categoriesQuery.isLoading &&
    !categoriesQuery.isError,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !canSave || busy || submitting.current) return;
    submitting.current = true;
    const payload: FundTransactionCreatePayload = {
      ...draft,
      amount: draft.amount.trim(),
      currency_code: draft.currency_code.trim(),
      notes: draft.notes?.trim() || null,
    };
    try {
      if (editingId) await update.mutateAsync({ id: editingId, payload });
      else await create.mutateAsync(payload);
      setDraft(null);
      setEditingId(null);
      setSaved(true);
    } catch {
      // Keep the draft; the mutation error is displayed below the form.
    } finally {
      submitting.current = false;
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {l.fundManagement}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {l.fundDescription}
          </p>
        </div>
        <Button onClick={() => openForm()} disabled={busy}>
          {l.recordFund}
        </Button>
      </div>
      {saved && <output>{l.fundSaved}</output>}
      {draft && (
        <Card padding="sm">
          <CardHeader>
            <div>
              <CardTitle>{editingId ? l.editFund : l.recordFund}</CardTitle>
              <CardDescription>{l.fundPendingRule}</CardDescription>
            </div>
          </CardHeader>
          <form onSubmit={submit} className="w-full max-w-4xl space-y-3">
            <fieldset
              disabled={busy}
              className="grid grid-cols-1 gap-3 md:grid-cols-2"
            >
              <Input
                label={l.transactionDate}
                type="date"
                required
                value={draft.transaction_date}
                onChange={(event) =>
                  changeDraft("transaction_date", event.target.value)
                }
              />
              <div className="space-y-1.5">
                <label htmlFor="fund-type">{l.fundTransactionType}</label>
                <select
                  id="fund-type"
                  className={selectClass}
                  required
                  value={draft.transaction_type}
                  onChange={(event) =>
                    changeDraft(
                      "transaction_type",
                      event.target.value as FundTransactionType,
                    )
                  }
                >
                  <option value="INCOME">{l.fundTypeIncome}</option>
                  <option value="EXPENSE">{l.fundTypeExpense}</option>
                </select>
              </div>
              <Input
                label={l.amount}
                inputMode="decimal"
                required
                value={draft.amount}
                placeholder="0.00"
                hint={l.fundAmountHint}
                error={
                  draft.amount && !validAmount(draft.amount.trim())
                    ? l.fundAmountInvalid
                    : undefined
                }
                onChange={(event) => changeDraft("amount", event.target.value)}
              />
              <Input
                label={l.currencyCode}
                required
                minLength={3}
                maxLength={3}
                pattern="[A-Z]{3}"
                value={draft.currency_code}
                hint={l.currencyHint}
                onChange={(event) =>
                  changeDraft("currency_code", event.target.value.toUpperCase())
                }
              />
              <div className="space-y-1.5">
                <label htmlFor="fund-category">{l.fundCategory}</label>
                <select
                  id="fund-category"
                  className={selectClass}
                  required
                  disabled={
                    categoriesQuery.isLoading || categoriesQuery.isError
                  }
                  value={draft.category_id}
                  onChange={(event) =>
                    changeDraft("category_id", event.target.value)
                  }
                >
                  <option value="">{l.selectCategory}</option>
                  {draft.category_id &&
                    !categories.some(
                      (category) => category.id === draft.category_id,
                    ) && (
                      <option value={draft.category_id} disabled>
                        {l.unknownCategory}
                      </option>
                    )}
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="fund-notes">{l.notes}</label>
                <textarea
                  id="fund-notes"
                  rows={3}
                  className={selectClass}
                  value={draft.notes ?? ""}
                  placeholder={l.notesPlaceholder}
                  onChange={(event) => changeDraft("notes", event.target.value)}
                />
              </div>
            </fieldset>
            {mutationError && (
              <p role="alert" className="text-sm text-danger">
                {errorMessage(mutationError, l.fundSaveError)}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <Button variant="outline" disabled={busy} onClick={closeForm}>
                {l.cancel}
              </Button>
              <Button type="submit" isLoading={busy} disabled={!canSave}>
                {editingId ? l.saveChanges : l.saveFund}
              </Button>
            </div>
          </form>
        </Card>
      )}
      <Card padding="sm">
        <CardHeader>
          <div>
            <CardTitle>{l.fundRecords}</CardTitle>
            <CardDescription>
              {formatMessage(l.fundRecordCount, { count: records.length })}
            </CardDescription>
          </div>
        </CardHeader>
        <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="fund-filter-type">{l.fundTransactionType}</label>
            <select
              id="fund-filter-type"
              className={selectClass}
              value={filters.transaction_type ?? ""}
              onChange={(event) =>
                changeFilter(
                  "transaction_type",
                  (event.target.value || undefined) as
                    FundTransactionType | undefined,
                )
              }
            >
              <option value="">{l.fundAllTypes}</option>
              <option value="INCOME">{l.fundTypeIncome}</option>
              <option value="EXPENSE">{l.fundTypeExpense}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="fund-filter-status">{l.status}</label>
            <select
              id="fund-filter-status"
              className={selectClass}
              value={filters.status ?? ""}
              onChange={(event) =>
                changeFilter(
                  "status",
                  (event.target.value || undefined) as
                    FinancialStatus | undefined,
                )
              }
            >
              <option value="">{l.allStatuses}</option>
              <option value="PENDING">{l.pending}</option>
              <option value="AUTHORISED">{l.authorised}</option>
              <option value="REJECTED">{l.rejected}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="fund-filter-category">{l.category}</label>
            <select
              id="fund-filter-category"
              className={selectClass}
              value={filters.category_id ?? ""}
              onChange={(event) =>
                changeFilter("category_id", event.target.value || undefined)
              }
            >
              <option value="">{l.allCategories}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label={l.fromDate}
            type="date"
            value={filters.start_date ?? ""}
            onChange={(event) =>
              changeFilter("start_date", event.target.value || undefined)
            }
          />
          <Input
            label={l.toDate}
            type="date"
            value={filters.end_date ?? ""}
            onChange={(event) =>
              changeFilter("end_date", event.target.value || undefined)
            }
          />
        </div>
        <div className="mb-5 flex justify-end">
          <Button
            variant="outline"
            size="sm"
            disabled={!Object.keys(filters).length}
            onClick={() => setFilters({})}
          >
            {l.clearFilters}
          </Button>
        </div>
        {categoriesQuery.isLoading && (
          <Spinner label={l.fundLoadingCategories} />
        )}
        {categoriesQuery.isError && (
          <div className="mb-4 space-y-2">
            <p role="alert" className="text-sm text-danger">
              {errorMessage(categoriesQuery.error, l.fundCategoriesError)}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => categoriesQuery.refetch()}
            >
              {l.tryAgain}
            </Button>
          </div>
        )}
        {recordsQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.fundLoading} />
          </div>
        ) : recordsQuery.isError ? (
          <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p role="alert" className="text-sm text-danger">
              {errorMessage(recordsQuery.error, l.fundLoadError)}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => recordsQuery.refetch()}
            >
              {l.tryAgain}
            </Button>
          </div>
        ) : records.length === 0 ? (
          <div className="flex min-h-48 items-center justify-center text-text-secondary">
            {l.fundEmpty}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.fundRecords}
              className="w-full min-w-[720px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  {[
                    l.date,
                    l.fundTransactionType,
                    l.category,
                    l.amount,
                    l.status,
                    l.action,
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-2 font-medium"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr
                    key={record.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="whitespace-nowrap px-4 py-2">
                      {formatFinanceDate(record.transaction_date, locale)}
                    </td>
                    <td className="px-4 py-2">
                      {typeLabel(record.transaction_type)}
                    </td>
                    <td className="px-4 py-2">
                      {categories.find(
                        (category) => category.id === record.category_id,
                      )?.name ?? l.unknownCategory}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 font-medium">
                      {formatFinanceAmount(record.amount, locale)}{" "}
                      {record.currency_code}
                    </td>
                    <td className="px-4 py-2">
                      <Badge variant={statusVariant(record.status)}>
                        {financeStatusLabel(record.status, l)}
                      </Badge>
                    </td>
                    <td className="px-4 py-2">
                      {record.status === "PENDING" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => openForm(record)}
                        >
                          {l.edit}
                        </Button>
                      ) : (
                        <span className="text-xs text-text-secondary">
                          {l.locked}
                        </span>
                      )}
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
