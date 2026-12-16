import type { ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { WorkspacePreferenceContext } from "../hooks/WorkspacePreferenceContext";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  workspacePreferenceService,
  type WorkspacePreferences,
} from "../services/workspacePreferenceService";

export function WorkspacePreferenceProvider({
  accountId,
  version,
  children,
}: {
  accountId: string;
  version: number;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const queryKey = ["workspace-preferences", accountId, version];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      workspacePreferenceService.get(accountId, version, signal),
    retry: false,
    staleTime: Infinity,
  });
  const mutation = useMutation({
    mutationFn: (values: Partial<WorkspacePreferences>) =>
      workspacePreferenceService.save(accountId, version, values),
    onSuccess: (values) => {
      if (getAuthSessionVersion() === version)
        client.setQueryData(queryKey, values);
    },
  });
  return (
    <WorkspacePreferenceContext.Provider
      value={{
        values: query.data ?? DEFAULT_WORKSPACE_PREFERENCES,
        ready: query.isSuccess,
        failed: query.isError,
        pending: mutation.isPending,
        saved: mutation.isSuccess,
        saveFailed: mutation.isError,
        reload: () => {
          void query.refetch();
        },
        save: (values) => {
          if (
            query.isSuccess &&
            !mutation.isPending &&
            getAuthSessionVersion() === version
          )
            mutation.mutate(values);
        },
      }}
    >
      {children}
    </WorkspacePreferenceContext.Provider>
  );
}
