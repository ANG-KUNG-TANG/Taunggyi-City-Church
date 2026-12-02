import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type { Zone } from "@/features/members/services/zoneService";

export interface CreateZonePayload {
  name: string;
  description?: string;
}

export interface UpdateZonePayload {
  name?: string;
  description?: string;
}

export const zoneManagementService = {
  async createZone(payload: CreateZonePayload): Promise<Zone> {
    const response = await apiClient.post<Zone>(
      API_ENDPOINTS.zones.list,
      payload,
    );

    return response.data;
  },

  async updateZone(id: string, payload: UpdateZonePayload): Promise<Zone> {
    const response = await apiClient.patch<Zone>(
      API_ENDPOINTS.zones.detail(id),
      payload,
    );

    return response.data;
  },

  async deactivateZone(id: string): Promise<Zone> {
    const response = await apiClient.post<Zone>(
      API_ENDPOINTS.zones.deactivate(id),
    );

    return response.data;
  },
};
