import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";

export type ApplicationRole = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export function hasRole(
  user: AuthUser | null,
  allowedRoles: readonly ApplicationRole[],
): boolean {
  if (!user) {
    return false;
  }

  return allowedRoles.some((role) => user.roles.includes(role));
}

export const ROLE_ACCESS = {
  members: [ROLE_CODES.ZONE_LEADER, ROLE_CODES.PASTOR],
  attendance: [ROLE_CODES.ZONE_LEADER, ROLE_CODES.PASTOR],
  reports: [ROLE_CODES.ZONE_LEADER, ROLE_CODES.PASTOR],
  zones: [ROLE_CODES.PASTOR],
  activities: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR],
  announcements: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR],
  finance: [ROLE_CODES.PASTOR, ROLE_CODES.ADMINISTRATOR],
  administration: [ROLE_CODES.ADMINISTRATOR],
  dashboard: [
    ROLE_CODES.ZONE_LEADER,
    ROLE_CODES.PASTOR,
    ROLE_CODES.ADMINISTRATOR,
  ],
} as const;
