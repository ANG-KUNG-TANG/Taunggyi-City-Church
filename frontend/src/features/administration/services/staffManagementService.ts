import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type {
  CreateStaffPayload,
  StaffAccount,
  StaffListParams,
  StaffListResponse,
  StaffRole,
  UpdateStaffPayload,
} from "../types/staffManagement.types";

export const staffManagementService = {
  async listStaff(params: StaffListParams): Promise<StaffListResponse> {
    const response = await apiClient.get<StaffListResponse>(
      API_ENDPOINTS.administration.staff,
      { params },
    );

    return response.data;
  },

  async getStaff(id: string): Promise<StaffAccount> {
    const response = await apiClient.get<StaffAccount>(
      API_ENDPOINTS.administration.staffDetail(id),
    );

    return response.data;
  },

  async createStaff(payload: CreateStaffPayload): Promise<StaffAccount> {
    const response = await apiClient.post<StaffAccount>(
      API_ENDPOINTS.administration.staff,
      payload,
    );

    return response.data;
  },

  async updateStaff(
    id: string,
    payload: UpdateStaffPayload,
  ): Promise<StaffAccount> {
    const response = await apiClient.patch<StaffAccount>(
      API_ENDPOINTS.administration.staffDetail(id),
      payload,
    );

    return response.data;
  },

  async listRoles(): Promise<StaffRole[]> {
    const response = await apiClient.get<StaffRole[]>(
      API_ENDPOINTS.administration.roles,
    );

    return response.data;
  },
};
