import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { announcementService } from "../services/announcementService";
import type {
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from "../types/announcement.types";

export const announcementKeys = {
  all: ["announcements"] as const,
  public: () => [...announcementKeys.all, "public"] as const,
  publicPage: (page: number) => [...announcementKeys.public(), page] as const,
  publicDetail: (id: string) => [...announcementKeys.public(), id] as const,
  management: () => [...announcementKeys.all, "management"] as const,
  managementPage: (page: number) =>
    [...announcementKeys.management(), page] as const,
  detail: (id: string) =>
    [...announcementKeys.management(), "detail", id] as const,
};

export function usePublicAnnouncements(page = 1) {
  return useQuery({
    queryKey: announcementKeys.publicPage(page),
    queryFn: () => announcementService.getPublicAnnouncements(page),
  });
}

export function usePublicAnnouncement(id: string) {
  return useQuery({
    queryKey: announcementKeys.publicDetail(id),
    queryFn: () => announcementService.getPublicAnnouncement(id),
    enabled: Boolean(id),
  });
}

export function useManagementAnnouncements(page = 1) {
  return useQuery({
    queryKey: announcementKeys.managementPage(page),
    queryFn: () => announcementService.getManagementAnnouncements(page),
  });
}

export function useAnnouncement(id: string) {
  return useQuery({
    queryKey: announcementKeys.detail(id),
    queryFn: () => announcementService.getAnnouncement(id),
    enabled: Boolean(id),
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAnnouncementPayload) =>
      announcementService.createAnnouncement(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: announcementKeys.management(),
      });
    },
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateAnnouncementPayload;
    }) => announcementService.updateAnnouncement(id, payload),
    onSuccess: (announcement) => {
      queryClient.invalidateQueries({ queryKey: announcementKeys.all });
      queryClient.setQueryData(
        announcementKeys.detail(announcement.id),
        announcement,
      );
    },
  });
}

export function usePublishAnnouncement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => announcementService.publishAnnouncement(id),
    onSuccess: (announcement) => {
      queryClient.invalidateQueries({
        queryKey: announcementKeys.all,
      });
      queryClient.setQueryData(
        announcementKeys.detail(announcement.id),
        announcement,
      );
    },
  });
}

export function useArchiveAnnouncement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => announcementService.archiveAnnouncement(id),
    onSuccess: (announcement) => {
      queryClient.invalidateQueries({
        queryKey: announcementKeys.all,
      });
      queryClient.setQueryData(
        announcementKeys.detail(announcement.id),
        announcement,
      );
    },
  });
}
