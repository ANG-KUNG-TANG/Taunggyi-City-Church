import {
  CalendarCheck,
  ChartNoAxesCombined,
  LayoutDashboard,
  MapPinned,
  Megaphone,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { NAVIGATION_ITEMS } from "@/permissions/navigation";
import { hasRole } from "@/permissions/roleAccess";
import { UserDropdown } from "./UserDropdown";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const NAVIGATION_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/members": Users,
  "/attendance": CalendarCheck,
  "/zones": MapPinned,
  "/activities": CalendarCheck,
  "/announcements": Megaphone,
  "/reports": ChartNoAxesCombined,
  "/finance": Wallet,
  "/administration": Settings,
  "/settings": Settings,
};

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  const { translations: t } = useLanguage();

  const navigationLabels: Record<string, string> = {
    "/dashboard": t.common.dashboard,
    "/members": t.common.members,
    "/attendance": t.common.attendance,
    "/zones": t.common.zones,
    "/activities": t.common.activities,
    "/announcements": t.common.announcements,
    "/reports": t.common.reports,
    "/finance": t.common.finance,
    "/administration": t.common.administration,
    "/settings": t.common.settings,
  };

  const visibleItems = NAVIGATION_ITEMS.filter((item) =>
    hasRole(user, item.allowedRoles),
  );

  function renderItem(item: (typeof NAVIGATION_ITEMS)[number]) {
    const Icon = NAVIGATION_ICONS[item.path];
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === "/dashboard"}
        onClick={onClose}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
            isActive
              ? "bg-primary-light text-primary"
              : "text-text-secondary hover:bg-sage hover:text-primary"
          }`
        }
      >
        {Icon && <Icon size={19} className="shrink-0" aria-hidden="true" />}
        <span className="min-w-0 break-words leading-relaxed">
          {navigationLabels[item.path] ?? item.label}
        </span>
      </NavLink>
    );
  }

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-white transition-transform duration-300 lg:translate-x-0 ${
        isOpen
          ? "visible translate-x-0"
          : "invisible -translate-x-full lg:visible"
      }`}
    >
      <div className="flex min-h-20 shrink-0 items-center gap-3 border-b border-border px-6 py-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          <span className="text-lg font-bold">TCC</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-primary">{t.common.appName}</h1>
          <p className="text-xs leading-relaxed text-text-secondary">
            {t.common.communityManagement}
          </p>
        </div>
      </div>

      <nav
        aria-label={t.common.mainMenu}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-6">
          <p className="mb-4 px-3 text-xs font-semibold text-text-secondary">
            {t.common.mainMenu}
          </p>
          {visibleItems
            .filter(
              (item) =>
                item.path !== "/settings" && item.path !== "/administration",
            )
            .map(renderItem)}
        </div>
        <div
          data-sidebar-section="footer"
          className="shrink-0 border-t border-border px-4 py-2"
        >
          {visibleItems
            .filter(
              (item) =>
                item.path === "/settings" || item.path === "/administration",
            )
            .map(renderItem)}
        </div>
      </nav>

      <div className="shrink-0 border-t border-border px-4 py-3">
        <UserDropdown onNavigate={onClose} />
      </div>
    </aside>
  );
}
