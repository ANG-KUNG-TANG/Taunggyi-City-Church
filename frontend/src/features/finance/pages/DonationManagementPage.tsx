import {
  useFinanceLabels,
  formatFinanceAmount,
  formatFinanceDate,
  financeStatusLabel,
} from "@/features/finance/i18n/financeLabels";
import { useState, type FormEvent } from "react";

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
  useCreateDonation,
  useDonations,
  useFinancialCategories,
  useUpdateDonation,
} from "@/features/finance/hooks/useFinance";

import type {
  Donation,
  DonationCreatePayload,
  DonationListFilters,
  FinancialStatus,
  ISODate,
  UUID,
} from "@/features/finance/types/finance.types";

type FormMode = "create" | "edit" | null;

interface DonationFormValues {
  transaction_date: string;
  amount: string;
  currency_code: string;
  category_id: string;
  payment_method: string;
  donor_identity: string;
  is_anonymous: boolean;
  notes: string;
}
function getLocalISODate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const EMPTY_FORM: DonationFormValues = {
  transaction_date: getLocalISODate(),
  amount: "",
  currency_code: "MMK",
  category_id: "",
  payment_method: "",
  donor_identity: "",
  is_anonymous: false,
  notes: "",
};

function getStatusVariant(status: FinancialStatus) {
  switch (status) {
    case "AUTHORISED":
      return "success" as const;
    case "REJECTED":
      return "danger" as const;
    default:
      return "warning" as const;
  }
}

function getInitialValues(donation: Donation): DonationFormValues {
  return {
    transaction_date: donation.transaction_date,
    amount: donation.amount,
    currency_code: donation.currency_code,
    category_id: donation.category_id,
    payment_method: donation.payment_method,
    donor_identity: donation.is_anonymous
      ? ""
      : (donation.donor_identity ?? ""),
    is_anonymous: donation.is_anonymous,
    notes: donation.notes ?? "",
  };
}

export function DonationManagementPage() {
  const { l, locale, errorMessage, formatMessage } = useFinanceLabels();
  const [status, setStatus] = useState<FinancialStatus | "">("");
  const [categoryId, setCategoryId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [formMode, setFormMode] = useState<FormMode>(null);
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(
    null,
  );
  const [formValues, setFormValues] = useState<DonationFormValues>(EMPTY_FORM);

  const filters: DonationListFilters = {
    ...(status ? { status } : {}),
    ...(categoryId ? { category_id: categoryId as UUID } : {}),
    ...(startDate ? { start_date: startDate as ISODate } : {}),
    ...(endDate ? { end_date: endDate as ISODate } : {}),
  };

  const donationsQuery = useDonations(filters);
  const categoriesQuery = useFinancialCategories("DONATION");

  const createDonation = useCreateDonation();
  const updateDonation = useUpdateDonation();

  const donations = donationsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];

  const isSubmitting = createDonation.isPending || updateDonation.isPending;

  const mutationError = createDonation.error ?? updateDonation.error;

  function closeForm() {
    setFormMode(null);
    setSelectedDonation(null);
    setFormValues(EMPTY_FORM);
    createDonation.reset();
    updateDonation.reset();
  }

  function openCreateForm() {
    createDonation.reset();
    updateDonation.reset();
    setSelectedDonation(null);
    setFormValues(EMPTY_FORM);
    setFormMode("create");
  }

  function openEditForm(donation: Donation) {
    if (donation.status !== "PENDING") {
      return;
    }

    createDonation.reset();
    updateDonation.reset();
    setSelectedDonation(donation);
    setFormValues(getInitialValues(donation));
    setFormMode("edit");
  }

  function updateField<K extends keyof DonationFormValues>(
    field: K,
    value: DonationFormValues[K],
  ) {
    setFormValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!formValues.category_id) {
      return;
    }

    const payload: DonationCreatePayload = {
      transaction_date: formValues.transaction_date,
      amount: formValues.amount.trim(),
      currency_code: formValues.currency_code.trim().toUpperCase(),
      category_id: formValues.category_id,
      payment_method: formValues.payment_method.trim(),
      is_anonymous: formValues.is_anonymous,
      donor_identity: formValues.is_anonymous
        ? null
        : formValues.donor_identity.trim() || null,
      notes: formValues.notes.trim() || null,
    };

    try {
      if (formMode === "create") {
        await createDonation.mutateAsync(payload);
        closeForm();
        return;
      }

      if (formMode === "edit" && selectedDonation) {
        await updateDonation.mutateAsync({
          id: selectedDonation.id,
          payload,
        });

        closeForm();
      }
    } catch {
      // Mutation errors are displayed in the form.
    }
  }

  function clearFilters() {
    setStatus("");
    setCategoryId("");
    setStartDate("");
    setEndDate("");
  }

  const hasFilters = Boolean(status || categoryId || startDate || endDate);

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {l.donationManagement}
          </h1>

          <p className="mt-1 text-sm text-text-secondary">
            {l.donationDescription}
          </p>
        </div>

        <Button onClick={openCreateForm}>{l.recordDonation}</Button>
      </div>

      {formMode && (
        <Card padding="sm">
          <CardHeader>
            <div>
              <CardTitle>
                {formMode === "create" ? l.recordHeading : l.editHeading}
              </CardTitle>

              <CardDescription>
                {formMode === "create" ? l.recordDescription : l.onlyPending}
              </CardDescription>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={closeForm}
              disabled={isSubmitting}
            >
              {l.cancel}
            </Button>
          </CardHeader>

          <form onSubmit={handleSubmit} className="w-full max-w-4xl space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Input
                label={l.transactionDate}
                type="date"
                required
                value={formValues.transaction_date}
                onChange={(event) =>
                  updateField("transaction_date", event.target.value)
                }
              />

              <Input
                label={l.donationAmount}
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                value={formValues.amount}
                onChange={(event) => updateField("amount", event.target.value)}
              />

              <Input
                label={l.currencyCode}
                required
                maxLength={3}
                minLength={3}
                pattern="[A-Z]{3}"
                placeholder="MMK"
                value={formValues.currency_code}
                onChange={(event) =>
                  updateField("currency_code", event.target.value.toUpperCase())
                }
                hint={l.currencyHint}
              />

              <div className="w-full space-y-1.5">
                <label
                  htmlFor="donation-category"
                  className="block text-sm font-medium text-text-primary"
                >
                  {l.donationCategory}
                  <span className="ml-1 text-danger">*</span>
                </label>

                <select
                  id="donation-category"
                  required
                  value={formValues.category_id}
                  onChange={(event) =>
                    updateField("category_id", event.target.value)
                  }
                  disabled={categoriesQuery.isLoading}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
                >
                  <option value="">{l.selectCategory}</option>

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                {categoriesQuery.isError && (
                  <p className="text-xs text-danger" role="alert">
                    {errorMessage(categoriesQuery.error, l.loadCategoriesError)}
                  </p>
                )}
              </div>

              <Input
                label={l.paymentMethod}
                required
                maxLength={40}
                placeholder={l.paymentPlaceholder}
                value={formValues.payment_method}
                onChange={(event) =>
                  updateField("payment_method", event.target.value)
                }
              />

              <div className="flex items-center gap-3 pt-7">
                <input
                  id="donation-anonymous"
                  type="checkbox"
                  checked={formValues.is_anonymous}
                  onChange={(event) => {
                    const checked = event.target.checked;

                    setFormValues((previous) => ({
                      ...previous,
                      is_anonymous: checked,
                      donor_identity: checked ? "" : previous.donor_identity,
                    }));
                  }}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />

                <label
                  htmlFor="donation-anonymous"
                  className="text-sm font-medium text-text-primary"
                >
                  {l.anonymousDonation}
                </label>
              </div>

              {!formValues.is_anonymous && (
                <div className="md:col-span-2">
                  <Input
                    label={l.donorIdentity}
                    maxLength={200}
                    placeholder={l.donorPlaceholder}
                    value={formValues.donor_identity}
                    onChange={(event) =>
                      updateField("donor_identity", event.target.value)
                    }
                    hint={l.donorHint}
                  />
                </div>
              )}

              <div className="md:col-span-2">
                <label
                  htmlFor="donation-notes"
                  className="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  {l.notes}
                </label>

                <textarea
                  id="donation-notes"
                  rows={3}
                  value={formValues.notes}
                  onChange={(event) => updateField("notes", event.target.value)}
                  placeholder={l.notesPlaceholder}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {mutationError && (
              <p
                className="rounded-lg bg-red-50 p-3 text-sm text-danger"
                role="alert"
              >
                {errorMessage(mutationError, l.saveError)}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={closeForm}
                disabled={isSubmitting}
              >
                {l.cancel}
              </Button>

              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={
                  !formValues.category_id ||
                  !formValues.transaction_date ||
                  !formValues.amount ||
                  !formValues.currency_code ||
                  !formValues.payment_method.trim() ||
                  categoriesQuery.isLoading ||
                  categoriesQuery.isError
                }
              >
                {formMode === "create" ? l.saveDonation : l.saveChanges}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card padding="sm">
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>{l.records}</CardTitle>

            <CardDescription>
              {donationsQuery.data
                ? formatMessage(l.recordCount, { count: donations.length })
                : l.recordsDescription}
            </CardDescription>
          </div>
        </CardHeader>

        <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label
              htmlFor="filter-status"
              className="text-sm font-medium text-text-primary"
            >
              {l.status}
            </label>

            <select
              id="filter-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as FinancialStatus | "")
              }
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm"
            >
              <option value="">{l.allStatuses}</option>
              <option value="PENDING">{l.pending}</option>
              <option value="AUTHORISED">{l.authorised}</option>
              <option value="REJECTED">{l.rejected}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="filter-category"
              className="text-sm font-medium text-text-primary"
            >
              {l.category}
            </label>

            <select
              id="filter-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm"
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
            value={startDate}
            onChange={(event) => {
              const value = event.target.value;
              setStartDate(value);
              if (endDate && value && endDate < value) setEndDate("");
            }}
          />

          <Input
            label={l.toDate}
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => {
              const value = event.target.value;
              setEndDate(value);
              if (startDate && value && value < startDate) setStartDate("");
            }}
          />
        </div>

        <div className="mb-5 flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasFilters}
          >
            {l.clearFilters}
          </Button>
        </div>

        {categoriesQuery.isError && (
          <p className="mb-4 text-sm text-danger" role="alert">
            {errorMessage(categoriesQuery.error, l.loadCategoriesError)}
          </p>
        )}

        {donationsQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.loadingDonations} />
          </div>
        ) : donationsQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {errorMessage(donationsQuery.error, l.loadDonationsError)}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => donationsQuery.refetch()}
            >
              {l.tryAgain}
            </Button>
          </div>
        ) : donations.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">{l.noDonations}</p>

            <p className="mt-1 text-sm text-text-secondary">
              {l.noDonationsDescription}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.records}
              className="w-full min-w-[850px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.date}
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.category}
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.amount}
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.paymentMethod}
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.donor}
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {l.status}
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    {l.action}
                  </th>
                </tr>
              </thead>

              <tbody>
                {donations.map((donation) => {
                  const category = categories.find(
                    (item) => item.id === donation.category_id,
                  );

                  return (
                    <tr
                      key={donation.id}
                      className="border-b border-border last:border-0 hover:bg-sage/20"
                    >
                      <td className="whitespace-nowrap px-4 py-2">
                        {formatFinanceDate(donation.transaction_date, locale)}
                      </td>

                      <td className="px-4 py-2">
                        {category?.name ?? l.unknownCategory}
                      </td>

                      <td className="whitespace-nowrap px-4 py-2 font-medium text-text-primary">
                        {formatFinanceAmount(donation.amount, locale)}{" "}
                        {donation.currency_code}
                      </td>

                      <td className="px-4 py-2">{donation.payment_method}</td>

                      <td className="px-4 py-2">
                        {donation.is_anonymous ? (
                          <span className="text-text-secondary">
                            {l.anonymous}
                          </span>
                        ) : (
                          <span className="text-text-secondary">
                            {l.notDisplayed}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2">
                        <Badge variant={getStatusVariant(donation.status)}>
                          {financeStatusLabel(donation.status, l)}
                        </Badge>
                      </td>

                      <td className="px-4 py-2 text-right">
                        {donation.status === "PENDING" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditForm(donation)}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
