import { ROLE_ACCESS } from "@/permissions/roleAccess";
import type { ApplicationRole } from "@/permissions/roleAccess";

export interface NavigationItem {
  label: string;
  path: string;
  allowedRoles: readonly ApplicationRole[];
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    label: "Dashboard",
    path: "/dashboard",
    allowedRoles: ROLE_ACCESS.dashboard,
  },
  {
    label: "Members",
    path: "/members",
    allowedRoles: ROLE_ACCESS.members,
  },
  {
    label: "Attendance",
    path: "/attendance",
    allowedRoles: ROLE_ACCESS.attendance,
  },
  {
    label: "Zones",
    path: "/zones",
    allowedRoles: ROLE_ACCESS.zones,
  },
  {
    label: "Activities",
    path: "/activities",
    allowedRoles: ROLE_ACCESS.activities,
  },
  {
    label: "Announcements",
    path: "/announcements",
    allowedRoles: ROLE_ACCESS.announcements,
  },
  {
    label: "Reports",
    path: "/reports",
    allowedRoles: ROLE_ACCESS.reports,
  },
  {
    label: "Finance",
    path: "/finance",
    allowedRoles: ROLE_ACCESS.finance,
  },
  {
    label: "Administration",
    path: "/administration",
    allowedRoles: ROLE_ACCESS.administration,
  },
  {
    label: "Settings",
    path: "/settings",
    allowedRoles: ROLE_ACCESS.dashboard,
  },
];
