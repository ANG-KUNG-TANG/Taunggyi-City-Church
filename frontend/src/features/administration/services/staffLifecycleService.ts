import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type { StaffAccount } from "../types/staffManagement.types";

import type {
  StaffRoleAction,
  StaffRoleHistoryResponse,
} from "../types/staffLifecycle.types";

export const staffLifecycleService = {
  async setStatus(id: string, isActive: boolean): Promise<StaffAccount> {
    const response = await apiClient.patch<StaffAccount>(
      API_ENDPOINTS.administration.staffStatus(id),
      {
        is_active: isActive,
      },
    );

    return response.data;
  },

  async changeRole(
    id: string,
    role: string,
    action: StaffRoleAction,
  ): Promise<StaffAccount> {
    const response = await apiClient.post<StaffAccount>(
      API_ENDPOINTS.administration.staffRoles(id),
      {
        role,
        action,
      },
    );

    return response.data;
  },

  async getRoleHistory(
    id: string,
    page = 1,
  ): Promise<StaffRoleHistoryResponse> {
    const response = await apiClient.get<StaffRoleHistoryResponse>(
      API_ENDPOINTS.administration.staffRoles(id),
      {
        params: { page },
      },
    );

    return response.data;
  },
};
