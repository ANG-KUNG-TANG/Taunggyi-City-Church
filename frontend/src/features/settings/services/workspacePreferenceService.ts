import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";

export interface WorkspacePreferences {
  workspace_theme: "light" | "dark" | "system";
  workspace_density: "compact" | "comfortable";
  sidebar_collapsed: boolean;
  reduce_motion: boolean;
  notify_announcements: boolean;
  notify_activities: boolean;
  notify_administration: boolean;
}
export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  workspace_theme: "light",
  workspace_density: "compact",
  sidebar_collapsed: false,
  reduce_motion: false,
  notify_announcements: true,
  notify_activities: true,
  notify_administration: false,
};
export type PreferenceFlag = Exclude<
  keyof WorkspacePreferences,
  "workspace_theme" | "workspace_density"
>;
const flags: PreferenceFlag[] = [
  "sidebar_collapsed",
  "reduce_motion",
  "notify_announcements",
  "notify_activities",
  "notify_administration",
];
function validate(
  data: WorkspacePreferences & { id: string },
  accountId: string,
  version: number,
): WorkspacePreferences {
  if (
    getAuthSessionVersion() !== version ||
    data?.id !== accountId ||
    !["light", "dark", "system"].includes(data.workspace_theme) ||
    !["compact", "comfortable"].includes(data.workspace_density) ||
    flags.some((key) => typeof data[key] !== "boolean")
  )
    throw new Error("Invalid workspace preferences or changed session.");
  return {
    workspace_theme: data.workspace_theme,
    workspace_density: data.workspace_density,
    sidebar_collapsed: data.sidebar_collapsed,
    reduce_motion: data.reduce_motion,
    notify_announcements: data.notify_announcements,
    notify_activities: data.notify_activities,
    notify_administration: data.notify_administration,
  };
}
function config(
  version: number,
  signal?: AbortSignal,
): AxiosRequestConfig & { expectedAuthSessionVersion: number } {
  if (getAuthSessionVersion() !== version)
    throw new Error("Authentication session changed.");
  return { expectedAuthSessionVersion: version, signal };
}
export const workspacePreferenceService = {
  async get(accountId: string, version: number, signal?: AbortSignal) {
    const response = await apiClient.get<WorkspacePreferences & { id: string }>(
      API_ENDPOINTS.auth.workspacePreferences,
      config(version, signal),
    );
    return validate(response.data, accountId, version);
  },
  async save(
    accountId: string,
    version: number,
    values: Partial<WorkspacePreferences>,
  ) {
    const response = await apiClient.patch<
      WorkspacePreferences & { id: string }
    >(API_ENDPOINTS.auth.workspacePreferences, values, config(version));
    return validate(response.data, accountId, version);
  },
};
