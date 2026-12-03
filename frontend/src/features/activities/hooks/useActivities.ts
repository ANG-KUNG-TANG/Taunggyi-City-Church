import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { activityService } from "../services/activityService";
import type {
  CreateContentPayload,
  UpdateContentPayload,
} from "../types/content.types";

export const activityKeys = {
  all: ["activities"] as const,
  public: () => [...activityKeys.all, "public"] as const,
  publicDetail: (id: string) => [...activityKeys.public(), id] as const,
  management: () => [...activityKeys.all, "management"] as const,
  detail: (id: string) => [...activityKeys.management(), id] as const,
};

export function usePublicActivities() {
  return useQuery({
    queryKey: activityKeys.public(),
    queryFn: activityService.getPublicActivities,
  });
}

export function usePublicActivity(id: string) {
  return useQuery({
    queryKey: activityKeys.publicDetail(id),
    queryFn: () => activityService.getPublicActivity(id),
    enabled: Boolean(id),
  });
}

export function useManagementActivities() {
  return useQuery({
    queryKey: activityKeys.management(),
    queryFn: activityService.getManagementActivities,
  });
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: activityKeys.detail(id),
    queryFn: () => activityService.getActivity(id),
    enabled: Boolean(id),
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateContentPayload) =>
      activityService.createActivity(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: activityKeys.management(),
      });
    },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateContentPayload;
    }) => activityService.updateActivity(id, payload),
    onSuccess: (activity) => {
      queryClient.invalidateQueries({ queryKey: activityKeys.all });
      queryClient.setQueryData(activityKeys.detail(activity.id), activity);
    },
  });
}

export function usePublishActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => activityService.publishActivity(id),
    onSuccess: (activity) => {
      queryClient.invalidateQueries({
        queryKey: activityKeys.all,
      });
      queryClient.setQueryData(activityKeys.detail(activity.id), activity);
    },
  });
}

export function useArchiveActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => activityService.archiveActivity(id),
    onSuccess: (activity) => {
      queryClient.invalidateQueries({
        queryKey: activityKeys.all,
      });
      queryClient.setQueryData(activityKeys.detail(activity.id), activity);
    },
  });
}
