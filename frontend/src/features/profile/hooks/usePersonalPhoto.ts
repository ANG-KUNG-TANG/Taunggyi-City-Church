import { useQuery } from "@tanstack/react-query";
import { getAccessToken } from "@/auth/tokenStore";
import { photoService } from "../services/photoService";
import { profileService } from "../services/profileService";

export function photoKey(accountId: string, session: number) {
  return ["personal-photo", accountId, session] as const;
}

export function usePersonalPhoto(accountId: string, session: number) {
  return useQuery({
    queryKey: photoKey(accountId, session),
    queryFn: ({ signal }) => photoService.get(accountId, session, signal),
    enabled: Boolean(getAccessToken()),
    retry: false,
    staleTime: 30_000,
  });
}

export function useDisplayName(
  accountId: string,
  session: number,
  email: string,
) {
  const query = useQuery({
    queryKey: ["personal-profile", accountId, session],
    queryFn: ({ signal }) => profileService.get(accountId, session, signal),
    enabled: Boolean(getAccessToken()),
    retry: false,
  });
  return (
    query.data?.display_name?.trim() ||
    [query.data?.first_name, query.data?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    email
  );
}
