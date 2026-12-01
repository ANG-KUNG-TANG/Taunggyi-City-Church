import { useQuery } from "@tanstack/react-query";

import { zoneService } from "@/features/members/services/zoneService";

export function useZones() {
  return useQuery({
    queryKey: ["zones"],
    queryFn: zoneService.getZones,
    staleTime: 60_000,
  });
}
