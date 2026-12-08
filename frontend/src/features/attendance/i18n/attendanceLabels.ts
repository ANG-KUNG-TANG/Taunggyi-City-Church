import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import type { Language } from "@/i18n/config";
import { useLanguage } from "@/i18n/useLanguage";
import { operationalErrorMessage } from "@/i18n/operationalLabels";
import type { AttendanceSessionStatus } from "@/features/attendance/types/attendance.types";

const en = {
  management: "Attendance Management",
  description:
    "Create attendance sessions, manage their status, and review attendance reports.",
  operationError: "The attendance operation could not be completed.",
  createHeading: "Create attendance session",
  createDescription: "New sessions are created in draft status.",
  sessionDate: "Session date",
  startTime: "Start time",
  attendanceScope: "Attendance scope",
  zone: "Zone",
  churchWide: "Church-wide",
  selectZone: "Select a zone",
  relatedActivity: "Related activity (optional)",
  noActivity: "No related activity",
  loadZonesError: "Unable to load zones.",
  loadActivitiesError: "Unable to load activities.",
  createSession: "Create session",
  sessions: "Attendance sessions",
  sessionsDescription: "View and manage existing attendance sessions.",
  filterStatus: "Filter by status",
  allStatuses: "All statuses",
  draft: "Draft",
  open: "Open",
  closed: "Closed",
  archived: "Archived",
  openStatus: "Open",
  filterZone: "Filter by zone",
  allZones: "All zones",
  loadingSessions: "Loading attendance sessions",
  loadSessionsError: "Unable to load attendance sessions.",
  retry: "Try again",
  noSessions: "No attendance sessions found",
  beginSession: "Create a session to begin managing attendance.",
  date: "Date",
  time: "Time",
  scope: "Scope",
  status: "Status",
  actions: "Actions",
  unknownZone: "Unknown zone",
  manageAttendance: "Manage Attendance",
  close: "Close",
  openConfirm: "Open this attendance session? Attendance can then be recorded.",
  closeConfirm:
    "Close this attendance session? No further attendance entries can be submitted.",
  reports: "Attendance reports",
  reportsDescription: "Review attendance totals for a selected date range.",
  startDate: "Start date",
  endDate: "End date",
  loadingReport: "Loading attendance report",
  loadReportError: "Unable to load attendance report.",
  noReport: "No attendance report data is available for this date range.",
  present: "Present",
  absent: "Absent",
  visitors: "Visitors",
  manageSession: "Manage session attendance",
  zoneAttendance: "Zone attendance",
  churchAttendance: "Church-wide attendance",
  closePanel: "Close panel",
  refreshError: "Unable to refresh session details.",
  notOpen:
    "This session is not open. You can review saved attendance, but new attendance entries cannot be submitted.",
  recordedMembers: "Recorded members",
  visitorCount: "Visitor count",
  visitorDescription:
    "Record the number of visitors who attended this session.",
  loadingVisitor: "Loading visitor count",
  loadVisitorError: "Unable to load visitor count.",
  numberVisitors: "Number of visitors",
  saveVisitor: "Save visitor count",
  saveVisitorError: "Unable to save visitor count.",
  visitorSaved: "Visitor count saved successfully.",
  memberAttendance: "Member attendance",
  memberDescription: "Search members and select their attendance status.",
  searchMembers: "Search members",
  searchPlaceholder: "Search by member name or phone...",
  loadRecordsError: "Unable to load saved attendance records.",
  loadingMembers: "Loading members and attendance",
  loadMembersError: "Unable to load members.",
  noMembers: "No members found. Try another search term.",
  member: "Member",
  phone: "Phone",
  attendanceStatus: "Attendance status",
  notRecorded: "Not recorded",
  previous: "Previous",
  next: "Next",
  membersPage: "{count} members found · Page {page} of {total}",
  selectedMembers: "{selected} of {count} members have a status",
  saveAttendance: "Save attendance ({count})",
  saveAttendanceError: "Unable to save member attendance.",
  attendanceSaved: "Member attendance saved successfully.",
  operationFailed: "An attendance operation failed.",
  recordNotFound: "The requested attendance record was not found.",
  operationConflict: "The attendance operation conflicts with existing data.",
  sessionNotFound: "Attendance session not found.",
  zoneNotFound: "Zone not found.",
  activityNotFound: "Activity not found.",
  attendanceNotFound: "Attendance record not found.",
  zoneRequired: "A zone is required for a zone-specific session.",
  churchNoZone: "A church-wide session cannot have a zone.",
  validUser: "A valid user is required.",
  inactiveUser: "An inactive user cannot manage Attendance.",
  activeManager: "Only an active Pastor or Zone Leader can manage Attendance.",
  pastorOnly: "Only an active Pastor can perform this operation.",
  validZone: "A valid zone is required.",
  inactiveZone: "Attendance cannot be managed in an inactive zone.",
  managerOnly: "Only a Pastor or Zone Leader can manage Attendance.",
  notAssigned: "You are not currently assigned to this zone.",
  invalidScope: "Invalid attendance session scope.",
  invalidScope2: "Invalid Attendance scope.",
  mustDraft: "Attendance session must be draft.",
  mustOpen: "Attendance session must be open.",
  mustClosed: "Attendance session must be closed.",
  mustArchived: "Attendance session must be archived.",
  sessionMissing: "Attendance session does not exist.",
  memberMissing: "Member does not exist.",
  inactiveMember: "Inactive members cannot be recorded.",
  memberInactiveZone: "Members in inactive zones cannot be recorded.",
  wrongZone: "The member does not belong to this session's zone.",
  churchPastorOnly: "Only a Pastor can record church-wide Attendance.",
  invalidStatus: "Status must be PRESENT or ABSENT.",
  visitorInteger: "Visitor count must be a non-negative integer.",
  visitorNegative: "Visitor count cannot be negative.",
  zoneRequired2: "A zone is required for zone Attendance.",
  churchNoZone2: "Church-wide Attendance cannot have a zone.",
  validActivity: "A valid activity is required.",
  activitySaved: "The activity must be saved.",
  recordRequired: "At least one attendance record is required.",
  duplicateMember: "A member may appear only once in an attendance batch.",
  recordMissing: "Attendance record does not exist.",
  visitorMissing: "Visitor count record does not exist.",
  reportRangeError: "End date must not precede start date.",
};

const my: Record<keyof typeof en, string> = {
  management: "တက်ရောက်မှု စီမံခန့်ခွဲခြင်း",
  description:
    "တက်ရောက်မှုအစီအစဉ်များ ဖန်တီးရန်၊ အခြေအနေများ စီမံရန်နှင့် တက်ရောက်မှုအစီရင်ခံစာများ ကြည့်ရှုရန်။",
  operationError: "တက်ရောက်မှုဆိုင်ရာ လုပ်ဆောင်ချက် မပြီးမြောက်ပါ။",
  createHeading: "တက်ရောက်မှုအစီအစဉ် ဖန်တီးရန်",
  createDescription: "အစီအစဉ်အသစ်များကို မူကြမ်းအဖြစ် ဖန်တီးပါသည်။",
  sessionDate: "အစီအစဉ်ရက်စွဲ",
  startTime: "စတင်ချိန်",
  attendanceScope: "တက်ရောက်မှု အကျုံးဝင်သည့် နယ်ပယ်",
  zone: "ဇုန်",
  churchWide: "အသင်းတော်တစ်ခုလုံး",
  selectZone: "ဇုန်တစ်ခု ရွေးချယ်ပါ",
  relatedActivity: "ဆက်စပ်လှုပ်ရှားမှု (ရွေးချယ်နိုင်သည်)",
  noActivity: "ဆက်စပ်လှုပ်ရှားမှု မရှိပါ",
  loadZonesError: "ဇုန်များကို ရယူ၍မရပါ။",
  loadActivitiesError: "လှုပ်ရှားမှုများကို ရယူ၍မရပါ။",
  createSession: "အစီအစဉ် ဖန်တီးရန်",
  sessions: "တက်ရောက်မှုအစီအစဉ်များ",
  sessionsDescription: "ရှိပြီးသား တက်ရောက်မှုအစီအစဉ်များ ကြည့်ရှု၍ စီမံပါ။",
  filterStatus: "အခြေအနေအလိုက် စစ်ထုတ်ရန်",
  allStatuses: "အခြေအနေအားလုံး",
  draft: "မူကြမ်း",
  open: "ဖွင့်ရန်",
  closed: "ပိတ်ထားသည်",
  archived: "မှတ်တမ်းတင် သိမ်းဆည်းထားသည်",
  openStatus: "ဖွင့်ထားသည်",
  filterZone: "ဇုန်အလိုက် စစ်ထုတ်ရန်",
  allZones: "ဇုန်အားလုံး",
  loadingSessions: "တက်ရောက်မှုအစီအစဉ်များ ရယူနေသည်",
  loadSessionsError: "တက်ရောက်မှုအစီအစဉ်များကို ရယူ၍မရပါ။",
  retry: "ထပ်မံကြိုးစားရန်",
  noSessions: "တက်ရောက်မှုအစီအစဉ် မတွေ့ပါ",
  beginSession: "တက်ရောက်မှုကို စီမံရန် အစီအစဉ်တစ်ခု ဖန်တီးပါ။",
  date: "ရက်စွဲ",
  time: "အချိန်",
  scope: "နယ်ပယ်",
  status: "အခြေအနေ",
  actions: "လုပ်ဆောင်ချက်များ",
  unknownZone: "မသိရသော ဇုန်",
  manageAttendance: "တက်ရောက်မှု စီမံရန်",
  close: "ပိတ်ရန်",
  openConfirm: "ဤတက်ရောက်မှုအစီအစဉ်ကို ဖွင့်မည်လား။ ဖွင့်ပြီးနောက် တက်ရောက်မှုကို မှတ်တမ်းတင်နိုင်ပါမည်။",
  closeConfirm:
    "ဤတက်ရောက်မှုအစီအစဉ်ကို ပိတ်မည်လား။ နောက်ထပ် တက်ရောက်မှုမှတ်တမ်းများ ထည့်သွင်း၍မရတော့ပါ။",
  reports: "တက်ရောက်မှု အစီရင်ခံစာများ",
  reportsDescription: "ရွေးချယ်ထားသော ရက်အပိုင်းအခြားအတွက် တက်ရောက်မှုစုစုပေါင်းကို ကြည့်ရှုပါ။",
  startDate: "စတင်ရက်",
  endDate: "ပြီးဆုံးရက်",
  loadingReport: "တက်ရောက်မှု အစီရင်ခံစာ ရယူနေသည်",
  loadReportError: "တက်ရောက်မှု အစီရင်ခံစာကို ရယူ၍မရပါ။",
  noReport: "ဤရက်အပိုင်းအခြားအတွက် တက်ရောက်မှု အစီရင်ခံစာအချက်အလက် မရှိပါ။",
  present: "တက်ရောက်",
  absent: "ပျက်ကွက်",
  visitors: "ဧည့်သည်များ",
  manageSession: "အစီအစဉ် တက်ရောက်မှု စီမံရန်",
  zoneAttendance: "ဇုန် တက်ရောက်မှု",
  churchAttendance: "အသင်းတော်တစ်ခုလုံး တက်ရောက်မှု",
  closePanel: "မှတ်တမ်းကွက် ပိတ်ရန်",
  refreshError: "အစီအစဉ်အသေးစိတ်ကို ပြန်လည်ရယူ၍မရပါ။",
  notOpen: "ဤအစီအစဉ် မဖွင့်ထားပါ။ သိမ်းဆည်းထားသော တက်ရောက်မှုကို ကြည့်ရှုနိုင်သော်လည်း အသစ်ထည့်သွင်း၍မရပါ။",
  recordedMembers: "မှတ်တမ်းတင်ပြီး အသင်းဝင်များ",
  visitorCount: "ဧည့်သည်အရေအတွက်",
  visitorDescription: "ဤအစီအစဉ်သို့ တက်ရောက်သော ဧည့်သည်အရေအတွက်ကို မှတ်တမ်းတင်ပါ။",
  loadingVisitor: "ဧည့်သည်အရေအတွက် ရယူနေသည်",
  loadVisitorError: "ဧည့်သည်အရေအတွက်ကို ရယူ၍မရပါ။",
  numberVisitors: "ဧည့်သည်အရေအတွက်",
  saveVisitor: "ဧည့်သည်အရေအတွက် သိမ်းဆည်းရန်",
  saveVisitorError: "ဧည့်သည်အရေအတွက်ကို သိမ်းဆည်း၍မရပါ။",
  visitorSaved: "ဧည့်သည်အရေအတွက် သိမ်းဆည်းပြီးပါပြီ။",
  memberAttendance: "အသင်းဝင် တက်ရောက်မှု",
  memberDescription: "အသင်းဝင်များ ရှာဖွေ၍ တက်ရောက်မှုအခြေအနေ ရွေးချယ်ပါ။",
  searchMembers: "အသင်းဝင်ရှာရန်",
  searchPlaceholder: "အသင်းဝင်အမည် သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် ရှာဖွေပါ...",
  loadRecordsError: "သိမ်းဆည်းထားသော တက်ရောက်မှုမှတ်တမ်းများကို ရယူ၍မရပါ။",
  loadingMembers: "အသင်းဝင်များနှင့် တက်ရောက်မှုမှတ်တမ်း ရယူနေသည်",
  loadMembersError: "အသင်းဝင်များကို ရယူ၍မရပါ။",
  noMembers: "အသင်းဝင် မတွေ့ပါ။ အခြားစာသားဖြင့် ရှာဖွေကြည့်ပါ။",
  member: "အသင်းဝင်",
  phone: "ဖုန်း",
  attendanceStatus: "တက်ရောက်မှုအခြေအနေ",
  notRecorded: "မှတ်တမ်းမတင်ရသေးပါ",
  previous: "ယခင်",
  next: "နောက်တစ်ခု",
  membersPage: "အသင်းဝင် {count} ဦး တွေ့ရှိသည် · စာမျက်နှာ {page} / {total}",
  selectedMembers: "အသင်းဝင် {count} ဦးအနက် {selected} ဦး၏ အခြေအနေ ရွေးချယ်ပြီးပါပြီ",
  saveAttendance: "တက်ရောက်မှု သိမ်းဆည်းရန် ({count})",
  saveAttendanceError: "အသင်းဝင် တက်ရောက်မှုကို သိမ်းဆည်း၍မရပါ။",
  attendanceSaved: "အသင်းဝင် တက်ရောက်မှု သိမ်းဆည်းပြီးပါပြီ။",
  operationFailed: "တက်ရောက်မှုဆိုင်ရာ လုပ်ဆောင်ချက် မအောင်မြင်ပါ။",
  recordNotFound: "တောင်းဆိုထားသော တက်ရောက်မှုမှတ်တမ်းကို မတွေ့ပါ။",
  operationConflict: "တက်ရောက်မှုဆိုင်ရာ လုပ်ဆောင်ချက်သည် ရှိပြီးသား အချက်အလက်နှင့် မကိုက်ညီပါ။",
  sessionNotFound: "တက်ရောက်မှုအစီအစဉ် မတွေ့ပါ။",
  zoneNotFound: "ဇုန် မတွေ့ပါ။",
  activityNotFound: "လှုပ်ရှားမှု မတွေ့ပါ။",
  attendanceNotFound: "တက်ရောက်မှုမှတ်တမ်း မတွေ့ပါ။",
  zoneRequired: "ဇုန်အလိုက် အစီအစဉ်အတွက် ဇုန်တစ်ခု လိုအပ်ပါသည်။",
  churchNoZone: "အသင်းတော်တစ်ခုလုံး အစီအစဉ်တွင် သီးသန့်ဇုန် မပါရပါ။",
  validUser: "မှန်ကန်သော အသုံးပြုသူ လိုအပ်ပါသည်။",
  inactiveUser: "အသက်မဝင်သော အသုံးပြုသူသည် တက်ရောက်မှုကို စီမံ၍မရပါ။",
  activeManager: "အသက်ဝင်သော သင်းအုပ်ဆရာ သို့မဟုတ် ဇုန်ခေါင်းဆောင်သာ တက်ရောက်မှုကို စီမံနိုင်ပါသည်။",
  pastorOnly: "အသက်ဝင်သော သင်းအုပ်ဆရာသာ ဤလုပ်ဆောင်ချက်ကို ပြုလုပ်နိုင်ပါသည်။",
  validZone: "မှန်ကန်သော ဇုန် လိုအပ်ပါသည်။",
  inactiveZone: "အသက်မဝင်သော ဇုန်တွင် တက်ရောက်မှုကို စီမံ၍မရပါ။",
  managerOnly: "သင်းအုပ်ဆရာ သို့မဟုတ် ဇုန်ခေါင်းဆောင်သာ တက်ရောက်မှုကို စီမံနိုင်ပါသည်။",
  notAssigned: "လက်ရှိတွင် သင့်ကို ဤဇုန်၌ တာဝန်ပေးထားခြင်း မရှိပါ။",
  invalidScope: "တက်ရောက်မှုအစီအစဉ်၏ နယ်ပယ် မမှန်ကန်ပါ။",
  invalidScope2: "တက်ရောက်မှု နယ်ပယ် မမှန်ကန်ပါ။",
  mustDraft: "တက်ရောက်မှုအစီအစဉ်သည် မူကြမ်းဖြစ်ရမည်။",
  mustOpen: "တက်ရောက်မှုအစီအစဉ် ဖွင့်ထားရမည်။",
  mustClosed: "တက်ရောက်မှုအစီအစဉ် ပိတ်ထားရမည်။",
  mustArchived: "တက်ရောက်မှုအစီအစဉ်ကို မှတ်တမ်းတင် သိမ်းဆည်းထားရမည်။",
  sessionMissing: "တက်ရောက်မှုအစီအစဉ် မရှိပါ။",
  memberMissing: "အသင်းဝင် မရှိပါ။",
  inactiveMember: "အသက်မဝင်သော အသင်းဝင်များကို မှတ်တမ်းတင်၍မရပါ။",
  memberInactiveZone: "အသက်မဝင်သော ဇုန်ရှိ အသင်းဝင်များကို မှတ်တမ်းတင်၍မရပါ။",
  wrongZone: "အသင်းဝင်သည် ဤအစီအစဉ်၏ ဇုန်တွင် မပါဝင်ပါ။",
  churchPastorOnly: "သင်းအုပ်ဆရာသာ အသင်းတော်တစ်ခုလုံး၏ တက်ရောက်မှုကို မှတ်တမ်းတင်နိုင်ပါသည်။",
  invalidStatus: "အခြေအနေသည် တက်ရောက် သို့မဟုတ် ပျက်ကွက် ဖြစ်ရမည်။",
  visitorInteger: "ဧည့်သည်အရေအတွက်သည် သုည သို့မဟုတ် အပေါင်းကိန်းပြည့် ဖြစ်ရမည်။",
  visitorNegative: "ဧည့်သည်အရေအတွက်သည် အနုတ်ကိန်း မဖြစ်ရပါ။",
  zoneRequired2: "ဇုန် တက်ရောက်မှုအတွက် ဇုန်တစ်ခု လိုအပ်ပါသည်။",
  churchNoZone2: "အသင်းတော်တစ်ခုလုံး တက်ရောက်မှုတွင် သီးသန့်ဇုန် မပါရပါ။",
  validActivity: "မှန်ကန်သော လှုပ်ရှားမှု လိုအပ်ပါသည်။",
  activitySaved: "လှုပ်ရှားမှုကို သိမ်းဆည်းထားရမည်။",
  recordRequired: "အနည်းဆုံး တက်ရောက်မှုမှတ်တမ်းတစ်ခု လိုအပ်ပါသည်။",
  duplicateMember: "တက်ရောက်မှုမှတ်တမ်း အစုတစ်ခုတွင် အသင်းဝင်တစ်ဦးကို တစ်ကြိမ်သာ ထည့်သွင်းနိုင်ပါသည်။",
  recordMissing: "တက်ရောက်မှုမှတ်တမ်း မရှိပါ။",
  visitorMissing: "ဧည့်သည်အရေအတွက်မှတ်တမ်း မရှိပါ။",
  reportRangeError: "ပြီးဆုံးရက်သည် စတင်ရက်ထက် မစောရပါ။",
};

export const attendanceLabels = { en, my } satisfies Record<
  Language,
  Record<keyof typeof en, string>
>;
export type AttendanceLabels = typeof en;

const messageKeys = new Map(
  Object.entries(en).map(([key, value]) => [
    value,
    key as keyof AttendanceLabels,
  ]),
);

export function attendanceErrorMessage(
  error: unknown,
  fallback: string,
  language: Language,
): string {
  if (language === "en") return getApiErrorMessage(error, fallback);
  if (
    isAxiosError(error) &&
    error.response &&
    error.response.status !== 401 &&
    error.response.status !== 403
  ) {
    const key = messageKeys.get(getApiErrorMessage(error, fallback));
    if (key) return my[key];
  }
  return operationalErrorMessage(error, fallback, language);
}

export function attendanceStatusLabel(
  status: AttendanceSessionStatus,
  l: AttendanceLabels,
): string {
  return {
    DRAFT: l.draft,
    OPEN: l.openStatus,
    CLOSED: l.closed,
    ARCHIVED: l.archived,
  }[status];
}

// Session dates and start times are calendar/wall-clock values, not instants.
// Format them in the selected locale without changing their date or time.
export function formatAttendanceDate(value: string, locale: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatAttendanceTime(value: string, locale: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(value);
  if (!match) return "—";
  const formatter = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${formatter.format(Number(match[1]))}:${formatter.format(Number(match[2]))}`;
}

export function formatAttendanceMessage(
  template: string,
  values: Record<string, number>,
  locale: string,
): string {
  const formatter = new Intl.NumberFormat(locale, { useGrouping: false });
  return template.replace(/\{(\w+)\}/g, (token, key: string) =>
    Object.hasOwn(values, key) ? formatter.format(values[key]) : token,
  );
}

export function useAttendanceLabels() {
  const { language, locale } = useLanguage();
  return {
    l: attendanceLabels[language],
    locale,
    errorMessage: (error: unknown, fallback: string) =>
      attendanceErrorMessage(error, fallback, language),
    formatNumber: (value: number) =>
      new Intl.NumberFormat(locale, { useGrouping: false }).format(value),
    formatMessage: (template: string, values: Record<string, number>) =>
      formatAttendanceMessage(template, values, locale),
  };
}
