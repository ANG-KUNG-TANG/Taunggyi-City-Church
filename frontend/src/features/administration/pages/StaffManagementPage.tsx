import { useId, useState } from "react";
import type { FormEvent } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ArrowLeft, Pencil, Plus } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

import {
  DashboardSection,
  DashboardStat,
} from "@/features/dashboard/components/DashboardSection";

import { formatDashboardNumber } from "@/features/dashboard/utils/dashboardFormatting";

import { StaffAccountForm } from "../components/StaffAccountForm";
import { administrationService } from "../services/administrationService";
import { staffManagementService } from "../services/staffManagementService";

import type { StaffAccount, StaffStatus } from "../types/staffManagement.types";

type EditorState =
  { mode: "create" } | { mode: "edit"; account: StaffAccount } | null;

const controlClass =
  "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary";

const secondaryButton =
  "rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary disabled:opacity-40";

export function StaffManagementPage() {
  const { user } = useAuth();
  const { translations: t } = useLanguage();

  if (!user || !hasRole(user, ROLE_ACCESS.administration)) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {t.staffManagement.restricted}
      </p>
    );
  }

  return (
    <StaffManagementContent
      key={`${user.id}:${getAuthSessionVersion()}`}
      user={user}
    />
  );
}

function StaffManagementContent({ user }: { user: AuthUser }) {
  const { translations: t, locale } = useLanguage();
  const s = t.staffManagement;

  const queryClient = useQueryClient();
  const filterId = useId();

  const [draftSearch, setDraftSearch] = useState("");

  const [draftStatus, setDraftStatus] = useState<StaffStatus>("all");

  const [search, setSearch] = useState("");

  const [status, setStatus] = useState<StaffStatus>("all");

  const [page, setPage] = useState(1);

  const [editor, setEditor] = useState<EditorState>(null);

  const [success, setSuccess] = useState<"created" | "updated" | null>(null);

  const accountKey = [
    "administration",
    user.id,
    getAuthSessionVersion(),
    [...user.roles].sort().join("|"),
  ] as const;

  const summaryQuery = useQuery({
    queryKey: [...accountKey, "summary"],
    queryFn: () => administrationService.getSummary(),
    retry: false,
  });

  const staffQuery = useQuery({
    queryKey: [...accountKey, "staff", page, search, status],

    queryFn: () =>
      staffManagementService.listStaff({
        page,
        search,
        status,
      }),

    retry: false,
  });

  const number = (value: number) => formatDashboardNumber(value, locale);

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: summaryQuery.data?.system.timezone ?? "UTC",
    }).format(new Date(value));
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSearch(draftSearch.trim());
    setStatus(draftStatus);
    setPage(1);
  }

  function clearFilters() {
    setDraftSearch("");
    setDraftStatus("all");

    setSearch("");
    setStatus("all");
    setPage(1);
  }

  function startCreate() {
    setSuccess(null);
    setEditor({ mode: "create" });
  }

  function startEdit(account: StaffAccount) {
    setSuccess(null);

    setEditor({
      mode: "edit",
      account,
    });
  }

  async function handleSaved(created: boolean) {
    setEditor(null);
    setSuccess(created ? "created" : "updated");

    if (created) {
      clearFilters();
    }

    // Refresh staff records, system counts and the audit overview.
    await queryClient.invalidateQueries({
      queryKey: accountKey,
    });
  }

  return (
    <div className="min-w-0 space-y-4">
      <Link
        to="/administration"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {s.back}
      </Link>

      <header className="space-y-2 rounded-xl bg-primary p-4 text-white sm:p-5">
        <h1 className="text-2xl font-bold">{s.title}</h1>

        <p className="text-sm text-white/90">{s.description}</p>
      </header>

      <DashboardSection title={t.administration.overview} query={summaryQuery}>
        {(summary) => (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <DashboardStat
              label={s.totalStaff}
              value={number(summary.staff.total)}
            />

            <DashboardStat
              label={s.activeStaff}
              value={number(summary.staff.active)}
            />

            <DashboardStat
              label={s.inactiveStaff}
              value={number(summary.staff.inactive)}
            />
          </dl>
        )}
      </DashboardSection>

      {success && (
        <output className="block rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {success === "created" ? s.successCreated : s.successUpdated}
        </output>
      )}

      {editor ? (
        <StaffAccountForm
          key={editor.mode === "edit" ? editor.account.id : "create"}
          account={editor.mode === "edit" ? editor.account : null}
          accountKey={accountKey}
          onCancel={() => setEditor(null)}
          onSaved={handleSaved}
        />
      ) : (
        <section
          aria-label={s.directory}
          className="space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-primary">
              {s.directory}
            </h2>

            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
            >
              <Plus size={18} aria-hidden="true" />
              {s.createStaff}
            </button>
          </div>

          <form
            onSubmit={applyFilters}
            className="grid grid-cols-1 items-end gap-3 rounded-lg bg-ivory p-3 lg:grid-cols-[minmax(0,1fr)_180px_auto]"
          >
            <div className="space-y-2">
              <label
                htmlFor={`${filterId}-search`}
                className="text-sm font-medium text-text-primary"
              >
                {s.search}
              </label>

              <input
                id={`${filterId}-search`}
                type="search"
                className={controlClass}
                maxLength={254}
                placeholder={s.searchPlaceholder}
                value={draftSearch}
                onChange={(event) => setDraftSearch(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor={`${filterId}-status`}
                className="text-sm font-medium text-text-primary"
              >
                {s.status}
              </label>

              <select
                id={`${filterId}-status`}
                className={controlClass}
                value={draftStatus}
                onChange={(event) =>
                  setDraftStatus(event.target.value as StaffStatus)
                }
              >
                <option value="all">{s.allStatuses}</option>
                <option value="active">{s.active}</option>
                <option value="inactive">{s.inactive}</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
              >
                {s.apply}
              </button>

              <button
                type="button"
                onClick={clearFilters}
                className={secondaryButton}
              >
                {s.clear}
              </button>
            </div>
          </form>

          {staffQuery.isPending ? (
            <output className="block py-8 text-sm text-text-secondary">
              {t.common.loading}
            </output>
          ) : staffQuery.isError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-red-700">
                {s.loadError}
              </p>

              <button
                type="button"
                onClick={() => void staffQuery.refetch()}
                disabled={staffQuery.isFetching}
                className={secondaryButton}
              >
                {s.retry}
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-text-secondary">
                {s.results}: {number(staffQuery.data.count)}
              </p>

              {staffQuery.data.results.length === 0 ? (
                <p className="py-8 text-sm text-text-secondary">{s.noStaff}</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table
                    aria-label={s.directory}
                    className="w-full min-w-[800px] text-left text-sm"
                  >
                    <thead className="bg-sage text-primary">
                      <tr>
                        <th scope="col" className="p-3">
                          {s.fullName}
                        </th>

                        <th scope="col" className="p-3">
                          {s.email}
                        </th>

                        <th scope="col" className="p-3">
                          {s.roles}
                        </th>

                        <th scope="col" className="p-3">
                          {s.status}
                        </th>

                        <th scope="col" className="p-3">
                          {s.createdAt}
                        </th>

                        <th scope="col" className="p-3">
                          {s.action}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {staffQuery.data.results.map((account) => {
                        const fullName = [account.first_name, account.last_name]
                          .filter(Boolean)
                          .join(" ");

                        return (
                          <tr
                            key={account.id}
                            className="border-b border-border last:border-0 hover:bg-ivory"
                          >
                            <th
                              scope="row"
                              className="p-3 font-medium text-text-primary"
                            >
                              {fullName || "—"}
                            </th>

                            <td className="min-w-40 break-all p-3 text-text-secondary">
                              {account.email}
                            </td>

                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                {account.roles.length === 0 ? (
                                  <span className="text-xs text-text-secondary">
                                    {s.noRoles}
                                  </span>
                                ) : (
                                  account.roles.map((role) => (
                                    <span
                                      key={role}
                                      className="rounded-full bg-sage px-2 py-1 text-xs text-primary"
                                    >
                                      {getRoleLabel(role, t)}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>

                            <td className="p-3">
                              <span
                                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                                  account.is_active
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-700"
                                }`}
                              >
                                {account.is_active ? s.active : s.inactive}
                              </span>
                            </td>

                            <td className="whitespace-nowrap p-3 text-text-secondary">
                              {formatDate(account.created_at)}
                            </td>

                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  aria-label={`${s.edit}: ${account.email}`}
                                  onClick={() => startEdit(account)}
                                  className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-sage"
                                >
                                  <Pencil size={15} aria-hidden="true" />
                                  {s.edit}
                                </button>

                                <Link
                                  to={`/administration/staff/${account.id}`}
                                  aria-label={`${t.staffLifecycle.manageAccount}: ${account.email}`}
                                  className="inline-flex items-center rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white"
                                >
                                  {t.staffLifecycle.manageAccount}
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={!staffQuery.data.previous}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className={secondaryButton}
                >
                  {s.previous}
                </button>

                <span className="text-sm text-text-secondary">
                  {s.page} {number(page)}
                </span>

                <button
                  type="button"
                  disabled={!staffQuery.data.next}
                  onClick={() => setPage((current) => current + 1)}
                  className={secondaryButton}
                >
                  {s.next}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
