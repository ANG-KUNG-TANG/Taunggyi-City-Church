import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

import type {
  AttendanceCorrectionPayload,
  AttendanceReport,
  AttendanceReportParams,
  AttendanceSession,
  AttendanceSessionCreatePayload,
  AttendanceSessionListParams,
  AttendanceSessionUpdatePayload,
  MemberAttendance,
  MemberAttendanceBulkPayload,
  VisitorCount,
  VisitorCountPayload,
  VisitorCountCorrectionPayload,
} from "@/features/attendance/types/attendance.types";

export const attendanceService = {
  async getSessions(
    params: AttendanceSessionListParams = {},
  ): Promise<AttendanceSession[]> {
    const response = await apiClient.get<AttendanceSession[]>(
      API_ENDPOINTS.attendance.sessions,
      { params },
    );

    return response.data;
  },

  async getSession(id: string): Promise<AttendanceSession> {
    const response = await apiClient.get<AttendanceSession>(
      API_ENDPOINTS.attendance.sessionDetail(id),
    );

    return response.data;
  },

  async createSession(
    payload: AttendanceSessionCreatePayload,
  ): Promise<AttendanceSession> {
    const response = await apiClient.post<AttendanceSession>(
      API_ENDPOINTS.attendance.sessions,
      payload,
    );

    return response.data;
  },

  async updateSession(
    id: string,
    payload: AttendanceSessionUpdatePayload,
  ): Promise<AttendanceSession> {
    const response = await apiClient.patch<AttendanceSession>(
      API_ENDPOINTS.attendance.sessionDetail(id),
      payload,
    );

    return response.data;
  },

  async openSession(id: string): Promise<AttendanceSession> {
    const response = await apiClient.post<AttendanceSession>(
      API_ENDPOINTS.attendance.openSession(id),
    );

    return response.data;
  },

  async closeSession(id: string): Promise<AttendanceSession> {
    const response = await apiClient.post<AttendanceSession>(
      API_ENDPOINTS.attendance.closeSession(id),
    );

    return response.data;
  },

  async getMemberAttendance(sessionId: string): Promise<MemberAttendance[]> {
    const response = await apiClient.get<MemberAttendance[]>(
      API_ENDPOINTS.attendance.records(sessionId),
    );

    return response.data;
  },

  async getVisitorCount(sessionId: string): Promise<VisitorCount | null> {
    const response = await apiClient.get<VisitorCount | null>(
      API_ENDPOINTS.attendance.visitorCounts(sessionId),
    );

    return response.data;
  },

  async recordMemberAttendance(
    sessionId: string,
    payload: MemberAttendanceBulkPayload,
  ): Promise<MemberAttendance[]> {
    const response = await apiClient.post<MemberAttendance[]>(
      API_ENDPOINTS.attendance.records(sessionId),
      payload,
    );

    return response.data;
  },

  async recordVisitorCount(
    sessionId: string,
    payload: VisitorCountPayload,
  ): Promise<VisitorCount> {
    const response = await apiClient.post<VisitorCount>(
      API_ENDPOINTS.attendance.visitorCounts(sessionId),
      payload,
    );

    return response.data;
  },

  async correctVisitorCount(
    sessionId: string,
    payload: VisitorCountCorrectionPayload,
  ): Promise<VisitorCount> {
    const response = await apiClient.patch<VisitorCount>(
      API_ENDPOINTS.attendance.visitorCounts(sessionId),
      payload,
    );
    return response.data;
  },

  async correctMemberAttendance(
    recordId: string,
    payload: AttendanceCorrectionPayload,
  ): Promise<MemberAttendance> {
    const response = await apiClient.patch<MemberAttendance>(
      API_ENDPOINTS.attendance.correctRecord(recordId),
      payload,
    );

    return response.data;
  },

  async getReport(
    params: AttendanceReportParams = {},
  ): Promise<AttendanceReport> {
    const response = await apiClient.get<AttendanceReport>(
      API_ENDPOINTS.attendance.reports,
      { params },
    );

    return response.data;
  },
};
