import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";

export function SettingsPage() {
  const { translations: t } = useLanguage();

  return (
    <div className="space-y-6">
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
        className="rounded-xl border border-border bg-white p-6"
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

        <div className="mt-5 max-w-xs">
          <LanguageSelector />
        </div>

        <p className="mt-4 text-xs text-text-secondary">
          {t.settings.savedAcrossDevices}
        </p>
      </section>
    </div>
  );
}
