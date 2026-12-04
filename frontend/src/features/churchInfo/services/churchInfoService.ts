import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type { ChurchInformation } from "../types/churchInfo.types";

export const churchInfoService = {
  async getPublicChurchInformation(): Promise<ChurchInformation> {
    const response = await apiClient.get<ChurchInformation>(
      API_ENDPOINTS.churchInfo.public,
    );

    return response.data;
  },
};
