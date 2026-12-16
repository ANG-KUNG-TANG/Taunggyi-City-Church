import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { PasswordChangePanel } from "@/features/settings/components/PasswordChangePanel";
import { SessionManagementPanel } from "@/features/settings/components/SessionManagementPanel";
import { SecurityHistoryPanel } from "@/features/settings/components/SecurityHistoryPanel";
import { WorkspacePreferencePanel } from "@/features/settings/components/WorkspacePreferencePanel";
import { useLanguage } from "@/i18n/useLanguage";

export function SettingsPage() {
  const { translations: t } = useLanguage();

  return (
    <div className="min-w-0 space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-text-primary">
          {t.settings.title}
        </h1>

        <p className="mt-2 text-sm text-text-secondary">
          {t.settings.description}
        </p>
      </header>

      <section
        aria-labelledby="language-preference-heading"
        className="w-full max-w-4xl min-w-0 rounded-xl border border-border bg-white p-3 sm:p-4"
      >
        <h2
          id="language-preference-heading"
          className="text-lg font-semibold text-text-primary"
        >
          {t.settings.languagePreference}
        </h2>

        <p className="mt-2 text-sm text-text-secondary">
          {t.settings.languageDescription}
        </p>

        <div className="mt-3 w-full max-w-xs">
          <LanguageSelector />
        </div>

        <p className="mt-3 text-xs text-text-secondary">
          {t.settings.savedAcrossDevices}
        </p>
      </section>
      <PasswordChangePanel />
      <SessionManagementPanel />
      <SecurityHistoryPanel />
      <WorkspacePreferencePanel />
    </div>
  );
}
