import { afterEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";

import { staffLifecycleService } from "@/features/administration/services/staffLifecycleService";

const account = {
  id: "staff-1",
  email: "leader@example.com",
  first_name: "Church",
  last_name: "Leader",
  is_active: true,
  preferred_language: "en",
  created_at: "2026-12-01T08:00:00Z",
  roles: ["ZONE_LEADER"],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Staff lifecycle API service", () => {
  it("sends account activation status to the protected endpoint", async () => {
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({
      data: {
        ...account,
        is_active: false,
      },
    });

    const result = await staffLifecycleService.setStatus("staff-1", false);

    expect(patch).toHaveBeenCalledWith(
      "/administration/staff/staff-1/status/",
      {
        is_active: false,
      },
    );

    expect(result.is_active).toBe(false);
  });

  it("sends role operations without unrelated account fields", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: {
        ...account,
        roles: ["ZONE_LEADER", "PASTOR"],
      },
    });

    const result = await staffLifecycleService.changeRole(
      "staff-1",
      "PASTOR",
      "assign",
    );

    expect(post).toHaveBeenCalledWith("/administration/staff/staff-1/roles/", {
      role: "PASTOR",
      action: "assign",
    });

    expect(result.roles).toContain("PASTOR");
  });

  it("requests the selected assignment history page", async () => {
    const payload = {
      count: 0,
      next: null,
      previous: null,
      results: [],
    };

    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: payload,
    });

    const result = await staffLifecycleService.getRoleHistory("staff-1", 2);

    expect(get).toHaveBeenCalledWith("/administration/staff/staff-1/roles/", {
      params: { page: 2 },
    });

    expect(result).toEqual(payload);
  });
});
