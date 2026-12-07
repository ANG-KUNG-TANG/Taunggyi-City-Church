import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

import {
  ArrowRight,
  ClipboardList,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

import { useLanguage } from "@/i18n/useLanguage";
import { auditLabels } from "@/features/audit/i18n/auditLabels";

import { AdministrationOverview } from "../components/AdministrationOverview";
import { permissionMatrixLabels } from "../i18n/permissionMatrixLabels";
import { systemConfigurationLabels } from "../i18n/systemConfigurationLabels";

export function AdministrationPage() {
  const { translations: t, language } = useLanguage();

  const roleLabels = permissionMatrixLabels[language];
  const configurationLabels = systemConfigurationLabels[language];
  const audit = auditLabels[language];

  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#audit-logs") {
      document
        .getElementById("audit-logs")
        ?.scrollIntoView?.({ block: "start" });
    }
  }, [hash]);

  return (
    <div className="min-w-0 space-y-6">
      <header className="rounded-2xl bg-primary p-6 text-white sm:p-8">
        <h1 className="text-2xl font-bold">{t.common.administration}</h1>

        <p className="mt-2 text-sm text-white/90">
          {t.administration.description}
        </p>
      </header>

      <Link
        to="/administration/staff"
        className="flex items-center gap-4 rounded-xl border border-border bg-white p-5 text-primary transition-colors hover:bg-sage"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light">
          <Users size={24} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{t.staffManagement.manageStaff}</h2>

          <p className="mt-1 text-sm text-text-secondary">
            {t.staffManagement.description}
          </p>
        </div>

        <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
      </Link>

      <Link
        to="/administration/roles"
        className="flex items-center gap-4 rounded-xl border border-border bg-white p-5 text-primary transition-colors hover:bg-sage"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light">
          <ShieldCheck size={24} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{roleLabels.title}</h2>

          <p className="mt-1 text-sm text-text-secondary">
            {roleLabels.description}
          </p>
        </div>

        <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
      </Link>

      <Link
        to="/administration/configuration"
        className="flex items-center gap-4 rounded-xl border border-border bg-white p-5 text-primary transition-colors hover:bg-sage"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light">
          <Settings size={24} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{configurationLabels.title}</h2>

          <p className="mt-1 text-sm text-text-secondary">
            {configurationLabels.description}
          </p>
        </div>

        <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
      </Link>

      <Link
        to="/administration/audit-logs"
        className="flex items-center gap-4 rounded-xl border border-border bg-white p-5 text-primary transition-colors hover:bg-sage"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light">
          <ClipboardList size={24} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{audit.general}</h2>
          <p className="mt-1 text-sm text-text-secondary">
            {audit.generalDescription}
          </p>
        </div>
        <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
      </Link>

      <AdministrationOverview />
    </div>
  );
}
