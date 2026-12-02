import { useMutation, useQueryClient } from "@tanstack/react-query";

import { zoneManagementService } from "@/features/zones/services/zoneManagementService";

import type {
  CreateZonePayload,
  UpdateZonePayload,
} from "@/features/zones/services/zoneManagementService";

export function useCreateZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateZonePayload) =>
      zoneManagementService.createZone(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["zones"],
      });
    },
  });
}

export function useUpdateZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateZonePayload }) =>
      zoneManagementService.updateZone(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["zones"],
      });
    },
  });
}

export function useDeactivateZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => zoneManagementService.deactivateZone(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["zones"],
      });
    },
  });
}
