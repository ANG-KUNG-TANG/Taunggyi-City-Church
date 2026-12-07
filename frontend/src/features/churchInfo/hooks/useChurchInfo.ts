import { useQuery } from "@tanstack/react-query";

import { churchInfoService } from "../services/churchInfoService";

export const churchInfoKeys = {
  all: ["church-information"] as const,
  public: () => [...churchInfoKeys.all, "public"] as const,
};

export function usePublicChurchInformation() {
  return useQuery({
    queryKey: churchInfoKeys.public(),
    queryFn: churchInfoService.getPublicChurchInformation,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}
