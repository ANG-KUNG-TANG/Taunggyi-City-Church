import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type { ContentMedia } from "@/features/activities/types/content.types";

export type ContentParentType = "activity" | "announcement";

const parentEndpoints = {
  activity: API_ENDPOINTS.activities.media,
  announcement: API_ENDPOINTS.announcements.media,
};

export const contentMediaService = {
  async getMedia(
    parentType: ContentParentType,
    parentId: string,
  ): Promise<ContentMedia[]> {
    const response = await apiClient.get<ContentMedia[]>(
      parentEndpoints[parentType](parentId),
    );

    return response.data;
  },

  async uploadMedia(
    parentType: ContentParentType,
    parentId: string,
    file: File,
  ): Promise<ContentMedia> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post<ContentMedia>(
      parentEndpoints[parentType](parentId),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    return response.data;
  },

  async deleteMedia(id: string): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.media.delete(id));
  },

  getFileUrl(id: string): string {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

    return `${baseUrl.replace(/\/$/, "")}${API_ENDPOINTS.media.file(id)}`;
  },

  async downloadMedia(id: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(API_ENDPOINTS.media.file(id), {
      responseType: "blob",
    });

    return response.data;
  },
};
