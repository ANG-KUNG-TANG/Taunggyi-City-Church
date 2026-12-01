export interface MemberListItem {
  id: string;
  zone: string;
  zone_name: string;
  full_name: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MemberDetail extends MemberListItem {
  address: string;
  notes: string;
  version: number;
  created_by: string | null;
  created_by_email: string | null;
  updated_by: string | null;
  updated_by_email: string | null;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface MemberListParams {
  search?: string;
  zone_id?: string;
  page?: number;
  page_size?: number;
}

export interface CreateMemberPayload {
  zone_id: string;
  full_name: string;
  phone?: string;
  address?: string;
  notes?: string;
}

export interface UpdateMemberPayload {
  expected_version: number;
  full_name?: string;
  phone?: string;
  address?: string;
  notes?: string;
  is_active?: boolean;
}

export interface TransferMemberPayload {
  destination_zone_id: string;
  reason: string;
  expected_version: number;
}
