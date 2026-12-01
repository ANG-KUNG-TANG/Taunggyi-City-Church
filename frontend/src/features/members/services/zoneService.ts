import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

export interface Zone {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const zoneService = {
  async getZones(): Promise<Zone[]> {
    const response = await apiClient.get<Zone[]>(API_ENDPOINTS.zones.list);

    return response.data;
  },
};
