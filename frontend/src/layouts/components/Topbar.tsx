import { Menu } from "lucide-react";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";

interface TopbarProps {
  isOpen: boolean;
  onMenuClick: () => void;
}

export function Topbar({ isOpen, onMenuClick }: TopbarProps) {
  const { translations: t } = useLanguage();
  return (
    <header className="tcc-workspace-header">
      <div className="tcc-workspace-header-identity">
        <button
          id="tcc-mobile-menu"
          type="button"
          onClick={onMenuClick}
          aria-label={t.common.openNavigationMenu}
          aria-controls="tcc-workspace-sidebar"
          aria-expanded={isOpen}
          className="tcc-workspace-mobile-toggle"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="tcc-workspace-header-title">
            {t.common.communityManagement}
          </p>
          <p className="tcc-workspace-header-subtitle">{t.common.appName}</p>
        </div>
      </div>
      <div className="tcc-workspace-language">
        <LanguageSelector />
      </div>
    </header>
  );
}
