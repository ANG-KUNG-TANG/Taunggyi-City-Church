export interface ReportDateRange {
  start_date?: string;
  end_date?: string;
}

export interface MemberZoneSummary {
  zone_id: string;
  zone: string;
  total: number;
  active: number;
  inactive: number;
}

export interface MemberSummary {
  total: number;
  active: number;
  inactive: number;
  by_zone: MemberZoneSummary[];
}

export interface AttendanceSummary {
  start_date: string | null;
  end_date: string | null;
  session_count: number;
  present_count: number;
  absent_count: number;
  visitor_count: number;
  recorded_members: number;
  attendance_rate: number;
}
