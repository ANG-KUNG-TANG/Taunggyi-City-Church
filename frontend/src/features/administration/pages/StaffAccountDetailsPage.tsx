import { useId, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Link, useParams } from "react-router-dom";

import { ArrowLeft, ShieldCheck, UserRound } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

import { formatDashboardNumber } from "@/features/dashboard/utils/dashboardFormatting";

import { administrationService } from "../services/administrationService";
import { staffManagementService } from "../services/staffManagementService";
import { staffLifecycleService } from "../services/staffLifecycleService";

import type { StaffLifecycleOperation } from "../types/staffLifecycle.types";

const supportedRoles = ["ADMINISTRATOR", "PASTOR", "ZONE_LEADER"];

const primaryButton =
  "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40";

const secondaryButton =
  "rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40";

const dangerButton =
  "rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-40";

const sectionClass =
  "min-w-0 space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4";

export function StaffAccountDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { translations: t } = useLanguage();

  if (!user || !hasRole(user, ROLE_ACCESS.administration)) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {t.staffLifecycle.restricted}
      </p>
    );
  }

  if (!id) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {t.staffLifecycle.loadError}
      </p>
    );
  }

  return (
    <StaffAccountDetailsContent
      key={`${user.id}:${getAuthSessionVersion()}:${id}`}
      user={user}
      id={id}
    />
  );
}

function StaffAccountDetailsContent({
  user,
  id,
}: {
  user: AuthUser;
  id: string;
}) {
  const { translations: t, locale } = useLanguage();

  const s = t.staffLifecycle;
  const directory = t.staffManagement;

  const queryClient = useQueryClient();
  const selectId = useId();

  const isSelf = user.id === id;

  const [selectedRole, setSelectedRole] = useState("");

  const [page, setPage] = useState(1);

  const [confirmation, setConfirmation] =
    useState<StaffLifecycleOperation | null>(null);

  const [saved, setSaved] = useState(false);

  const accountKey = [
    "administration",
    user.id,
    getAuthSessionVersion(),
    [...user.roles].sort().join("|"),
  ] as const;

  const staffDetailKey = [...accountKey, "staff-detail", id] as const;

  const accountQuery = useQuery({
    queryKey: staffDetailKey,
    queryFn: () => staffManagementService.getStaff(id),
    retry: false,
  });

  const rolesQuery = useQuery({
    queryKey: [...accountKey, "role-definitions"],
    queryFn: () => staffManagementService.listRoles(),
    enabled: !isSelf,
    retry: false,
  });

  const historyQuery = useQuery({
    queryKey: [...accountKey, "role-history", id, page],
    queryFn: () => staffLifecycleService.getRoleHistory(id, page),
    retry: false,
  });

  const summaryQuery = useQuery({
    queryKey: [...accountKey, "summary"],
    queryFn: () => administrationService.getSummary(),
    retry: false,
  });

  const mutation = useMutation({
    retry: false,

    mutationFn: (operation: StaffLifecycleOperation) => {
      if (operation.kind === "status") {
        return staffLifecycleService.setStatus(id, operation.isActive);
      }

      return staffLifecycleService.changeRole(
        id,
        operation.role,
        operation.action,
      );
    },

    onSuccess: async (updatedAccount) => {
      queryClient.setQueryData(staffDetailKey, updatedAccount);

      setConfirmation(null);
      setSelectedRole("");
      setPage(1);
      setSaved(true);

      await queryClient.invalidateQueries({
        queryKey: accountKey,
      });
    },
  });

  function openConfirmation(operation: StaffLifecycleOperation) {
    if (isSelf || mutation.isPending || confirmation !== null) {
      return;
    }

    mutation.reset();
    setSaved(false);
    setConfirmation(operation);
  }

  function confirmOperation() {
    if (isSelf || mutation.isPending || !confirmation) {
      return;
    }

    mutation.mutate(confirmation);
  }

  const timezone = summaryQuery.data?.system.timezone ?? "UTC";

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timezone,
    }).format(new Date(value));
  }

  const number = (value: number) => formatDashboardNumber(value, locale);

  const controlsDisabled =
    isSelf || mutation.isPending || confirmation !== null;

  if (accountQuery.isPending) {
    return (
      <output className="block py-8 text-sm text-text-secondary">
        {t.common.loading}
      </output>
    );
  }

  if (accountQuery.isError || !accountQuery.data) {
    return (
      <div className={sectionClass}>
        <p role="alert" className="text-sm text-red-700">
          {s.loadError}
        </p>

        <button
          type="button"
          className={secondaryButton}
          onClick={() => void accountQuery.refetch()}
          disabled={accountQuery.isFetching}
        >
          {s.retry}
        </button>

        <Link
          to="/administration/staff"
          className="block text-sm font-medium text-primary underline"
        >
          {s.back}
        </Link>
      </div>
    );
  }

  const account = accountQuery.data;

  const fullName = [account.first_name, account.last_name]
    .filter(Boolean)
    .join(" ");

  const currentSupportedRoles = account.roles.filter((role) =>
    supportedRoles.includes(role),
  );

  const availableRoles =
    rolesQuery.data?.filter(
      (role) =>
        supportedRoles.includes(role.code) &&
        !account.roles.includes(role.code),
    ) ?? [];

  const selectedRoleAvailable = availableRoles.some(
    (role) => role.code === selectedRole,
  );

  const cannotActivate =
    !account.is_active && currentSupportedRoles.length === 0;

  return (
    <div className="min-w-0 space-y-4">
      <Link
        to="/administration/staff"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {s.back}
      </Link>

      <header className="rounded-xl bg-primary p-4 text-white sm:p-5">
        <h1 className="text-2xl font-bold">{s.title}</h1>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
            <UserRound size={28} aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold">
              {fullName || account.email}
            </h2>

            <p className="break-all text-sm text-white/90">{account.email}</p>
          </div>

          <span className="rounded-full bg-white/15 px-3 py-1 text-sm">
            {account.is_active ? directory.active : directory.inactive}
          </span>
        </div>

        <p className="mt-4 text-sm text-white/90">{s.description}</p>
      </header>

      {isSelf && (
        <p className="rounded-xl border border-border bg-ivory p-4 text-sm text-text-secondary">
          {s.selfProtection}
        </p>
      )}

      {saved && (
        <output className="block rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {s.success}
        </output>
      )}

      {/* Explicit confirmation before any mutation */}

      {confirmation && (
        <section
          aria-label={s.confirmTitle}
          className="space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-5"
        >
          <h2 className="font-semibold text-primary">{s.confirmTitle}</h2>

          <p className="break-all text-sm font-medium text-text-primary">
            {account.email}
          </p>

          {confirmation.kind === "status" ? (
            <p className="text-sm text-text-primary">
              {confirmation.isActive
                ? s.activationNotice
                : s.deactivationNotice}
            </p>
          ) : (
            <>
              <p className="font-medium text-primary">
                {confirmation.action === "assign" ? s.assignRole : s.revokeRole}
                : {getRoleLabel(confirmation.role, t)}
              </p>

              <p className="text-sm text-text-primary">{s.roleNotice}</p>
            </>
          )}

          {((confirmation.kind === "status" &&
            confirmation.isActive &&
            account.roles.includes("ZONE_LEADER")) ||
            (confirmation.kind === "role" &&
              confirmation.role === "ZONE_LEADER" &&
              confirmation.action === "assign")) && (
            <p className="text-sm text-text-primary">{s.zoneNotice}</p>
          )}

          {mutation.isError && (
            <p role="alert" className="text-sm text-red-700">
              {s.error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={mutation.isPending}
              className={secondaryButton}
              onClick={() => {
                mutation.reset();
                setConfirmation(null);
              }}
            >
              {s.cancel}
            </button>

            <button
              type="button"
              disabled={isSelf || mutation.isPending}
              className={primaryButton}
              onClick={confirmOperation}
            >
              {mutation.isPending ? s.applying : s.confirm}
            </button>
          </div>
        </section>
      )}

      {/* Account information */}

      <section aria-label={s.information} className={sectionClass}>
        <h2 className="text-lg font-semibold text-primary">{s.information}</h2>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            [directory.firstName, account.first_name],
            [directory.lastName, account.last_name],
            [directory.email, account.email],
            [
              directory.createdAt,
              `${formatDate(account.created_at)} (${timezone})`,
            ],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-lg bg-ivory p-4">
              <dt className="text-sm text-text-secondary">{label}</dt>

              <dd className="mt-1 break-words font-medium text-primary">
                {value || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Activation and deactivation */}

      <section aria-label={s.security} className={sectionClass}>
        <h2 className="text-lg font-semibold text-primary">{s.security}</h2>

        <p className="text-sm text-text-secondary">
          {account.is_active ? s.deactivationNotice : s.activationNotice}
        </p>

        {cannotActivate && (
          <p className="text-sm text-amber-800">{s.noRoleActivation}</p>
        )}

        <button
          type="button"
          disabled={controlsDisabled || cannotActivate}
          className={account.is_active ? dangerButton : primaryButton}
          onClick={() =>
            openConfirmation({
              kind: "status",
              isActive: !account.is_active,
            })
          }
        >
          {account.is_active ? s.deactivate : s.activate}
        </button>
      </section>

      {/* Current role assignments */}

      <section aria-label={s.assignedRoles} className={sectionClass}>
        <h2 className="text-lg font-semibold text-primary">
          {s.assignedRoles}
        </h2>

        <p className="text-sm text-text-secondary">{s.roleNotice}</p>

        {account.roles.length === 0 ? (
          <p className="text-sm text-text-secondary">{directory.noRoles}</p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {account.roles.map((role) => {
              const supported = supportedRoles.includes(role);

              const finalRole =
                supported &&
                account.is_active &&
                currentSupportedRoles.length <= 1;

              return (
                <div key={role} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <ShieldCheck
                      size={20}
                      className="shrink-0 text-primary"
                      aria-hidden="true"
                    />

                    <span className="min-w-0 flex-1 break-words font-medium text-primary">
                      {getRoleLabel(role, t)}
                    </span>

                    {supported && (
                      <button
                        type="button"
                        disabled={controlsDisabled || finalRole}
                        aria-label={`${s.revokeRole}: ${getRoleLabel(role, t)}`}
                        className={dangerButton}
                        onClick={() =>
                          openConfirmation({
                            kind: "role",
                            role,
                            action: "revoke",
                          })
                        }
                      >
                        {s.revokeRole}
                      </button>
                    )}
                  </div>

                  {finalRole && !isSelf && (
                    <p className="text-xs text-text-secondary">
                      {s.lastRoleNotice}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!isSelf && (
          <div className="space-y-3 border-t border-border pt-4">
            {rolesQuery.isPending ? (
              <output className="text-sm text-text-secondary">
                {t.common.loading}
              </output>
            ) : rolesQuery.isError ? (
              <>
                <p role="alert" className="text-sm text-red-700">
                  {s.roleLoadError}
                </p>

                <button
                  type="button"
                  className={secondaryButton}
                  disabled={rolesQuery.isFetching}
                  onClick={() => void rolesQuery.refetch()}
                >
                  {s.retry}
                </button>
              </>
            ) : availableRoles.length === 0 ? (
              <p className="text-sm text-text-secondary">
                {s.noAvailableRoles}
              </p>
            ) : (
              <>
                <label
                  htmlFor={selectId}
                  className="block text-sm font-medium text-text-primary"
                >
                  {s.availableRole}
                </label>

                <div className="flex flex-wrap gap-3">
                  <select
                    id={selectId}
                    disabled={controlsDisabled}
                    value={selectedRole}
                    onChange={(event) => setSelectedRole(event.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="">{s.chooseRole}</option>

                    {availableRoles.map((role) => (
                      <option key={role.id} value={role.code}>
                        {getRoleLabel(role.code, t)}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={controlsDisabled || !selectedRoleAvailable}
                    className={primaryButton}
                    onClick={() =>
                      openConfirmation({
                        kind: "role",
                        role: selectedRole,
                        action: "assign",
                      })
                    }
                  >
                    {s.assignRole}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Historical role assignments */}

      <section aria-label={s.history} className={sectionClass}>
        <h2 className="text-lg font-semibold text-primary">{s.history}</h2>

        {historyQuery.isPending ? (
          <output className="block py-6 text-sm text-text-secondary">
            {t.common.loading}
          </output>
        ) : historyQuery.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">
              {s.historyLoadError}
            </p>

            <button
              type="button"
              className={secondaryButton}
              disabled={historyQuery.isFetching}
              onClick={() => void historyQuery.refetch()}
            >
              {s.retry}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-text-secondary">
              {t.administration.timezone}: {timezone}
            </p>

            {historyQuery.data.results.length === 0 ? (
              <p className="text-sm text-text-secondary">{s.noHistory}</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table
                  aria-label={s.history}
                  className="w-full min-w-[680px] text-left text-sm"
                >
                  <thead className="bg-sage text-primary">
                    <tr>
                      {[
                        directory.roles,
                        s.assignedAt,
                        s.assignedBy,
                        s.revokedAt,
                        directory.status,
                      ].map((label) => (
                        <th key={label} scope="col" className="p-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {historyQuery.data.results.map((entry) => (
                      <tr
                        key={entry.id}
                        className="border-b border-border last:border-0"
                      >
                        <th
                          scope="row"
                          className="p-3 font-medium text-primary"
                        >
                          {getRoleLabel(entry.role, t)}
                        </th>

                        <td className="whitespace-nowrap p-3">
                          {formatDate(entry.assigned_at)}
                        </td>

                        <td className="p-3 font-mono text-xs">
                          {entry.assigned_by_id ??
                            t.administration.unavailableActor}
                        </td>

                        <td className="whitespace-nowrap p-3">
                          {entry.revoked_at
                            ? formatDate(entry.revoked_at)
                            : "—"}
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              entry.revoked_at
                                ? "bg-gray-100 text-gray-700"
                                : "bg-green-100 text-green-800"
                            }`}
                          >
                            {entry.revoked_at ? s.revoked : s.current}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!historyQuery.data.previous}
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
                disabled={!historyQuery.data.next}
                onClick={() => setPage((current) => current + 1)}
                className={secondaryButton}
              >
                {s.next}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
