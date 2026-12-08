export type AttendanceScope = "ZONE" | "CHURCH_WIDE";

export type AttendanceSessionStatus = "DRAFT" | "OPEN" | "CLOSED" | "ARCHIVED";

export type MemberAttendanceStatus = "PRESENT" | "ABSENT";

export interface AttendanceSession {
  id: string;
  activity: string | null;
  date: string;
  start_time: string;
  scope: AttendanceScope;
  zone: string | null;
  status: AttendanceSessionStatus;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceSessionCreatePayload {
  activity_id?: string | null;
  date: string;
  start_time: string;
  scope: AttendanceScope;
  zone_id?: string | null;
}

export interface AttendanceSessionUpdatePayload {
  activity_id?: string;
  date?: string;
  start_time?: string;
}

export interface AttendanceSessionListParams {
  zone_id?: string;
  status?: AttendanceSessionStatus;
}

export interface MemberAttendance {
  id: string;
  session: string;
  member: string;
  status: MemberAttendanceStatus;
  recorded_by: string;
  recorded_at: string;
  updated_by: string | null;
  updated_at: string;
}

export interface MemberAttendanceInput {
  member_id: string;
  status: MemberAttendanceStatus;
}

export interface MemberAttendanceBulkPayload {
  records: MemberAttendanceInput[];
}

export interface AttendanceCorrectionPayload {
  status: MemberAttendanceStatus;
  reason: string;
}

export interface VisitorCount {
  id: string;
  session: string;
  count: number;
  recorded_by: string;
  recorded_at: string;
  updated_by: string | null;
  updated_at: string;
}

export interface VisitorCountPayload {
  count: number;
}

export interface VisitorCountCorrectionPayload extends VisitorCountPayload {
  reason: string;
}

export interface AttendanceReportItem {
  session_id: string;
  date: string;
  start_time: string;
  scope: AttendanceScope;
  zone: string | null;
  status: AttendanceSessionStatus;
  present_count: number;
  absent_count: number;
  visitor_count: number;
}

export interface AttendanceReport {
  start_date: string | null;
  end_date: string | null;
  results: AttendanceReportItem[];
}

export interface AttendanceReportParams {
  start_date?: string;
  end_date?: string;
}
