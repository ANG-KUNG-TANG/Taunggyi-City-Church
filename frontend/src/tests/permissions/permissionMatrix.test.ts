import { describe, expect, it } from "vitest";

import { ROLE_CODES } from "@/auth/auth.types";

import {
  MATRIX_ROLES,
  PERMISSION_GROUPS,
  PERMISSION_MATRIX,
} from "@/permissions/permissionMatrix";

import type {
  MatrixAccess,
  PermissionCapability,
} from "@/permissions/permissionMatrix";

import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

/**
 * Expected policy copied independently from
 * OOAD Section 5.
 *
 * These expectations protect the documented matrix
 * from accidental permission changes.
 */

const expectedPolicy = [
  ["view_published_information", "allowed", "allowed", "allowed", "allowed"],
  ["view_members", "denied", "assigned_zone", "all_zones", "not_implied"],
  [
    "create_edit_members",
    "denied",
    "assigned_zone",
    "all_zones",
    "not_implied",
  ],
  ["transfer_members", "denied", "denied", "allowed", "not_implied"],
  ["manage_zones_assignments", "denied", "denied", "allowed", "not_implied"],
  [
    "create_zone_attendance_session",
    "denied",
    "assigned_zone",
    "allowed",
    "not_implied",
  ],
  [
    "create_church_wide_attendance_session",
    "denied",
    "denied",
    "allowed",
    "not_implied",
  ],
  [
    "record_member_attendance",
    "denied",
    "assigned_zone",
    "all_zones",
    "not_implied",
  ],
  [
    "record_visitor_counts",
    "denied",
    "assigned_zone",
    "church_wide_or_zone",
    "not_implied",
  ],
  [
    "view_attendance_reports",
    "denied",
    "assigned_zone",
    "church_wide",
    "not_implied",
  ],
  [
    "publish_activities_announcements",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ],
  ["manage_staff", "denied", "denied", "not_specified", "allowed"],
  ["manage_roles_permissions", "denied", "denied", "not_specified", "allowed"],
  ["system_configuration", "denied", "denied", "not_specified", "allowed"],
  ["create_edit_donations", "denied", "denied", "allowed", "allowed"],
  ["create_edit_daily_fund_records", "denied", "denied", "allowed", "allowed"],
  [
    "authorize_reject_financial_records",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ],
  [
    "view_financial_dashboards_reports",
    "denied",
    "denied",
    "allowed",
    "allowed",
  ],
  ["review_financial_audit_history", "denied", "denied", "allowed", "allowed"],
  ["view_general_audit_logs", "denied", "denied", "scope_unchanged", "allowed"],
] as const satisfies readonly (readonly [
  PermissionCapability,
  MatrixAccess,
  MatrixAccess,
  MatrixAccess,
  MatrixAccess,
])[];

describe("Documented permission matrix", () => {
  it("contains all documented capabilities exactly once", () => {
    expect(MATRIX_ROLES).toEqual([
      "PUBLIC",
      "ZONE_LEADER",
      "PASTOR",
      "ADMINISTRATOR",
    ]);

    expect(PERMISSION_MATRIX).toHaveLength(20);

    const ids = PERMISSION_MATRIX.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(20);

    expect([...ids].sort()).toEqual(expectedPolicy.map(([id]) => id).sort());

    const groups = new Set(PERMISSION_MATRIX.map((entry) => entry.group));

    expect(groups).toEqual(new Set(PERMISSION_GROUPS));
  });

  it.each(expectedPolicy)(
    "preserves the documented policy for %s",
    (id, publicAccess, zoneLeaderAccess, pastorAccess, administratorAccess) => {
      const entry = PERMISSION_MATRIX.find((item) => item.id === id);

      expect(entry).toBeDefined();

      expect(entry?.access).toEqual({
        PUBLIC: publicAccess,
        ZONE_LEADER: zoneLeaderAccess,
        PASTOR: pastorAccess,
        ADMINISTRATOR: administratorAccess,
      });
    },
  );
});

/**
 * These checks compare coarse frontend module access
 * with representative documented capabilities.
 *
 * They do not verify backend authorization or
 * object-level permissions.
 */

const moduleCapabilities = [
  ["members", "view_members"],
  ["attendance", "create_zone_attendance_session"],
  ["reports", "view_attendance_reports"],
  ["zones", "manage_zones_assignments"],
  ["activities", "publish_activities_announcements"],
  ["announcements", "publish_activities_announcements"],
  ["finance", "view_financial_dashboards_reports"],
  ["administration", "manage_staff"],
] as const satisfies readonly (readonly [
  keyof typeof ROLE_ACCESS,
  PermissionCapability,
])[];

const staffRoles = [
  ROLE_CODES.ZONE_LEADER,
  ROLE_CODES.PASTOR,
  ROLE_CODES.ADMINISTRATOR,
] as const;

const explicitAccess = new Set<MatrixAccess>([
  "allowed",
  "assigned_zone",
  "all_zones",
  "church_wide",
  "church_wide_or_zone",
]);

describe("Permission matrix and frontend role access", () => {
  it.each(moduleCapabilities)(
    "keeps %s consistent with documented module access",
    (module, capability) => {
      const entry = PERMISSION_MATRIX.find((item) => item.id === capability);

      if (!entry) {
        throw new Error(`Missing documented capability: ${capability}`);
      }

      for (const role of staffRoles) {
        const user = {
          id: "permission-test-user",
          email: "permission-test@example.com",
          roles: [role],
        };

        const expected = explicitAccess.has(entry.access[role]);

        const actual = hasRole(user, ROLE_ACCESS[module]);

        expect(actual, `${module}: ${role}`).toBe(expected);
      }

      expect(hasRole(null, ROLE_ACCESS[module])).toBe(false);
    },
  );
});
