import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import type { Language } from "@/i18n/config";

const en = {
  title: "Correct closed-session attendance",
  description:
    "Correct an existing record only. A reason is required and the correction will be audited.",
  record: "Saved attendance record",
  chooseRecord: "Select a saved record",
  memberId: "Member ID",
  memberIdHint:
    "Records outside the current member search are identified by their original member ID.",
  current: "Current status",
  newStatus: "Corrected status",
  chooseStatus: "Select a different status",
  reason: "Correction reason",
  reasonHint: "Enter a reason of 1–500 characters.",
  save: "Apply correction",
  confirm: "Apply this audited correction to the selected attendance record?",
  saved: "Attendance correction saved.",
  failed: "Unable to correct attendance. Refresh the session and try again.",
  denied: "You do not have permission to correct this attendance record.",
  missing: "The attendance record is no longer available.",
  closedOnly: "Attendance session must be closed.",
  offline: "Unable to connect to the server. Please check your connection.",
};

const my: Record<keyof typeof en, string> = {
  title: "ပိတ်ထားသော အစီအစဉ်၏ တက်ရောက်မှု ပြင်ဆင်ရန်",
  description:
    "ရှိပြီးသား မှတ်တမ်းကိုသာ ပြင်ဆင်နိုင်ပါသည်။ အကြောင်းပြချက် လိုအပ်ပြီး ပြင်ဆင်မှုကို စစ်ဆေးမှတ်တမ်းတင်မည်။",
  record: "သိမ်းဆည်းထားသော တက်ရောက်မှုမှတ်တမ်း",
  chooseRecord: "သိမ်းဆည်းထားသော မှတ်တမ်းတစ်ခု ရွေးပါ",
  memberId: "အသင်းဝင် ID",
  memberIdHint:
    "လက်ရှိ ရှာဖွေမှုတွင် မပါဝင်သော အသင်းဝင်မှတ်တမ်းများကို မူလ အသင်းဝင် ID ဖြင့် ဖော်ပြထားပါသည်။",
  current: "လက်ရှိ အခြေအနေ",
  newStatus: "ပြင်ဆင်မည့် အခြေအနေ",
  chooseStatus: "မတူညီသော အခြေအနေတစ်ခု ရွေးပါ",
  reason: "ပြင်ဆင်ရသည့် အကြောင်းပြချက်",
  reasonHint: "စာလုံး ၁ မှ ၅၀၀ အတွင်း အကြောင်းပြချက် ထည့်ပါ။",
  save: "ပြင်ဆင်ချက် အတည်ပြုရန်",
  confirm: "ရွေးချယ်ထားသော တက်ရောက်မှုမှတ်တမ်းကို စစ်ဆေးမှတ်တမ်းဖြင့် ပြင်ဆင်မည်လား။",
  saved: "တက်ရောက်မှု ပြင်ဆင်ချက် သိမ်းဆည်းပြီးပါပြီ။",
  failed: "တက်ရောက်မှုကို ပြင်ဆင်၍မရပါ။ အစီအစဉ်ကို ပြန်လည်ရယူပြီး ထပ်ကြိုးစားပါ။",
  denied: "ဤတက်ရောက်မှုမှတ်တမ်းကို ပြင်ဆင်ရန် အခွင့်အရေး မရှိပါ။",
  missing: "တက်ရောက်မှုမှတ်တမ်းကို မရနိုင်တော့ပါ။",
  closedOnly: "တက်ရောက်မှုအစီအစဉ် ပိတ်ထားရမည်။",
  offline: "ဆာဗာသို့ ချိတ်ဆက်၍မရပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပါ။",
};

export const attendanceCorrectionLabels = { en, my };

export function correctionErrorMessage(
  error: unknown,
  language: Language,
): string {
  const labels = attendanceCorrectionLabels[language];
  if (!isAxiosError(error)) return labels.failed;
  if (!error.response) return labels.offline;
  if (error.response.status === 401 || error.response.status === 403)
    return labels.denied;
  if (error.response.status === 404) return labels.missing;
  if (getApiErrorMessage(error, "") === en.closedOnly) return labels.closedOnly;
  return labels.failed;
}
