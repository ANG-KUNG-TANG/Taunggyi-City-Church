/**
 * Documented permission policy reference.
 *
 * Source:
 * Taunggyi City Church OOAD System Design (Updated),
 * Section 5 — Roles and Permission Model.
 *
 * This matrix is for documentation and presentation.
 * It MUST NOT replace backend authorization, role guards,
 * zone-scoped querysets or object-level permission checks.
 */

export const MATRIX_ROLES = [
  "PUBLIC",
  "ZONE_LEADER",
  "PASTOR",
  "ADMINISTRATOR",
] as const;

export type MatrixRole = (typeof MATRIX_ROLES)[number];

export type MatrixAccess =
  | "allowed"
  | "denied"
  | "assigned_zone"
  | "all_zones"
  | "church_wide"
  | "church_wide_or_zone"
  | "not_implied"
  | "not_specified"
  | "scope_unchanged";

export type PermissionGroup =
  | "public_information"
  | "members_and_zones"
  | "attendance"
  | "content"
  | "administration"
  | "finance"
  | "audit";

export interface PermissionMatrixEntry {
  readonly id: string;
  readonly group: PermissionGroup;
  readonly access: Readonly<Record<MatrixRole, MatrixAccess>>;
}

function definePermission<T extends string>(
  id: T,
  group: PermissionGroup,
  publicAccess: MatrixAccess,
  zoneLeaderAccess: MatrixAccess,
  pastorAccess: MatrixAccess,
  administratorAccess: MatrixAccess,
) {
  return {
    id,
    group,
    access: {
      PUBLIC: publicAccess,
      ZONE_LEADER: zoneLeaderAccess,
      PASTOR: pastorAccess,
      ADMINISTRATOR: administratorAccess,
    },
  } as const;
}

/**
 * The 20 capabilities defined in Section 5.
 *
 * "not_implied", "not_specified", and "scope_unchanged"
 * do not grant additional permissions.
 *
 * A documented capability does not necessarily indicate
 * that its complete implementation is available.
 */
export const PERMISSION_MATRIX = [
  definePermission(
    "view_published_information",
    "public_information",
    "allowed",
    "allowed",
    "allowed",
    "allowed",
  ),

  definePermission(
    "view_members",
    "members_and_zones",
    "denied",
    "assigned_zone",
    "all_zones",
    "not_implied",
  ),

  definePermission(
    "create_edit_members",
    "members_and_zones",
    "denied",
    "assigned_zone",
    "all_zones",
    "not_implied",
  ),

  definePermission(
    "transfer_members",
    "members_and_zones",
    "denied",
    "denied",
    "allowed",
    "not_implied",
  ),

  definePermission(
    "manage_zones_assignments",
    "members_and_zones",
    "denied",
    "denied",
    "allowed",
    "not_implied",
  ),

  definePermission(
    "create_zone_attendance_session",
    "attendance",
    "denied",
    "assigned_zone",
    "allowed",
    "not_implied",
  ),

  definePermission(
    "create_church_wide_attendance_session",
    "attendance",
    "denied",
    "denied",
    "allowed",
    "not_implied",
  ),

  definePermission(
    "record_member_attendance",
    "attendance",
    "denied",
    "assigned_zone",
    "all_zones",
    "not_implied",
  ),

  definePermission(
    "record_visitor_counts",
    "attendance",
    "denied",
    "assigned_zone",
    "church_wide_or_zone",
    "not_implied",
  ),

  definePermission(
    "view_attendance_reports",
    "attendance",
    "denied",
    "assigned_zone",
    "church_wide",
    "not_implied",
  ),

  definePermission(
    "publish_activities_announcements",
    "content",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "manage_staff",
    "administration",
    "denied",
    "denied",
    "not_specified",
    "allowed",
  ),

  definePermission(
    "manage_roles_permissions",
    "administration",
    "denied",
    "denied",
    "not_specified",
    "allowed",
  ),

  definePermission(
    "system_configuration",
    "administration",
    "denied",
    "denied",
    "not_specified",
    "allowed",
  ),

  definePermission(
    "create_edit_donations",
    "finance",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "create_edit_daily_fund_records",
    "finance",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "authorize_reject_financial_records",
    "finance",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "view_financial_dashboards_reports",
    "finance",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "review_financial_audit_history",
    "finance",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ),

  definePermission(
    "view_general_audit_logs",
    "audit",
    "denied",
    "denied",
    "scope_unchanged",
    "allowed",
  ),
] as const satisfies readonly PermissionMatrixEntry[];

export type PermissionCapability = (typeof PERMISSION_MATRIX)[number]["id"];

export const PERMISSION_GROUPS = [
  "public_information",
  "members_and_zones",
  "attendance",
  "content",
  "administration",
  "finance",
  "audit",
] as const satisfies readonly PermissionGroup[];
