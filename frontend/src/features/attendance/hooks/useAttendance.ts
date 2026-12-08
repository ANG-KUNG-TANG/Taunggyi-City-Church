import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { attendanceService } from "@/features/attendance/services/attendanceService";

import type {
  AttendanceCorrectionPayload,
  AttendanceReportParams,
  AttendanceSessionCreatePayload,
  AttendanceSessionListParams,
  AttendanceSessionUpdatePayload,
  MemberAttendanceBulkPayload,
  VisitorCountPayload,
  VisitorCountCorrectionPayload,
} from "@/features/attendance/types/attendance.types";

export const attendanceKeys = {
  all: ["attendance"] as const,

  sessions: () => [...attendanceKeys.all, "sessions"] as const,
  sessionList: (params: AttendanceSessionListParams) =>
    [...attendanceKeys.sessions(), params] as const,

  sessionDetails: () => [...attendanceKeys.all, "session-detail"] as const,
  sessionDetail: (id: string) =>
    [...attendanceKeys.sessionDetails(), id] as const,

  records: (sessionId: string) =>
    [...attendanceKeys.all, "records", sessionId] as const,

  visitorCount: (sessionId: string) =>
    [...attendanceKeys.all, "visitor-count", sessionId] as const,

  reports: () => [...attendanceKeys.all, "reports"] as const,
  report: (params: AttendanceReportParams) =>
    [...attendanceKeys.reports(), params] as const,
};

export function useAttendanceSessions(
  params: AttendanceSessionListParams = {},
) {
  return useQuery({
    queryKey: attendanceKeys.sessionList(params),
    queryFn: () => attendanceService.getSessions(params),
  });
}

export function useAttendanceSession(id: string) {
  return useQuery({
    queryKey: attendanceKeys.sessionDetail(id),
    queryFn: () => attendanceService.getSession(id),
    enabled: Boolean(id),
  });
}

export function useMemberAttendance(sessionId: string) {
  return useQuery({
    queryKey: attendanceKeys.records(sessionId),
    queryFn: () => attendanceService.getMemberAttendance(sessionId),
    enabled: Boolean(sessionId),
  });
}

export function useVisitorCount(sessionId: string) {
  return useQuery({
    queryKey: attendanceKeys.visitorCount(sessionId),
    queryFn: () => attendanceService.getVisitorCount(sessionId),
    enabled: Boolean(sessionId),
  });
}

export function useCreateAttendanceSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AttendanceSessionCreatePayload) =>
      attendanceService.createSession(payload),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessions(),
      });
    },
  });
}

export function useUpdateAttendanceSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AttendanceSessionUpdatePayload;
    }) => attendanceService.updateSession(id, payload),

    onSuccess: (session) => {
      queryClient.setQueryData(
        attendanceKeys.sessionDetail(session.id),
        session,
      );

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessions(),
      });
    },
  });
}

export function useOpenAttendanceSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceService.openSession(id),

    onSuccess: (session) => {
      queryClient.setQueryData(
        attendanceKeys.sessionDetail(session.id),
        session,
      );

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessions(),
      });
    },
  });
}

export function useCloseAttendanceSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => attendanceService.closeSession(id),

    onSuccess: (session) => {
      queryClient.setQueryData(
        attendanceKeys.sessionDetail(session.id),
        session,
      );

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessions(),
      });

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.reports(),
      });
    },
  });
}

export function useRecordMemberAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      sessionId: string;
      payload: MemberAttendanceBulkPayload;
    }) => attendanceService.recordMemberAttendance(sessionId, payload),

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessionDetail(variables.sessionId),
      });

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.records(variables.sessionId),
      });

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.reports(),
      });
    },
  });
}

export function useRecordVisitorCount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      sessionId: string;
      payload: VisitorCountPayload;
    }) => attendanceService.recordVisitorCount(sessionId, payload),

    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.sessionDetail(variables.sessionId),
      });

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.visitorCount(variables.sessionId),
      });

      queryClient.invalidateQueries({
        queryKey: attendanceKeys.reports(),
      });
    },
  });
}

export function useCorrectMemberAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      recordId,
      payload,
    }: {
      recordId: string;
      payload: AttendanceCorrectionPayload;
    }) => attendanceService.correctMemberAttendance(recordId, payload),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: attendanceKeys.all }),
        queryClient.invalidateQueries({
          queryKey: ["operational-reports", "attendance"],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
}

export function useCorrectVisitorCount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      sessionId: string;
      payload: VisitorCountCorrectionPayload;
    }) => attendanceService.correctVisitorCount(sessionId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: attendanceKeys.all }),
        queryClient.invalidateQueries({
          queryKey: ["operational-reports", "attendance"],
        }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
}

export function useAttendanceReport(params: AttendanceReportParams = {}) {
  return useQuery({
    queryKey: attendanceKeys.report(params),
    queryFn: () => attendanceService.getReport(params),
  });
}
