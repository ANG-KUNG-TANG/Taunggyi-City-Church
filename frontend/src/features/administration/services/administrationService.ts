import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { auditService } from "@/features/audit/services/auditService";

import type {
  AdministrationSummary,
  GeneralAuditResponse,
} from "../types/administration.types";

export const administrationService = {
  async getSummary(): Promise<AdministrationSummary> {
    const response = await apiClient.get<AdministrationSummary>(
      API_ENDPOINTS.administration.summary,
    );

    return response.data;
  },

  async getAuditLogs(
    page = 1,
    pageSize = 20,
    session = getAuthSessionVersion(),
    signal?: AbortSignal,
  ): Promise<GeneralAuditResponse> {
    return auditService.getGeneralHistory(
      { page, page_size: pageSize },
      session,
      signal,
    );
  },
};
