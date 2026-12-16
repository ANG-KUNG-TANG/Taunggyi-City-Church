import { createContext, useContext } from "react";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  type WorkspacePreferences,
} from "../services/workspacePreferenceService";

export interface WorkspacePreferenceState {
  values: WorkspacePreferences;
  ready: boolean;
  failed: boolean;
  pending: boolean;
  saved: boolean;
  saveFailed: boolean;
  reload: () => void;
  save: (values: Partial<WorkspacePreferences>) => void;
}
export const WorkspacePreferenceContext =
  createContext<WorkspacePreferenceState | null>(null);
export const useWorkspacePreferenceState = () =>
  useContext(WorkspacePreferenceContext);
export function useWorkspacePreferences() {
  return useWorkspacePreferenceState()?.values ?? DEFAULT_WORKSPACE_PREFERENCES;
}
