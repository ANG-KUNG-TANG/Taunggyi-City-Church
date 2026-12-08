import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import type { Language } from "@/i18n/config";
import { useLanguage } from "@/i18n/useLanguage";

const en = {
  heading: "Operational Reports",
  intro:
    "Review membership statistics, attendance performance, and organisational activity.",
  overview: "Reports Overview",
  membership: "Membership Summary",
  membershipDescription:
    "Current membership statistics within your authorised scope.",
  exportMembers: "Export Members CSV",
  loadingMembers: "Loading membership report",
  loadMembersError: "Unable to load the membership report.",
  retry: "Retry",
  totalMembers: "Total Members",
  totalMembersDescription: "All members in your authorised scope",
  activeMembers: "Active Members",
  activeMembersDescription: "Currently active membership records",
  inactiveMembers: "Inactive Members",
  inactiveMembersDescription: "Currently inactive membership records",
  byZone: "Membership by Zone",
  byZoneDescription:
    "Distribution of active and inactive members across accessible zones.",
  zone: "Zone",
  total: "Total",
  active: "Active",
  inactive: "Inactive",
  noZones: "No zone membership data is currently available.",
  noMembership: "No membership report is currently available.",
  attendance: "Attendance Summary",
  attendanceDescription:
    "Review attendance records within a selected reporting period.",
  startDate: "Start date",
  endDate: "End date",
  applyDates: "Apply date range",
  clearDates: "Clear dates",
  exportAttendance: "Export Attendance CSV",
  invalidRange: "The start date must not be later than the end date.",
  loadingAttendance: "Loading attendance report",
  loadAttendanceError: "Unable to load the attendance report.",
  reportingPeriod: "Reporting period:",
  allDates: "All available dates",
  untilPresent: "Present",
  attendanceRate: "Attendance Rate",
  attendanceRateDescription:
    "Present entries as a percentage of recorded attendance",
  sessions: "Sessions",
  sessionsDescription: "Attendance sessions in this period",
  recordedMembers: "Recorded Attendance Entries",
  recordedMembersDescription:
    "Present and absent entries across sessions, not distinct members",
  present: "Present",
  presentDescription: "Recorded member attendances marked present",
  absent: "Absent",
  absentDescription: "Recorded member attendances marked absent",
  visitors: "Visitors",
  visitorsDescription: "Visitors reported across attendance sessions",
  noAttendance: "No attendance report is currently available.",
  exportMembersError: "Unable to export the member report.",
  exportAttendanceError: "Unable to export the attendance report.",
  networkError:
    "Unable to connect to the server. Please check your connection.",
  authRequired: "Please sign in again.",
  accessDenied: "You do not have permission to access operational reports.",
  rolesOnly: "Only Pastors and Zone Leaders may access operational reports.",
  serverRange: "End date must not precede start date.",
  invalidDate:
    "Date has wrong format. Use one of these formats instead: YYYY-MM-DD.",
};
const my = {
  heading: "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ",
  intro:
    "အသင်းဝင် စာရင်းအင်းများ၊ တက်ရောက်မှု အခြေအနေနှင့် အသင်းတော် လုပ်ငန်းဆောင်ရွက်မှုများကို ပြန်လည်စစ်ဆေးပါ။",
  overview: "အစီရင်ခံစာ အနှစ်ချုပ်",
  membership: "အသင်းဝင် အနှစ်ချုပ်",
  membershipDescription: "သင် ဝင်ရောက်ကြည့်ရှုခွင့်ရှိသည့် နယ်ပယ်အတွင်း လက်ရှိ အသင်းဝင် စာရင်းအင်းများ။",
  exportMembers: "အသင်းဝင် CSV ဖိုင် ထုတ်ယူရန်",
  loadingMembers: "အသင်းဝင် အစီရင်ခံစာ ရယူနေသည်",
  loadMembersError: "အသင်းဝင် အစီရင်ခံစာ ရယူ၍မရပါ။",
  retry: "ထပ်မံကြိုးစားရန်",
  totalMembers: "စုစုပေါင်း အသင်းဝင်များ",
  totalMembersDescription: "သင် ကြည့်ရှုခွင့်ရှိသည့် အသင်းဝင်အားလုံး",
  activeMembers: "အသက်ဝင်သော အသင်းဝင်များ",
  activeMembersDescription: "လက်ရှိ အသက်ဝင်သော အသင်းဝင် မှတ်တမ်းများ",
  inactiveMembers: "အသက်မဝင်သော အသင်းဝင်များ",
  inactiveMembersDescription: "လက်ရှိ အသက်မဝင်သော အသင်းဝင် မှတ်တမ်းများ",
  byZone: "ဇုန်အလိုက် အသင်းဝင်များ",
  byZoneDescription:
    "ကြည့်ရှုခွင့်ရှိသော ဇုန်များအလိုက် အသက်ဝင်နှင့် အသက်မဝင်သော အသင်းဝင် အရေအတွက်များ။",
  zone: "ဇုန်",
  total: "စုစုပေါင်း",
  active: "အသက်ဝင်",
  inactive: "အသက်မဝင်",
  noZones: "လက်ရှိ ဇုန်အလိုက် အသင်းဝင် အချက်အလက် မရှိသေးပါ။",
  noMembership: "လက်ရှိ အသင်းဝင် အစီရင်ခံစာ မရှိသေးပါ။",
  attendance: "တက်ရောက်မှု အနှစ်ချုပ်",
  attendanceDescription:
    "ရွေးချယ်ထားသော အစီရင်ခံစာ ကာလအတွင်း တက်ရောက်မှု မှတ်တမ်းများကို စစ်ဆေးပါ။",
  startDate: "စတင်ရက်စွဲ",
  endDate: "ပြီးဆုံးရက်စွဲ",
  applyDates: "ရက်စွဲ ကာလ သတ်မှတ်ရန်",
  clearDates: "ရက်စွဲများ ရှင်းရန်",
  exportAttendance: "တက်ရောက်မှု CSV ဖိုင် ထုတ်ယူရန်",
  invalidRange: "စတင်ရက်စွဲသည် ပြီးဆုံးရက်စွဲထက် နောက်မကျရပါ။",
  loadingAttendance: "တက်ရောက်မှု အစီရင်ခံစာ ရယူနေသည်",
  loadAttendanceError: "တက်ရောက်မှု အစီရင်ခံစာ ရယူ၍မရပါ။",
  reportingPeriod: "အစီရင်ခံစာ ကာလ -",
  allDates: "ရရှိနိုင်သော ရက်စွဲအားလုံး",
  untilPresent: "လက်ရှိအချိန်အထိ",
  attendanceRate: "တက်ရောက်မှု ရာခိုင်နှုန်း",
  attendanceRateDescription: "မှတ်တမ်းတင်ထားသော တက်ရောက်မှုများအနက် တက်ရောက်ခဲ့သည့် ရာခိုင်နှုန်း",
  sessions: "အစီအစဉ်များ",
  sessionsDescription: "ဤကာလအတွင်း တက်ရောက်မှု အစီအစဉ်များ",
  recordedMembers: "မှတ်တမ်းတင်ပြီး တက်ရောက်မှုများ",
  recordedMembersDescription:
    "အစီအစဉ်များအလိုက် တက်ရောက်နှင့် ပျက်ကွက် မှတ်တမ်းအရေအတွက် (အသင်းဝင်တစ်ဦးချင်းစီကို တစ်ကြိမ်သာ ရေတွက်ထားသော ဦးရေ မဟုတ်ပါ)",
  present: "တက်ရောက်",
  presentDescription: "တက်ရောက်သည်ဟု မှတ်တမ်းတင်ထားသော အသင်းဝင် တက်ရောက်မှုများ",
  absent: "ပျက်ကွက်",
  absentDescription: "ပျက်ကွက်သည်ဟု မှတ်တမ်းတင်ထားသော အသင်းဝင် တက်ရောက်မှုများ",
  visitors: "ဧည့်သည်များ",
  visitorsDescription: "တက်ရောက်မှု အစီအစဉ်များတွင် မှတ်တမ်းတင်ထားသော ဧည့်သည်များ",
  noAttendance: "လက်ရှိ တက်ရောက်မှု အစီရင်ခံစာ မရှိသေးပါ။",
  exportMembersError: "အသင်းဝင် အစီရင်ခံစာ ထုတ်ယူ၍မရပါ။",
  exportAttendanceError: "တက်ရောက်မှု အစီရင်ခံစာ ထုတ်ယူ၍မရပါ။",
  networkError: "ဆာဗာနှင့် ချိတ်ဆက်၍မရပါ။ အင်တာနက် ချိတ်ဆက်မှုကို စစ်ဆေးပါ။",
  authRequired: "ထပ်မံ ဝင်ရောက်ပါ။",
  accessDenied: "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ ကြည့်ရှုရန် ခွင့်ပြုချက် မရှိပါ။",
  rolesOnly:
    "သင်းအုပ်ဆရာများနှင့် ဇုန်ခေါင်းဆောင်များသာ လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများကို ကြည့်ရှုနိုင်ပါသည်။",
  serverRange: "ပြီးဆုံးရက်စွဲသည် စတင်ရက်စွဲထက် စော၍မရပါ။",
  invalidDate: "ရက်စွဲပုံစံ မမှန်ကန်ပါ။ YYYY-MM-DD ပုံစံ အသုံးပြုပါ။",
};

export const reportLabels = { en, my } satisfies Record<
  Language,
  Record<keyof typeof en, string>
>;
type ReportLabels = typeof en;
const knownErrors = [
  "networkError",
  "authRequired",
  "accessDenied",
  "rolesOnly",
  "serverRange",
  "invalidDate",
  "loadMembersError",
  "loadAttendanceError",
  "exportMembersError",
  "exportAttendanceError",
] as const satisfies readonly (keyof ReportLabels)[];

export function reportErrorMessage(
  error: unknown,
  fallback: string,
  language: Language,
): string {
  const l = reportLabels[language];
  if (!isAxiosError(error)) return fallback;
  if (!error.response) return l.networkError;
  if (error.response.status === 401) return l.authRequired;
  if (error.response.status === 403) return l.accessDenied;
  const message = getApiErrorMessage(error, "");
  const key = knownErrors.find((candidate) => en[candidate] === message);
  return key ? l[key] : fallback;
}

export function formatReportNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

// The API returns percentage points, not a fractional ratio. Preserve the
// existing one-decimal display precision; never alter the backend aggregate.
export function formatReportRate(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
}

// API dates are calendar dates rather than instants in the browser timezone.
export function formatReportDate(value: string, locale: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return value;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function useReportLabels() {
  const { language, locale } = useLanguage();
  return {
    l: reportLabels[language],
    locale,
    formatNumber: (value: number) => formatReportNumber(value, locale),
    errorMessage: (error: unknown, fallback: string) =>
      reportErrorMessage(error, fallback, language),
  };
}
