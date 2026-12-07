import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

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

  async getAuditLogs(page = 1, pageSize = 20): Promise<GeneralAuditResponse> {
    const response = await apiClient.get<GeneralAuditResponse>(
      API_ENDPOINTS.administration.auditLogs,
      {
        params: {
          page,
          page_size: pageSize,
        },
      },
    );

    return response.data;
  },
};
