import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { useLanguage } from "@/i18n/useLanguage";
import { AdministrationOverview } from "../components/AdministrationOverview";

export function AdministrationPage() {
  const { translations: t } = useLanguage();

  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#audit-logs") {
      document.getElementById("audit-logs")?.scrollIntoView({ block: "start" });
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

      <AdministrationOverview />
    </div>
  );
}
