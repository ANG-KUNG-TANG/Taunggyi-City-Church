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
import { NAVIGATION_ITEMS } from "@/permissions/navigation";
import { hasRole } from "@/permissions/roleAccess";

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
};

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();

  const visibleItems = NAVIGATION_ITEMS.filter((item) =>
    hasRole(user, item.allowedRoles),
  );

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-white transition-transform duration-300 lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-20 items-center gap-3 border-b border-border px-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
          <span className="text-lg font-bold">TCC</span>
        </div>

        <div>
          <h1 className="text-sm font-bold text-primary">
            Taunggyi City Church
          </h1>
          <p className="text-xs text-text-secondary">Community Management</p>
        </div>
      </div>

      <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">
        <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Main Menu
        </p>

        {visibleItems.map((item) => {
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
              {Icon && <Icon size={19} />}
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border px-6 py-4">
        <p className="text-xs text-text-secondary">Taunggyi City Church</p>
        <p className="mt-1 text-xs text-text-secondary">
          Community Management System
        </p>
      </div>
    </aside>
  );
}
