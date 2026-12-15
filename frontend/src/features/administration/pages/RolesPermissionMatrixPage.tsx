import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ArrowLeft, ShieldCheck } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";

import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

import {
  MATRIX_ROLES,
  PERMISSION_GROUPS,
  PERMISSION_MATRIX,
} from "@/permissions/permissionMatrix";

import type { MatrixAccess, MatrixRole } from "@/permissions/permissionMatrix";

import { staffManagementService } from "../services/staffManagementService";
import { permissionMatrixLabels } from "../i18n/permissionMatrixLabels";

const ACCESS_STYLES: Record<MatrixAccess, string> = {
  allowed: "bg-green-50 text-green-800",

  denied: "bg-gray-100 text-gray-700",

  assigned_zone: "bg-blue-50 text-blue-800",

  all_zones: "bg-blue-50 text-blue-800",

  church_wide: "bg-blue-50 text-blue-800",

  church_wide_or_zone: "bg-blue-50 text-blue-800",

  not_implied: "bg-amber-50 text-amber-900",

  not_specified: "bg-amber-50 text-amber-900",

  scope_unchanged: "bg-amber-50 text-amber-900",
};

const LEGEND_ACCESS = [
  "allowed",
  "denied",
  "assigned_zone",
  "all_zones",
  "church_wide",
  "church_wide_or_zone",
  "not_implied",
  "not_specified",
  "scope_unchanged",
] as const satisfies readonly MatrixAccess[];

interface PermissionBadgeProps {
  access: MatrixAccess;
  label: string;
}

function PermissionBadge({ access, label }: PermissionBadgeProps) {
  return (
    <span
      className={[
        "inline-flex rounded-md px-2 py-1",
        "text-xs font-medium leading-relaxed",
        ACCESS_STYLES[access],
      ].join(" ")}
    >
      {label}
    </span>
  );
}

export function RolesPermissionMatrixPage() {
  const { user, isAuthenticated, isLoading } = useAuth();

  const { language } = useLanguage();

  const labels = permissionMatrixLabels[language];

  if (isLoading) {
    return <output className="block p-4 text-sm">{labels.loading}</output>;
  }

  if (!isAuthenticated || !user || !hasRole(user, ROLE_ACCESS.administration)) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-border bg-white p-5 text-sm text-red-700"
      >
        {labels.restricted}
      </div>
    );
  }

  return (
    <RolesPermissionMatrixContent
      key={[
        user.id,
        getAuthSessionVersion(),
        [...user.roles].sort().join("|"),
      ].join(":")}
      user={user}
    />
  );
}

function RolesPermissionMatrixContent({ user }: { user: AuthUser }) {
  const { language, translations: t } = useLanguage();

  const labels = permissionMatrixLabels[language];

  const accountKey = [
    "administration",
    user.id,
    getAuthSessionVersion(),
    [...user.roles].sort().join("|"),
  ] as const;

  const rolesQuery = useQuery({
    queryKey: [...accountKey, "matrix-role-definitions"],

    queryFn: () => staffManagementService.listRoles(),

    retry: false,
  });

  function roleLabel(role: MatrixRole): string {
    if (role === "PUBLIC") {
      return labels.public;
    }

    return getRoleLabel(role, t);
  }

  return (
    <div className="min-w-0 space-y-4">
      {/* Back navigation */}

      <Link
        to="/administration"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={18} aria-hidden="true" />

        {labels.back}
      </Link>

      {/* Page header */}

      <header className="rounded-xl bg-primary p-4 text-white sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">{labels.title}</h1>

            <p className="mt-2 text-sm leading-relaxed text-white/90">
              {labels.description}
            </p>
          </div>

          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            {labels.readOnly}
          </span>
        </div>
      </header>

      {/* Existing role definitions from backend */}

      <section
        aria-label={labels.roleDefinitions}
        className="min-w-0 space-y-3 rounded-xl border border-border bg-white p-3"
      >
        <div>
          <h2 className="text-lg font-semibold text-primary">
            {labels.roleDefinitions}
          </h2>

          <p className="mt-1 text-sm text-text-secondary">
            {labels.roleDefinitionsDescription}
          </p>
        </div>

        {rolesQuery.isPending ? (
          <output className="block py-6 text-sm text-text-secondary">
            {labels.loading}
          </output>
        ) : rolesQuery.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-red-700">
              {labels.loadError}
            </p>

            <button
              type="button"
              disabled={rolesQuery.isFetching}
              onClick={() => void rolesQuery.refetch()}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-sage disabled:opacity-50"
            >
              {labels.retry}
            </button>
          </div>
        ) : !rolesQuery.data?.length ? (
          <p className="py-6 text-sm text-text-secondary">{labels.noRoles}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rolesQuery.data.map((role) => (
              <li
                key={role.id}
                className="min-w-0 space-y-3 rounded-xl border border-border bg-ivory p-4"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                  <ShieldCheck size={23} aria-hidden="true" />
                </div>

                <h3 className="break-words font-semibold text-primary">
                  {getRoleLabel(role.code, t)}
                </h3>

                <p className="break-all font-mono text-xs text-text-secondary">
                  {role.code}
                </p>

                <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs text-text-secondary">
                  {role.is_system_role
                    ? labels.systemRole
                    : labels.nonSystemRole}
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="text-xs leading-relaxed text-text-secondary">
          {labels.publicNotice}
        </p>
      </section>

      {/* Documented policy notice */}

      <aside className="space-y-3 rounded-xl border border-border bg-sage p-5">
        <p className="text-sm leading-relaxed text-primary">
          {labels.policyNotice}
        </p>

        <p className="text-sm leading-relaxed text-text-secondary">
          {labels.scopeNotice}
        </p>

        <p className="text-sm leading-relaxed text-text-secondary">
          {labels.multipleRolesNotice}
        </p>
      </aside>

      {/* Permission matrix */}

      <section
        aria-label={labels.matrix}
        className="min-w-0 space-y-3 rounded-xl border border-border bg-white p-3"
      >
        <div>
          <h2 className="text-lg font-semibold text-primary">
            {labels.matrix}
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            {labels.source}
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table
            aria-label={labels.matrix}
            className="w-full min-w-[850px] border-collapse text-left text-sm"
          >
            <thead className="bg-primary text-white">
              <tr>
                <th scope="col" className="w-[32%] px-3 py-2 font-semibold">
                  {labels.capability}
                </th>

                {MATRIX_ROLES.map((role) => (
                  <th
                    key={role}
                    scope="col"
                    className="w-[17%] px-3 py-2 font-semibold"
                  >
                    {roleLabel(role)}
                  </th>
                ))}
              </tr>
            </thead>

            {PERMISSION_GROUPS.map((group) => (
              <tbody key={group}>
                <tr className="bg-sage">
                  <th
                    scope="rowgroup"
                    colSpan={MATRIX_ROLES.length + 1}
                    className="p-3 font-semibold text-primary"
                  >
                    {labels.groups[group]}
                  </th>
                </tr>

                {PERMISSION_MATRIX.filter((entry) => entry.group === group).map(
                  (entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-border last:border-b-0 hover:bg-ivory"
                    >
                      <th
                        scope="row"
                        className="px-3 py-2 align-top font-medium text-text-primary"
                      >
                        {labels.capabilities[entry.id]}
                      </th>

                      {MATRIX_ROLES.map((role) => {
                        const access = entry.access[role];

                        return (
                          <td key={role} className="p-3 align-top">
                            <PermissionBadge
                              access={access}
                              label={labels.access[access]}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ),
                )}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      {/* Permission legend */}

      <section
        aria-label={labels.legend}
        className="space-y-3 rounded-xl border border-border bg-white p-3"
      >
        <h2 className="text-lg font-semibold text-primary">{labels.legend}</h2>

        <div className="flex flex-wrap gap-3">
          {LEGEND_ACCESS.map((access) => (
            <PermissionBadge
              key={access}
              access={access}
              label={labels.access[access]}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
