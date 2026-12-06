import { Menu } from "lucide-react";

import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";
import { UserDropdown } from "./UserDropdown";

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { translations: t } = useLanguage();

  return (
    <header className="sticky top-0 z-30 flex min-h-20 items-center justify-between gap-2 border-b border-border bg-white px-4 py-3 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={t.common.openNavigationMenu}
          className="shrink-0 rounded-lg p-2 text-text-secondary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary lg:hidden"
        >
          <Menu size={22} aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <h2 className="hidden text-lg font-semibold text-text-primary md:block">
            {t.common.communityManagement}
          </h2>

          <p className="break-words text-xs text-text-secondary">
            {t.common.appName}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <LanguageSelector />
        <UserDropdown />
      </div>
    </header>
  );
}
