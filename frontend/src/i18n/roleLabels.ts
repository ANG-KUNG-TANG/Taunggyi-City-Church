import { ROLE_CODES } from "@/auth/auth.types";
import type { Translations } from "@/i18n/config";

export function getRoleLabel(role: string, t: Translations): string {
  switch (role) {
    case ROLE_CODES.ZONE_LEADER:
      return t.roles.zoneLeader;

    case ROLE_CODES.PASTOR:
      return t.roles.pastor;

    case ROLE_CODES.ADMINISTRATOR:
      return t.roles.administrator;

    default:
      return role;
  }
}
