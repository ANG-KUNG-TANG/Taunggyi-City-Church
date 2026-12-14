import {
  CalendarCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Activity,
  MapPinned,
  PanelLeftClose,
  PanelLeftOpen,
  Megaphone,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { useSharedLabels } from "@/i18n/sharedLabels";
import { workspaceLabels } from "@/i18n/workspaceLabels";
import { NAVIGATION_ITEMS } from "@/permissions/navigation";
import { hasRole } from "@/permissions/roleAccess";
import { UserDropdown } from "./UserDropdown";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const NAVIGATION_ICONS: Record<string, LucideIcon> = {
  "/dashboard": Activity,
  "/members": Users,
  "/attendance": CalendarCheck,
  "/zones": MapPinned,
  "/activities": CalendarDays,
  "/announcements": Megaphone,
  "/reports": ChartNoAxesCombined,
  "/finance": Wallet,
  "/administration": ShieldCheck,
};

export function Sidebar({
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const { user } = useAuth();
  const { language, translations: t } = useLanguage();
  const { labels: l } = useSharedLabels();
  const labels = workspaceLabels[language];
  const toggleLabel = isCollapsed ? labels.expand : labels.collapse;
  const navigationLabels: Record<string, string> = {
    "/dashboard": labels.pulse,
    "/members": t.common.members,
    "/attendance": t.common.attendance,
    "/zones": t.common.zones,
    "/activities": t.common.activities,
    "/announcements": t.common.announcements,
    "/reports": t.common.reports,
    "/finance": t.common.finance,
    "/administration": t.common.administration,
  };
  const visibleItems = NAVIGATION_ITEMS.filter(
    (item) => item.path !== "/settings" && hasRole(user, item.allowedRoles),
  );
  const groups = [
    { label: labels.workspace, paths: ["/dashboard"] },
    { label: labels.community, paths: ["/members", "/attendance", "/zones"] },
    { label: labels.ministry, paths: ["/activities", "/announcements"] },
    { label: labels.operations, paths: ["/reports", "/finance"] },
  ];
  const footerItems = visibleItems.filter(
    (item) => item.path === "/administration",
  );

  function renderItem(item: (typeof NAVIGATION_ITEMS)[number]) {
    const Icon = NAVIGATION_ICONS[item.path];
    const label = navigationLabels[item.path] ?? item.label;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === "/dashboard"}
        onClick={onClose}
        title={label}
        className={({ isActive }) =>
          `tcc-workspace-link${isActive ? " is-active" : ""}`
        }
      >
        {Icon && <Icon size={20} className="shrink-0" aria-hidden="true" />}
        <span className="tcc-workspace-link-label">{label}</span>
      </NavLink>
    );
  }

  return (
    <aside
      id="tcc-workspace-sidebar"
      className="tcc-workspace-sidebar"
      data-open={isOpen}
    >
      <div className="tcc-workspace-brand">
        <img src={`${import.meta.env.BASE_URL}tcc/logo.jpg`} alt="" />
        <div className="tcc-workspace-brand-text">
          <p className="tcc-workspace-name">{t.common.appName}</p>
          <p className="tcc-workspace-subtitle">
            {t.common.communityManagement}
          </p>
        </div>
        <button
          id="tcc-mobile-close"
          type="button"
          aria-label={l.closeNavigation}
          onClick={onClose}
          className="tcc-workspace-mobile-close"
        >
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-controls="tcc-workspace-sidebar"
        aria-expanded={!isCollapsed}
        className="tcc-workspace-desktop-toggle"
      >
        {isCollapsed ? (
          <PanelLeftOpen size={21} aria-hidden="true" />
        ) : (
          <PanelLeftClose size={21} aria-hidden="true" />
        )}
      </button>
      <nav aria-label={t.common.mainMenu} className="tcc-workspace-nav">
        <div data-sidebar-section="main" className="tcc-workspace-scroll">
          {groups.map((group) => {
            const items = visibleItems.filter((item) =>
              group.paths.includes(item.path),
            );
            if (!items.length) return null;
            return (
              <div key={group.paths[0]} className="tcc-workspace-group">
                <p className="tcc-workspace-group-label">{group.label}</p>
                {items.map(renderItem)}
              </div>
            );
          })}
        </div>
        {footerItems.length > 0 && (
          <div data-sidebar-section="footer" className="tcc-workspace-admin">
            {footerItems.map(renderItem)}
          </div>
        )}
      </nav>
      <div className="tcc-workspace-account">
        <UserDropdown onNavigate={onClose} />
      </div>
    </aside>
  );
}
