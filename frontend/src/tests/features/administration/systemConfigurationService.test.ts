import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { systemConfigurationService } from "@/features/administration/services/systemConfigurationService";
import type {
  ChurchInformationConfiguration,
  ChurchInformationWritePayload,
} from "@/features/administration/types/systemConfiguration.types";

const payload: ChurchInformationWritePayload = {
  church_name: "Taunggyi City Church",
  description: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  service_times: [],
  social_links: [],
  is_published: false,
  expected_updated_at: "2026-12-07T09:00:00.123456Z",
};
const { expected_updated_at: _version, ...fields } = payload;
const record: ChurchInformationConfiguration = {
  ...fields,
  updated_at: "2026-12-07T09:01:00.654321Z",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("System configuration service", () => {
  it("loads the overview through the protected endpoint", async () => {
    const data = { system: { application: "Taunggyi City Church" } };
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data });
    const session = getAuthSessionVersion();
    const signal = new AbortController().signal;
    expect(
      await systemConfigurationService.getOverview(session, signal),
    ).toEqual(data);
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.administration.configuration,
      expect.objectContaining({ expectedAuthSessionVersion: session, signal }),
    );
  });

  it("passes the original version and session binding on PUT", async () => {
    const put = vi.spyOn(apiClient, "put").mockResolvedValue({ data: record });
    const session = getAuthSessionVersion();
    expect(
      await systemConfigurationService.saveInformation(payload, session),
    ).toEqual(record);
    expect(put).toHaveBeenCalledWith(
      API_ENDPOINTS.administration.churchInformation,
      payload,
      expect.objectContaining({ expectedAuthSessionVersion: session }),
    );
  });

  it("returns null only for missing singleton and preserves other errors", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    const session = getAuthSessionVersion();
    const signal = new AbortController().signal;
    expect(
      await systemConfigurationService.getInformation(session, signal),
    ).toBeNull();
    expect(get).toHaveBeenCalledWith(
      API_ENDPOINTS.administration.churchInformation,
      expect.objectContaining({ expectedAuthSessionVersion: session, signal }),
    );
    const forbidden = { isAxiosError: true, response: { status: 403 } };
    get.mockRejectedValueOnce(forbidden);
    await expect(
      systemConfigurationService.getInformation(session),
    ).rejects.toEqual(forbidden);
  });

  it("refuses a request from an obsolete authentication session", async () => {
    const get = vi.spyOn(apiClient, "get");
    const put = vi.spyOn(apiClient, "put");
    const oldSession = getAuthSessionVersion() - 1;
    await expect(
      systemConfigurationService.getOverview(oldSession),
    ).rejects.toThrow("authentication session");
    await expect(
      systemConfigurationService.saveInformation(payload, oldSession),
    ).rejects.toThrow("authentication session");
    expect(get).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
});
