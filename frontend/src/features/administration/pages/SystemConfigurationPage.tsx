import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { isAxiosError } from "axios";

import { useAuth } from "@/auth/hooks/useAuth";
import type { AuthUser } from "@/auth/auth.types";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";
import { churchInfoKeys } from "@/features/churchInfo/hooks/useChurchInfo";

import { ChurchInformationForm } from "../components/ChurchInformationForm";
import { systemConfigurationLabels } from "../i18n/systemConfigurationLabels";
import { systemConfigurationService } from "../services/systemConfigurationService";
import type { ChurchInformationConfiguration } from "../types/systemConfiguration.types";

function ReadOnlySection({
  title,
  rows,
}: {
  title: string;
  rows: [string, string][];
}) {
  const { language } = useLanguage();
  const s = systemConfigurationLabels[language];
  return (
    <section
      aria-label={title}
      className="min-w-0 space-y-4 rounded-xl border border-border bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        <span className="rounded-full bg-sage px-3 py-1 text-xs font-medium text-primary">
          {s.readOnly}
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-lg bg-ivory p-3">
            <dt className="text-sm text-text-secondary">{label}</dt>
            <dd className="mt-1 break-words font-medium text-primary">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function codeLabel(labels: Record<string, string>, code: string): string {
  return Object.hasOwn(labels, code) ? labels[code] : code;
}

export function SystemConfigurationPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { language } = useLanguage();
  const s = systemConfigurationLabels[language];

  if (isLoading)
    return <output className="block p-4 text-sm">{s.loading}</output>;
  if (!isAuthenticated || !user || !hasRole(user, ROLE_ACCESS.administration)) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-border bg-white p-5 text-sm text-red-700"
      >
        {s.restricted}
      </p>
    );
  }
  const sessionVersion = getAuthSessionVersion();
  return (
    <SystemConfigurationContent
      key={`${user.id}:${sessionVersion}:${[...user.roles].sort().join("|")}`}
      user={user}
      sessionVersion={sessionVersion}
    />
  );
}

function SystemConfigurationContent({
  user,
  sessionVersion,
}: {
  user: AuthUser;
  sessionVersion: number;
}) {
  const { language, locale } = useLanguage();
  const s = systemConfigurationLabels[language];
  const queryClient = useQueryClient();
  const accountKey = [
    "administration",
    user.id,
    sessionVersion,
    [...user.roles].sort().join("|"),
  ] as const;
  const overviewKey = [...accountKey, "configuration-overview"] as const;
  const informationKey = [
    ...accountKey,
    "configuration-church-information",
  ] as const;
  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: ({ signal }) =>
      systemConfigurationService.getOverview(sessionVersion, signal),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const information = useQuery({
    queryKey: informationKey,
    queryFn: ({ signal }) =>
      systemConfigurationService.getInformation(sessionVersion, signal),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });

  function onSaved(record: ChurchInformationConfiguration) {
    // Invalidate public data even if a save finishes during logout.
    // Do not put private records into a new account's cache.
    queryClient.removeQueries({
      queryKey: churchInfoKeys.public(),
      exact: true,
      type: "inactive",
    });
    void queryClient.invalidateQueries({
      queryKey: churchInfoKeys.public(),
      exact: true,
    });
    if (getAuthSessionVersion() !== sessionVersion) return;
    void queryClient.cancelQueries({ queryKey: informationKey, exact: true });
    queryClient.setQueryData(informationKey, record);
    void queryClient.invalidateQueries({
      queryKey: accountKey,
      refetchType: "none",
    });
    void queryClient.invalidateQueries({ queryKey: overviewKey, exact: true });
  }

  async function onReload(): Promise<ChurchInformationConfiguration | null> {
    const result = await information.refetch({ throwOnError: true });
    if (result.data === undefined)
      throw new Error("Missing configuration response.");
    return result.data;
  }

  const denied = [overview.error, information.error].some(
    (error) =>
      isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0),
  );
  if (denied) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-border bg-white p-5 text-sm text-red-700"
      >
        {s.restricted}
      </p>
    );
  }

  const data = overview.data;
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);

  return (
    <div className="min-w-0 space-y-6">
      <Link
        to="/administration"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        {s.back}
      </Link>
      <header className="rounded-2xl bg-primary p-6 text-white sm:p-8">
        <h1 className="text-2xl font-bold">{s.title}</h1>
        <p className="mt-2 text-sm text-white/90">{s.description}</p>
      </header>
      {information.isPending ? (
        <output className="block text-sm text-text-secondary">
          {s.loading}
        </output>
      ) : information.data === undefined ? (
        <div className="space-y-3 rounded-xl border border-border bg-white p-5">
          <p role="alert" className="text-sm text-red-700">
            {s.loadError}
          </p>
          <button
            type="button"
            className="rounded-lg border border-border px-4 py-2 text-sm text-primary"
            onClick={() => void information.refetch()}
          >
            {s.retry}
          </button>
        </div>
      ) : (
        <ChurchInformationForm
          information={information.data}
          timezone={data?.regional.timezone ?? "UTC"}
          sessionVersion={sessionVersion}
          onSaved={onSaved}
          onReload={onReload}
        />
      )}
      {overview.isPending ? (
        <output className="block text-sm text-text-secondary">
          {s.loading}
        </output>
      ) : overview.isError || !data ? (
        <div className="space-y-3 rounded-xl border border-border bg-white p-5">
          <p role="alert" className="text-sm text-red-700">
            {s.loadError}
          </p>
          <button
            type="button"
            className="rounded-lg border border-border px-4 py-2 text-sm text-primary"
            onClick={() => void overview.refetch()}
          >
            {s.retry}
          </button>
        </div>
      ) : (
        <>
          <ReadOnlySection
            title={s.regional}
            rows={[
              [s.timezone, data.regional.timezone],
              [s.awareTimestamps, data.regional.use_timezone ? s.yes : s.no],
              [
                s.languages,
                data.regional.supported_languages
                  .map((code) => codeLabel(s.languageNames, code))
                  .join(", "),
              ],
              [
                s.defaultLanguage,
                codeLabel(s.languageNames, data.regional.default_language),
              ],
            ]}
          />
          <p className="text-sm text-text-secondary">{s.policyNotice}</p>
          <ReadOnlySection
            title={s.financial}
            rows={[
              [s.currencyPattern, data.financial.currency_code_pattern],
              [
                s.currencyLength,
                number(data.financial.currency_code_max_length),
              ],
              [
                s.paymentLength,
                number(data.financial.payment_method_max_length),
              ],
              [
                s.fundTypes,
                data.financial.fund_transaction_types
                  .map((code) => codeLabel(s.fundNames, code))
                  .join(", "),
              ],
              [
                s.categoryScopes,
                data.financial.category_scopes
                  .map((code) => codeLabel(s.scopeNames, code))
                  .join(", "),
              ],
            ]}
          />
          <ReadOnlySection
            title={s.technical}
            rows={[
              [s.application, data.system.application],
              [s.apiVersion, data.system.api_version],
              [s.databaseEngine, data.system.database_engine],
            ]}
          />
        </>
      )}
    </div>
  );
}
