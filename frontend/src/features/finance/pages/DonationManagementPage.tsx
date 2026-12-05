import { useState, type FormEvent } from "react";

import { getApiErrorMessage } from "@/api/errorHandler";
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

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            Donation Management
          </h1>

          <p className="mt-1 text-sm text-text-secondary">
            Record, review and manage church donations.
          </p>
        </div>

        <Button onClick={openCreateForm}>Record donation</Button>
      </div>

      {formMode && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                {formMode === "create"
                  ? "Record a donation"
                  : "Edit pending donation"}
              </CardTitle>

              <CardDescription>
                {formMode === "create"
                  ? "Enter the donation details below. New donations require authorisation."
                  : "Only pending donations can be edited."}
              </CardDescription>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={closeForm}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Transaction date"
                type="date"
                required
                value={formValues.transaction_date}
                onChange={(event) =>
                  updateField("transaction_date", event.target.value)
                }
              />

              <Input
                label="Donation amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                value={formValues.amount}
                onChange={(event) => updateField("amount", event.target.value)}
              />

              <Input
                label="Currency code"
                required
                maxLength={3}
                minLength={3}
                pattern="[A-Z]{3}"
                placeholder="MMK"
                value={formValues.currency_code}
                onChange={(event) =>
                  updateField("currency_code", event.target.value.toUpperCase())
                }
                hint="Use a three-letter currency code."
              />

              <div className="w-full space-y-1.5">
                <label
                  htmlFor="donation-category"
                  className="block text-sm font-medium text-text-primary"
                >
                  Donation category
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
                  <option value="">Select a category</option>

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                {categoriesQuery.isError && (
                  <p className="text-xs text-danger" role="alert">
                    {getApiErrorMessage(
                      categoriesQuery.error,
                      "Unable to load donation categories.",
                    )}
                  </p>
                )}
              </div>

              <Input
                label="Payment method"
                required
                maxLength={40}
                placeholder="Cash, bank transfer, etc."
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
                  Anonymous donation
                </label>
              </div>

              {!formValues.is_anonymous && (
                <div className="md:col-span-2">
                  <Input
                    label="Donor identity"
                    maxLength={200}
                    placeholder="Donor name or identification"
                    value={formValues.donor_identity}
                    onChange={(event) =>
                      updateField("donor_identity", event.target.value)
                    }
                    hint="Optional. This information is not displayed in the donation table."
                  />
                </div>
              )}

              <div className="md:col-span-2">
                <label
                  htmlFor="donation-notes"
                  className="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  Notes
                </label>

                <textarea
                  id="donation-notes"
                  rows={3}
                  value={formValues.notes}
                  onChange={(event) => updateField("notes", event.target.value)}
                  placeholder="Additional information (optional)"
                  className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {mutationError && (
              <p
                className="rounded-lg bg-red-50 p-3 text-sm text-danger"
                role="alert"
              >
                {getApiErrorMessage(
                  mutationError,
                  "Unable to save the donation.",
                )}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={closeForm}
                disabled={isSubmitting}
              >
                Cancel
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
                {formMode === "create" ? "Save donation" : "Save changes"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Donation records</CardTitle>

            <CardDescription>
              {donationsQuery.data
                ? `${donations.length} donation records found`
                : "Review and manage recorded donations."}
            </CardDescription>
          </div>
        </CardHeader>

        <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label
              htmlFor="filter-status"
              className="text-sm font-medium text-text-primary"
            >
              Status
            </label>

            <select
              id="filter-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as FinancialStatus | "")
              }
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="AUTHORISED">Authorised</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="filter-category"
              className="text-sm font-medium text-text-primary"
            >
              Category
            </label>

            <select
              id="filter-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm"
            >
              <option value="">All categories</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="From date"
            type="date"
            value={startDate}
            onChange={(event) => {
              const value = event.target.value;
              setEndDate(value);

              if (startDate && value && value < startDate) {
                setStartDate("");
              }
            }}
          />

          <Input
            label="To date"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>

        <div className="mb-5 flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasFilters}
          >
            Clear filters
          </Button>
        </div>

        {categoriesQuery.isError && (
          <p className="mb-4 text-sm text-danger" role="alert">
            {getApiErrorMessage(
              categoriesQuery.error,
              "Unable to load donation categories.",
            )}
          </p>
        )}

        {donationsQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label="Loading donations" />
          </div>
        ) : donationsQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(
                donationsQuery.error,
                "Unable to load donation records.",
              )}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => donationsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : donations.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">No donations found</p>

            <p className="mt-1 text-sm text-text-secondary">
              Record a donation or adjust your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Payment method</th>
                  <th className="px-4 py-3 font-medium">Donor</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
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
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatDate(donation.transaction_date)}
                      </td>

                      <td className="px-4 py-3">
                        {category?.name ?? "Unknown category"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-medium text-text-primary">
                        {donation.amount} {donation.currency_code}
                      </td>

                      <td className="px-4 py-3">{donation.payment_method}</td>

                      <td className="px-4 py-3">
                        {donation.is_anonymous ? (
                          <span className="text-text-secondary">Anonymous</span>
                        ) : (
                          <span className="text-text-secondary">
                            Not displayed
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <Badge variant={getStatusVariant(donation.status)}>
                          {donation.status}
                        </Badge>
                      </td>

                      <td className="px-4 py-3 text-right">
                        {donation.status === "PENDING" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditForm(donation)}
                          >
                            Edit
                          </Button>
                        ) : (
                          <span className="text-xs text-text-secondary">
                            Locked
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
