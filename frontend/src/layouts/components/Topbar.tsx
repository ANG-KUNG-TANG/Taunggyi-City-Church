import { Menu, LogOut, UserCircle } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const { translations: t } = useLanguage();

  const roleLabels: Record<string, string> = {
    ZONE_LEADER: t.roles.zoneLeader,
    PASTOR: t.roles.pastor,
    ADMINISTRATOR: t.roles.administrator,
  };

  function handleLogout() {
    void logout().catch(() => undefined);
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-20 items-center justify-between gap-2 border-b border-border bg-white px-4 py-3 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={t.common.openNavigationMenu}
          className="shrink-0 rounded-lg p-2 text-text-secondary hover:bg-sage lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div className="min-w-0">
          <h2 className="hidden text-lg font-semibold text-text-primary md:block">
            {t.common.communityManagement}
          </h2>

          <p className="text-xs text-text-secondary">{t.common.appName}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <LanguageSelector />

        <div className="hidden items-center gap-2 lg:flex">
          <UserCircle size={34} className="text-primary" />

          <div>
            <p className="text-sm font-medium text-text-primary">
              {user?.email ?? t.common.user}
            </p>

            <p className="text-xs text-text-secondary">
              {user?.roles.map((role) => roleLabels[role] ?? role).join(", ")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          aria-label={t.common.logout}
          className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-sage hover:text-primary"
        >
          <LogOut size={17} />

          <span className="hidden sm:inline">{t.common.logout}</span>
        </button>
      </div>
    </header>
  );
}
