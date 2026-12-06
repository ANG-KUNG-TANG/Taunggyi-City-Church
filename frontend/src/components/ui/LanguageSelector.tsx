import { LANGUAGE_OPTIONS, isLanguage } from "@/i18n/config";

import { useLanguage } from "@/i18n/useLanguage";

export function LanguageSelector() {
  const {
    language,
    setLanguage,
    translations: t,
    status,
    retryAccountPreference,
  } = useLanguage();

  const disabled =
    status === "loading" || status === "saving" || status === "load-error";

  return (
    <div className="min-w-0">
      <select
        aria-label={t.common.language}
        aria-busy={status === "loading" || status === "saving"}
        disabled={disabled}
        value={language}
        onChange={(event) => {
          if (isLanguage(event.target.value)) {
            setLanguage(event.target.value);
          }
        }}
        className="min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value} lang={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {status === "loading" && (
        <output className="mt-1 block text-xs">
          {t.settings.loadingPreference}
        </output>
      )}

      {status === "saving" && (
        <output className="mt-1 block text-xs">
          {t.settings.savingPreference}
        </output>
      )}

      {status === "load-error" && (
        <div className="mt-1 text-xs">
          <p role="alert" className="text-red-700">
            {t.settings.loadError}
          </p>

          <button
            type="button"
            onClick={retryAccountPreference}
            className="mt-1 underline"
          >
            {t.settings.retry}
          </button>
        </div>
      )}

      {status === "save-error" && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {t.settings.saveError}
        </p>
      )}
    </div>
  );
}
