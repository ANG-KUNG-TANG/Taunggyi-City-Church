import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  CreateZoneLeaderAssignmentPayload,
  EndZoneLeaderAssignmentPayload,
} from "@/features/zones/services/zoneAssignmentService";
import type { EligibleZoneLeader } from "@/features/zones/services/zoneAssignmentService";
import { zoneAssignmentService } from "@/features/zones/services/zoneAssignmentService";

export function useZoneAssignments(zoneId: string) {
  return useQuery({
    queryKey: ["zone-leader-assignments", zoneId],
    queryFn: () => zoneAssignmentService.getAssignments(zoneId),
    enabled: Boolean(zoneId),
    staleTime: 60_000,
  });
}

export function useCreateZoneLeaderAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      zoneId,
      payload,
    }: {
      zoneId: string;
      payload: CreateZoneLeaderAssignmentPayload;
    }) => zoneAssignmentService.createAssignment(zoneId, payload),

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["zone-leader-assignments", variables.zoneId],
      });

      queryClient.invalidateQueries({
        queryKey: ["zones"],
      });
    },
  });
}

export function useEndZoneLeaderAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      zoneId,
      assignmentId,
      payload,
    }: {
      zoneId: string;
      assignmentId: string;
      payload?: EndZoneLeaderAssignmentPayload;
    }) => zoneAssignmentService.endAssignment(zoneId, assignmentId, payload),

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["zone-leader-assignments", variables.zoneId],
      });

      queryClient.invalidateQueries({
        queryKey: ["zones"],
      });
    },
  });
}

export function useEligibleZoneLeaders() {
  return useQuery<EligibleZoneLeader[]>({
    queryKey: ["eligible-zone-leaders"],
    queryFn: () => zoneAssignmentService.getEligibleLeaders(),
    staleTime: 60_000,
  });
}
