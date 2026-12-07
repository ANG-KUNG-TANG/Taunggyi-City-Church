export interface StaffAccount {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  preferred_language: "en" | "my";
  created_at: string;
  roles: string[];
}

export interface StaffRole {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system_role: boolean;
}

export type StaffStatus = "all" | "active" | "inactive";

export interface StaffListParams {
  page: number;
  search: string;
  status: StaffStatus;
}

export interface StaffListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: StaffAccount[];
}

export interface CreateStaffPayload {
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  roles: string[];
}

export interface UpdateStaffPayload {
  first_name: string;
  last_name: string;
}
