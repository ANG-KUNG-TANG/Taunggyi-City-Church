import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import type { Language } from "@/i18n/config";

const en = {
  title: "Correct closed-session visitor count",
  description:
    "Correct the existing visitor count only. A reason is required and the correction will be audited.",
  current: "Saved visitor count",
  count: "Corrected visitor count",
  countHint: "Enter a different whole number from 0 to 2,147,483,647.",
  reason: "Visitor correction reason",
  reasonHint: "Enter a reason of 1–500 characters.",
  save: "Apply visitor count correction",
  confirm: "Apply this audited correction to the saved visitor count?",
  saved: "Visitor count correction saved.",
  failed:
    "Unable to correct the visitor count. Refresh the session and try again.",
  denied: "You do not have permission to correct this visitor count.",
  missing: "The visitor count record is no longer available.",
  closedOnly: "Attendance session must be closed.",
  offline: "Unable to connect to the server. Please check your connection.",
};
const my: Record<keyof typeof en, string> = {
  title: "ပိတ်ထားသော အစီအစဉ်၏ ဧည့်သည်အရေအတွက် ပြင်ဆင်ရန်",
  description:
    "ရှိပြီးသား ဧည့်သည်အရေအတွက်ကိုသာ ပြင်ဆင်နိုင်ပါသည်။ အကြောင်းပြချက် လိုအပ်ပြီး ပြင်ဆင်မှုကို စစ်ဆေးမှတ်တမ်းတင်မည်။",
  current: "သိမ်းဆည်းထားသော ဧည့်သည်အရေအတွက်",
  count: "ပြင်ဆင်မည့် ဧည့်သည်အရေအတွက်",
  countHint: "၀ မှ ၂,၁၄၇,၄၈၃,၆၄၇ အတွင်း မတူညီသော ကိန်းပြည့်တစ်ခု ထည့်ပါ။",
  reason: "ဧည့်သည်အရေအတွက် ပြင်ဆင်ရသည့် အကြောင်းပြချက်",
  reasonHint: "စာလုံး ၁ မှ ၅၀၀ အတွင်း အကြောင်းပြချက် ထည့်ပါ။",
  save: "ဧည့်သည်အရေအတွက် ပြင်ဆင်ချက် အတည်ပြုရန်",
  confirm: "သိမ်းဆည်းထားသော ဧည့်သည်အရေအတွက်ကို စစ်ဆေးမှတ်တမ်းဖြင့် ပြင်ဆင်မည်လား။",
  saved: "ဧည့်သည်အရေအတွက် ပြင်ဆင်ချက် သိမ်းဆည်းပြီးပါပြီ။",
  failed: "ဧည့်သည်အရေအတွက်ကို ပြင်ဆင်၍မရပါ။ အစီအစဉ်ကို ပြန်လည်ရယူပြီး ထပ်ကြိုးစားပါ။",
  denied: "ဤဧည့်သည်အရေအတွက်ကို ပြင်ဆင်ရန် အခွင့်အရေး မရှိပါ။",
  missing: "ဧည့်သည်အရေအတွက်မှတ်တမ်းကို မရနိုင်တော့ပါ။",
  closedOnly: "တက်ရောက်မှုအစီအစဉ် ပိတ်ထားရမည်။",
  offline: "ဆာဗာသို့ ချိတ်ဆက်၍မရပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပါ။",
};
export const visitorCorrectionLabels = { en, my };

export function visitorCorrectionErrorMessage(
  error: unknown,
  language: Language,
): string {
  const l = visitorCorrectionLabels[language];
  if (!isAxiosError(error)) return l.failed;
  if (!error.response) return l.offline;
  if ([401, 403].includes(error.response.status)) return l.denied;
  if (error.response.status === 404) return l.missing;
  const message = getApiErrorMessage(error, "");
  if (message === en.closedOnly) return l.closedOnly;
  if (message === "Visitor count record does not exist.") return l.missing;
  return l.failed;
}
