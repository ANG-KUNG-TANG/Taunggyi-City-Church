import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type {
  AttendanceSummary,
  MemberSummary,
  ReportDateRange,
} from "@/features/reports/types/report.types";

export const reportService = {
  async getMemberSummary(): Promise<MemberSummary> {
    const response = await apiClient.get<MemberSummary>(
      API_ENDPOINTS.reports.members.summary,
    );

    return response.data;
  },

  async getAttendanceSummary(
    params: ReportDateRange = {},
  ): Promise<AttendanceSummary> {
    const response = await apiClient.get<AttendanceSummary>(
      API_ENDPOINTS.reports.attendance.summary,
      { params },
    );

    return response.data;
  },

  async exportMembers(): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      API_ENDPOINTS.reports.members.export,
      { responseType: "blob" },
    );

    return response.data;
  },

  async exportAttendance(params: ReportDateRange = {}): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      API_ENDPOINTS.reports.attendance.export,
      {
        params,
        responseType: "blob",
      },
    );

    return response.data;
  },
};
