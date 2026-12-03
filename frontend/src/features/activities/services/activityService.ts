import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type {
  ContentItem,
  CreateContentPayload,
  UpdateContentPayload,
} from "../types/content.types";

export const activityService = {
  async getPublicActivities(): Promise<ContentItem[]> {
    const response = await apiClient.get<ContentItem[]>(
      API_ENDPOINTS.activities.publicList,
    );

    return response.data;
  },

  async getPublicActivity(id: string): Promise<ContentItem> {
    const response = await apiClient.get<ContentItem>(
      API_ENDPOINTS.activities.publicDetail(id),
    );

    return response.data;
  },

  async getManagementActivities(): Promise<ContentItem[]> {
    const response = await apiClient.get<ContentItem[]>(
      API_ENDPOINTS.activities.managementList,
    );

    return response.data;
  },

  async getActivity(id: string): Promise<ContentItem> {
    const response = await apiClient.get<ContentItem>(
      API_ENDPOINTS.activities.detail(id),
    );

    return response.data;
  },

  async createActivity(payload: CreateContentPayload): Promise<ContentItem> {
    const response = await apiClient.post<ContentItem>(
      API_ENDPOINTS.activities.create,
      payload,
    );

    return response.data;
  },

  async updateActivity(
    id: string,
    payload: UpdateContentPayload,
  ): Promise<ContentItem> {
    const response = await apiClient.patch<ContentItem>(
      API_ENDPOINTS.activities.detail(id),
      payload,
    );

    return response.data;
  },

  async publishActivity(id: string): Promise<ContentItem> {
    const response = await apiClient.post<ContentItem>(
      API_ENDPOINTS.activities.publish(id),
    );

    return response.data;
  },

  async archiveActivity(id: string): Promise<ContentItem> {
    const response = await apiClient.post<ContentItem>(
      API_ENDPOINTS.activities.archive(id),
    );

    return response.data;
  },
};
