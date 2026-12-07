import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { clearAuthTokens, getAuthSessionVersion } from "@/auth/tokenStore";
import { auditService } from "@/features/audit/services/auditService";

const data = { count: 0, next: null, previous: null, results: [] };
const target = {
  entity_type: "Donation" as const,
  entity_id: "11111111-1111-4111-8111-111111111111",
};
afterEach(() => {
  vi.restoreAllMocks();
});

describe("Session-bound audit service", () => {
  it("sends general audit filters and session binding", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const session = getAuthSessionVersion();
    const signal = new AbortController().signal;
    const params = { action: "UPDATE", page: 2, page_size: 20 };
    expect(
      await auditService.getGeneralHistory(params, session, signal),
    ).toEqual(data);
    expect(get).toHaveBeenCalledWith(API_ENDPOINTS.administration.auditLogs, {
      params,
      expectedAuthSessionVersion: session,
      signal,
    });
  });
  it("uses the existing finance endpoint and pagination", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const session = getAuthSessionVersion();
    await auditService.getFinancialHistory({ page: 1, page_size: 50 }, session);
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.finance.auditHistory,
      expect.objectContaining({
        params: { page: 1, page_size: 50 },
        expectedAuthSessionVersion: session,
      }),
    );
  });
  it("uses the exact target and decision page", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const session = getAuthSessionVersion();
    await auditService.getAuthorizationHistory(target, 2, session);
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.finance.authorizationHistory,
      expect.objectContaining({
        params: { ...target, page: 2, page_size: 20 },
      }),
    );
  });
  it("rejects old sessions and aborted requests before sending", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const controller = new AbortController();
    controller.abort();
    await expect(
      auditService.getGeneralHistory({}, getAuthSessionVersion() - 1),
    ).rejects.toThrow();
    await expect(
      auditService.getFinancialHistory(
        {},
        getAuthSessionVersion(),
        controller.signal,
      ),
    ).rejects.toThrow();
    expect(get).not.toHaveBeenCalled();
  });
  it("discards a response if authentication changes in flight", async () => {
    vi.spyOn(apiClient, "get").mockImplementationOnce(async () => {
      clearAuthTokens();
      return { data };
    });
    await expect(
      auditService.getFinancialHistory({}, getAuthSessionVersion()),
    ).rejects.toThrow("no longer current");
  });
  it("does not swallow permission errors", async () => {
    const error = { isAxiosError: true, response: { status: 403 } };
    vi.spyOn(apiClient, "get").mockRejectedValue(error);
    await expect(
      auditService.getAuthorizationHistory(target, 1, getAuthSessionVersion()),
    ).rejects.toEqual(error);
  });
});
