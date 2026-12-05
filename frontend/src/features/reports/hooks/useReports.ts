import { useQuery } from "@tanstack/react-query";

import { reportService } from "@/features/reports/services/reportService";

import type { ReportDateRange } from "@/features/reports/types/report.types";

export const reportKeys = {
  all: ["operational-reports"] as const,

  members: () => [...reportKeys.all, "members"] as const,
  memberSummary: () => [...reportKeys.members(), "summary"] as const,

  attendance: () => [...reportKeys.all, "attendance"] as const,
  attendanceSummary: (params: ReportDateRange) =>
    [...reportKeys.attendance(), "summary", params] as const,
};

export function useMemberSummary() {
  return useQuery({
    queryKey: reportKeys.memberSummary(),
    queryFn: () => reportService.getMemberSummary(),
  });
}

export function useAttendanceSummary(params: ReportDateRange = {}) {
  return useQuery({
    queryKey: reportKeys.attendanceSummary(params),
    queryFn: () => reportService.getAttendanceSummary(params),
  });
}
