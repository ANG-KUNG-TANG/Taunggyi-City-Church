import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type {
  CreateMemberPayload,
  MemberDetail,
  MemberListItem,
  MemberListParams,
  PaginatedResponse,
  TransferMemberPayload,
  UpdateMemberPayload,
} from "@/features/members/types/member.types";

export const memberService = {
  async getMembers(
    params: MemberListParams = {},
  ): Promise<PaginatedResponse<MemberListItem>> {
    const response = await apiClient.get<PaginatedResponse<MemberListItem>>(
      API_ENDPOINTS.members.list,
      { params },
    );

    return response.data;
  },

  async getMember(id: string): Promise<MemberDetail> {
    const response = await apiClient.get<MemberDetail>(
      API_ENDPOINTS.members.detail(id),
    );

    return response.data;
  },

  async createMember(payload: CreateMemberPayload): Promise<MemberDetail> {
    const response = await apiClient.post<MemberDetail>(
      API_ENDPOINTS.members.list,
      payload,
    );

    return response.data;
  },

  async updateMember(
    id: string,
    payload: UpdateMemberPayload,
  ): Promise<MemberDetail> {
    const response = await apiClient.patch<MemberDetail>(
      API_ENDPOINTS.members.detail(id),
      payload,
    );

    return response.data;
  },

  async transferMember(
    id: string,
    payload: TransferMemberPayload,
  ): Promise<MemberDetail> {
    const response = await apiClient.post<MemberDetail>(
      API_ENDPOINTS.members.transfer(id),
      payload,
    );

    return response.data;
  },
};
