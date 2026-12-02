import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

export interface ZoneLeaderAssignment {
  id: string;
  zone: string;
  user: string;
  user_email: string;
  assigned_by: string;
  assigned_by_email: string;
  effective_from: string;
  effective_to: string | null;
  created_at: string;
}

export interface CreateZoneLeaderAssignmentPayload {
  user_id: string;
  effective_from?: string;
  effective_to?: string | null;
}

export interface EndZoneLeaderAssignmentPayload {
  effective_to?: string;
}

export interface EligibleZoneLeader {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}

export const zoneAssignmentService = {
  async getAssignments(zoneId: string): Promise<ZoneLeaderAssignment[]> {
    const response = await apiClient.get<ZoneLeaderAssignment[]>(
      API_ENDPOINTS.zones.leaders(zoneId),
    );

    return response.data;
  },

  async createAssignment(
    zoneId: string,
    payload: CreateZoneLeaderAssignmentPayload,
  ): Promise<ZoneLeaderAssignment> {
    const response = await apiClient.post<ZoneLeaderAssignment>(
      API_ENDPOINTS.zones.leaders(zoneId),
      payload,
    );

    return response.data;
  },

  async endAssignment(
    zoneId: string,
    assignmentId: string,
    payload?: EndZoneLeaderAssignmentPayload,
  ): Promise<ZoneLeaderAssignment> {
    const endpoint = API_ENDPOINTS.zones.endLeaderAssignment(
      zoneId,
      assignmentId,
    );

    const response = payload
      ? await apiClient.post<ZoneLeaderAssignment>(endpoint, payload)
      : await apiClient.post<ZoneLeaderAssignment>(endpoint);

    return response.data;
  },

  async getEligibleLeaders(): Promise<EligibleZoneLeader[]> {
    const response = await apiClient.get<EligibleZoneLeader[]>(
      API_ENDPOINTS.zoneLeaders.eligible,
    );

    return response.data;
  },
};
