export type StaffRoleAction = "assign" | "revoke";

export interface StaffRoleHistoryEntry {
  id: string;
  role: string;
  assigned_by_id: string | null;
  assigned_at: string;
  revoked_at: string | null;
}

export interface StaffRoleHistoryResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: StaffRoleHistoryEntry[];
}

export type StaffLifecycleOperation =
  | {
      kind: "status";
      isActive: boolean;
    }
  | {
      kind: "role";
      role: string;
      action: StaffRoleAction;
    };
