import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type {
  Announcement,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../types/announcement.types";

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const announcementService = {
  async getPublicAnnouncements(
    page = 1,
  ): Promise<PaginatedResponse<Announcement>> {
    const response = await apiClient.get<PaginatedResponse<Announcement>>(
      API_ENDPOINTS.announcements.publicList,
      { params: { page } },
    );

    return response.data;
  },

  async getPublicAnnouncement(id: string): Promise<Announcement> {
    const response = await apiClient.get<Announcement>(
      API_ENDPOINTS.announcements.publicDetail(id),
    );

    return response.data;
  },

  async getManagementAnnouncements(
    page = 1,
  ): Promise<PaginatedResponse<Announcement>> {
    const response = await apiClient.get<PaginatedResponse<Announcement>>(
      API_ENDPOINTS.announcements.managementList,
      { params: { page } },
    );

    return response.data;
  },

  async getAnnouncement(id: string): Promise<Announcement> {
    const response = await apiClient.get<Announcement>(
      API_ENDPOINTS.announcements.detail(id),
    );

    return response.data;
  },

  async createAnnouncement(
    payload: CreateAnnouncementPayload,
  ): Promise<Announcement> {
    const response = await apiClient.post<Announcement>(
      API_ENDPOINTS.announcements.create,
      payload,
    );

    return response.data;
  },

  async updateAnnouncement(
    id: string,
    payload: UpdateAnnouncementPayload,
  ): Promise<Announcement> {
    const response = await apiClient.patch<Announcement>(
      API_ENDPOINTS.announcements.detail(id),
      payload,
    );

    return response.data;
  },

  async publishAnnouncement(id: string): Promise<Announcement> {
    const response = await apiClient.post<Announcement>(
      API_ENDPOINTS.announcements.publish(id),
    );

    return response.data;
  },

  async archiveAnnouncement(id: string): Promise<Announcement> {
    const response = await apiClient.post<Announcement>(
      API_ENDPOINTS.announcements.archive(id),
    );

    return response.data;
  },
};
