import { describe, expect, it } from "vitest";

import { ROLE_CODES } from "@/auth/auth.types";
import type { AuthUser } from "@/auth/auth.types";
import { NAVIGATION_ITEMS } from "@/permissions/navigation";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";

const zoneLeader: AuthUser = {
  id: "1",
  email: "zone@example.com",
  roles: [ROLE_CODES.ZONE_LEADER],
};

const pastor: AuthUser = {
  id: "2",
  email: "pastor@example.com",
  roles: [ROLE_CODES.PASTOR],
};

const administrator: AuthUser = {
  id: "3",
  email: "admin@example.com",
  roles: [ROLE_CODES.ADMINISTRATOR],
};

describe("hasRole", () => {
  it("allows a user with an authorised role", () => {
    expect(hasRole(zoneLeader, ROLE_ACCESS.members)).toBe(true);
    expect(hasRole(pastor, ROLE_ACCESS.members)).toBe(true);
  });

  it("denies users without an authorised role", () => {
    expect(hasRole(administrator, ROLE_ACCESS.members)).toBe(false);
  });

  it("denies unauthenticated users", () => {
    expect(hasRole(null, ROLE_ACCESS.members)).toBe(false);
  });

  it("supports users with multiple roles", () => {
    const user: AuthUser = {
      id: "4",
      email: "multi@example.com",
      roles: [ROLE_CODES.ZONE_LEADER, ROLE_CODES.PASTOR],
    };

    expect(hasRole(user, ROLE_ACCESS.zones)).toBe(true);
  });
});

describe("Role access matrix", () => {
  it("restricts member and attendance access to Zone Leaders and Pastors", () => {
    expect(ROLE_ACCESS.members).toEqual([
      ROLE_CODES.ZONE_LEADER,
      ROLE_CODES.PASTOR,
    ]);

    expect(ROLE_ACCESS.attendance).toEqual([
      ROLE_CODES.ZONE_LEADER,
      ROLE_CODES.PASTOR,
    ]);
  });

  it("restricts zones to Pastors", () => {
    expect(ROLE_ACCESS.zones).toEqual([ROLE_CODES.PASTOR]);
  });

  it("allows Pastors and Administrators to access finance", () => {
    expect(ROLE_ACCESS.finance).toEqual([
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ]);
  });

  it("restricts administration to Administrators", () => {
    expect(ROLE_ACCESS.administration).toEqual([ROLE_CODES.ADMINISTRATOR]);
  });

  it("does not grant Administrators member access by default", () => {
    expect(hasRole(administrator, ROLE_ACCESS.members)).toBe(false);
  });
});

describe("Navigation permissions", () => {
  it("defines navigation for all management areas and personal settings", () => {
    expect(NAVIGATION_ITEMS.map((item) => item.path)).toEqual([
      "/dashboard",
      "/members",
      "/attendance",
      "/zones",
      "/activities",
      "/announcements",
      "/reports",
      "/finance",
      "/administration",
      "/settings",
    ]);
  });

  it("restricts reports navigation to Pastors and Zone Leaders", () => {
    const reportsItem = NAVIGATION_ITEMS.find(
      (item) => item.path === "/reports",
    );

    expect(reportsItem).toBeDefined();
    expect(hasRole(pastor, reportsItem!.allowedRoles)).toBe(true);
    expect(hasRole(zoneLeader, reportsItem!.allowedRoles)).toBe(true);
    expect(hasRole(administrator, reportsItem!.allowedRoles)).toBe(false);
  });

  it("does not expose member navigation to Administrators", () => {
    const membersItem = NAVIGATION_ITEMS.find(
      (item) => item.path === "/members",
    );

    expect(membersItem).toBeDefined();
    expect(hasRole(administrator, membersItem!.allowedRoles)).toBe(false);
  });

  it("restricts activities and announcements to Pastors and Administrators", () => {
    expect(ROLE_ACCESS.activities).toEqual([
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ]);

    expect(ROLE_ACCESS.announcements).toEqual([
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ]);

    expect(hasRole(zoneLeader, ROLE_ACCESS.activities)).toBe(false);
    expect(hasRole(zoneLeader, ROLE_ACCESS.announcements)).toBe(false);
    expect(hasRole(pastor, ROLE_ACCESS.activities)).toBe(true);
    expect(hasRole(administrator, ROLE_ACCESS.announcements)).toBe(true);
  });

  it("allows all staff roles to access personal settings", () => {
    const settingsItem = NAVIGATION_ITEMS.find(
      (item) => item.path === "/settings",
    );

    expect(settingsItem).toBeDefined();

    expect(settingsItem!.allowedRoles).toEqual([
      ROLE_CODES.ZONE_LEADER,
      ROLE_CODES.PASTOR,
      ROLE_CODES.ADMINISTRATOR,
    ]);

    expect(hasRole(zoneLeader, settingsItem!.allowedRoles)).toBe(true);
    expect(hasRole(pastor, settingsItem!.allowedRoles)).toBe(true);
    expect(hasRole(administrator, settingsItem!.allowedRoles)).toBe(true);
    expect(hasRole(null, settingsItem!.allowedRoles)).toBe(false);
  });
});
