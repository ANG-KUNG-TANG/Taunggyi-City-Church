import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/api/errorHandler";
import { operationalErrorMessage } from "@/i18n/operationalLabels";
import { useLanguage } from "@/i18n/useLanguage";
import type { Language } from "@/i18n/config";

const en = {
  invalidContent: "Please check the entered content.",
  activityManagement: "Activity Management",
  activityDescription: "Create, edit, publish, and archive church activities.",
  activities: "Activities",
  activityCount: "{count} activities found",
  manageActivities: "Manage church activities",
  createActivity: "Create activity",
  createActivityError: "Unable to create activity.",
  updateActivityError: "Unable to update activity.",
  loadingActivities: "Loading activities",
  loadActivitiesError: "Unable to load activities.",
  noActivities: "No activities found",
  firstActivity: "Create your first activity to get started.",
  announcementManagement: "Announcement Management",
  announcementDescription:
    "Create, edit, publish, and archive church announcements.",
  announcements: "Announcements",
  announcementCount: "{count} announcements found",
  manageAnnouncements: "Manage church announcements",
  createAnnouncement: "Create announcement",
  createAnnouncementError: "Unable to create announcement.",
  updateAnnouncementError: "Unable to update announcement.",
  loadingAnnouncements: "Loading announcements",
  loadAnnouncementsError: "Unable to load announcements.",
  noAnnouncements: "No announcements found",
  firstAnnouncement: "Create your first announcement to get started.",
  announcementPage: "Page {page} of {total} · {count} announcements",
  previous: "Previous",
  next: "Next",
  createDraft: "Create draft",
  saveChanges: "Save changes",
  retry: "Try again",
  actionError: "Unable to complete the requested action.",
  title: "Title",
  status: "Status",
  updated: "Updated",
  actions: "Actions",
  edit: "Edit",
  publish: "Publish",
  archive: "Archive",
  draft: "Draft",
  published: "Published",
  archived: "Archived",
  publishConfirm: 'Publish "{title}"?',
  archiveConfirm: 'Archive "{title}"?',
  contentInfo: "Content information",
  contentDescription:
    "Provide a clear title and the content you want to share.",
  enterTitle: "Enter a title",
  body: "Body",
  enterBody: "Write your content here...",
  cancel: "Cancel",
  titleRequired: "Title is required.",
  titleTooLong: "Title cannot exceed 200 characters.",
  bodyRequired: "Content is required.",
  attachments: "Content attachments",
  attachmentDescription: "Add images, videos or PDF documents to this content.",
  chooseFile: "Choose attachment file",
  fileLimits:
    "Images: {image} MB maximum. Videos: {video} MB maximum. PDFs: {document} MB maximum.",
  loadingAttachments: "Loading attachments...",
  loadAttachmentsError: "Attachments could not be loaded.",
  retryAttachments: "Retry",
  noAttachments: "No attachments have been added.",
  delete: "Delete",
  unsupportedFile: "Unsupported file. Select an image, MP4/WebM video or PDF.",
  emptyFile: "The selected file is empty.",
  imageTooLarge: "This image file exceeds the permitted size limit.",
  videoTooLarge: "This video file exceeds the permitted size limit.",
  documentTooLarge: "This document file exceeds the permitted size limit.",
  uploadError: "The file could not be uploaded. Please try again.",
  deleteError: "The attachment could not be deleted. Please try again.",
  openError: "The attachment could not be opened. Please try again.",
  deleteConfirm: "Are you sure you want to delete this attachment?",
  image: "Image",
  video: "Video",
  document: "Document",
  unknownCategory: "Unknown file type",
  serverTitleLength: "Title must not exceed 200 characters.",
  serverBodyRequired: "Body is required.",
  serverActivityBody: "Activity body is required.",
  archiveActivityEdit: "Archived activities cannot be edited.",
  archiveActivityPublish: "Archived activities cannot be published.",
  activityAlreadyPublished: "This activity is already published.",
  activityAlreadyArchived: "This activity is already archived.",
  archiveAnnouncementEdit: "Archived announcements cannot be edited.",
  archiveAnnouncementPublish: "Archived announcements cannot be published.",
  announcementAlreadyPublished: "This announcement is already published.",
  announcementAlreadyArchived: "This announcement is already archived.",
  mediaDraftOnly: "Media can only be modified while content is a draft.",
};

const my = {
  invalidContent: "ထည့်သွင်းထားသော အကြောင်းအရာကို စစ်ဆေးပါ။",
  activityManagement: "လှုပ်ရှားမှု စီမံခန့်ခွဲခြင်း",
  activityDescription: "အသင်းတော်လှုပ်ရှားမှုများကို ဖန်တီး၊ ပြင်ဆင်၊ ထုတ်ပြန်၍ သိမ်းဆည်းပါ။",
  activities: "လှုပ်ရှားမှုများ",
  activityCount: "လှုပ်ရှားမှု {count} ခု တွေ့ရှိသည်",
  manageActivities: "အသင်းတော်လှုပ်ရှားမှုများ စီမံရန်",
  createActivity: "လှုပ်ရှားမှု ဖန်တီးရန်",
  createActivityError: "လှုပ်ရှားမှု ဖန်တီး၍မရပါ။",
  updateActivityError: "လှုပ်ရှားမှု ပြင်ဆင်၍မရပါ။",
  loadingActivities: "လှုပ်ရှားမှုများ ရယူနေသည်",
  loadActivitiesError: "လှုပ်ရှားမှုများ ရယူ၍မရပါ။",
  noActivities: "လှုပ်ရှားမှု မတွေ့ရှိပါ",
  firstActivity: "စတင်ရန် ပထမဆုံးလှုပ်ရှားမှု ဖန်တီးပါ။",
  announcementManagement: "ကြေညာချက် စီမံခန့်ခွဲခြင်း",
  announcementDescription: "အသင်းတော်ကြေညာချက်များကို ဖန်တီး၊ ပြင်ဆင်၊ ထုတ်ပြန်၍ သိမ်းဆည်းပါ။",
  announcements: "ကြေညာချက်များ",
  announcementCount: "ကြေညာချက် {count} ခု တွေ့ရှိသည်",
  manageAnnouncements: "အသင်းတော်ကြေညာချက်များ စီမံရန်",
  createAnnouncement: "ကြေညာချက် ဖန်တီးရန်",
  createAnnouncementError: "ကြေညာချက် ဖန်တီး၍မရပါ။",
  updateAnnouncementError: "ကြေညာချက် ပြင်ဆင်၍မရပါ။",
  loadingAnnouncements: "ကြေညာချက်များ ရယူနေသည်",
  loadAnnouncementsError: "ကြေညာချက်များ ရယူ၍မရပါ။",
  noAnnouncements: "ကြေညာချက် မတွေ့ရှိပါ",
  firstAnnouncement: "စတင်ရန် ပထမဆုံးကြေညာချက် ဖန်တီးပါ။",
  announcementPage: "စာမျက်နှာ {page} / {total} · ကြေညာချက် {count} ခု",
  previous: "ယခင်",
  next: "နောက်တစ်ခု",
  createDraft: "မူကြမ်း ဖန်တီးရန်",
  saveChanges: "ပြောင်းလဲချက်များ သိမ်းဆည်းရန်",
  retry: "ထပ်မံကြိုးစားရန်",
  actionError: "တောင်းဆိုထားသော လုပ်ဆောင်ချက်ကို ပြီးမြောက်အောင် ဆောင်ရွက်၍မရပါ။",
  title: "ခေါင်းစဉ်",
  status: "အခြေအနေ",
  updated: "ပြင်ဆင်ခဲ့သည့်ရက်",
  actions: "လုပ်ဆောင်ချက်များ",
  edit: "ပြင်ဆင်ရန်",
  publish: "ထုတ်ပြန်ရန်",
  archive: "မှတ်တမ်းအဖြစ် သိမ်းဆည်းရန်",
  draft: "မူကြမ်း",
  published: "ထုတ်ပြန်ပြီး",
  archived: "မှတ်တမ်းအဖြစ် သိမ်းဆည်းပြီး",
  publishConfirm: '"{title}" ကို ထုတ်ပြန်မည်လား။',
  archiveConfirm: '"{title}" ကို မှတ်တမ်းအဖြစ် သိမ်းဆည်းမည်လား။',
  contentInfo: "အကြောင်းအရာ အချက်အလက်",
  contentDescription: "ရှင်းလင်းသော ခေါင်းစဉ်နှင့် မျှဝေလိုသည့် အကြောင်းအရာကို ထည့်သွင်းပါ။",
  enterTitle: "ခေါင်းစဉ် ထည့်သွင်းပါ",
  body: "အကြောင်းအရာ",
  enterBody: "အကြောင်းအရာကို ဤနေရာတွင် ရေးသားပါ...",
  cancel: "ပယ်ဖျက်ရန်",
  titleRequired: "ခေါင်းစဉ် လိုအပ်ပါသည်။",
  titleTooLong: "ခေါင်းစဉ်သည် အက္ခရာ ၂၀၀ ထက် မပိုရပါ။",
  bodyRequired: "အကြောင်းအရာ လိုအပ်ပါသည်။",
  attachments: "ပူးတွဲဖိုင်များ",
  attachmentDescription:
    "ဤအကြောင်းအရာတွင် ပုံများ၊ ဗီဒီယိုများ သို့မဟုတ် PDF စာရွက်စာတမ်းများ ထည့်သွင်းပါ။",
  chooseFile: "ပူးတွဲဖိုင် ရွေးချယ်ရန်",
  fileLimits:
    "ပုံများ: အများဆုံး {image} MB။ ဗီဒီယိုများ: အများဆုံး {video} MB။ PDF များ: အများဆုံး {document} MB။",
  loadingAttachments: "ပူးတွဲဖိုင်များ ရယူနေသည်...",
  loadAttachmentsError: "ပူးတွဲဖိုင်များ ရယူ၍မရပါ။",
  retryAttachments: "ထပ်မံကြိုးစားရန်",
  noAttachments: "ပူးတွဲဖိုင် မထည့်ရသေးပါ။",
  delete: "ဖျက်ရန်",
  unsupportedFile:
    "မပံ့ပိုးသော ဖိုင်အမျိုးအစား ဖြစ်ပါသည်။ ပုံ၊ MP4/WebM ဗီဒီယို သို့မဟုတ် PDF ရွေးချယ်ပါ။",
  emptyFile: "ရွေးချယ်ထားသော ဖိုင်တွင် အကြောင်းအရာ မရှိပါ။",
  imageTooLarge: "ပုံဖိုင်သည် ခွင့်ပြုထားသော အရွယ်အစားထက် ကျော်လွန်နေပါသည်။",
  videoTooLarge: "ဗီဒီယိုဖိုင်သည် ခွင့်ပြုထားသော အရွယ်အစားထက် ကျော်လွန်နေပါသည်။",
  documentTooLarge: "စာရွက်စာတမ်းဖိုင်သည် ခွင့်ပြုထားသော အရွယ်အစားထက် ကျော်လွန်နေပါသည်။",
  uploadError: "ဖိုင် တင်၍မရပါ။ ထပ်မံကြိုးစားပါ။",
  deleteError: "ပူးတွဲဖိုင် ဖျက်၍မရပါ။ ထပ်မံကြိုးစားပါ။",
  openError: "ပူးတွဲဖိုင် ဖွင့်၍မရပါ။ ထပ်မံကြိုးစားပါ။",
  deleteConfirm: "ဤပူးတွဲဖိုင်ကို ဖျက်ရန် သေချာပါသလား။",
  image: "ပုံ",
  video: "ဗီဒီယို",
  document: "စာရွက်စာတမ်း",
  unknownCategory: "မသိသော ဖိုင်အမျိုးအစား",
  serverTitleLength: "ခေါင်းစဉ်သည် အက္ခရာ ၂၀၀ ထက် မပိုရပါ။",
  serverBodyRequired: "အကြောင်းအရာ လိုအပ်ပါသည်။",
  serverActivityBody: "လှုပ်ရှားမှု အကြောင်းအရာ လိုအပ်ပါသည်။",
  archiveActivityEdit: "မှတ်တမ်းအဖြစ် သိမ်းဆည်းထားသော လှုပ်ရှားမှုများကို ပြင်ဆင်၍မရပါ။",
  archiveActivityPublish: "မှတ်တမ်းအဖြစ် သိမ်းဆည်းထားသော လှုပ်ရှားမှုများကို ထုတ်ပြန်၍မရပါ။",
  activityAlreadyPublished: "ဤလှုပ်ရှားမှုကို ထုတ်ပြန်ပြီးဖြစ်ပါသည်။",
  activityAlreadyArchived: "ဤလှုပ်ရှားမှုကို မှတ်တမ်းအဖြစ် သိမ်းဆည်းပြီးဖြစ်ပါသည်။",
  archiveAnnouncementEdit: "မှတ်တမ်းအဖြစ် သိမ်းဆည်းထားသော ကြေညာချက်များကို ပြင်ဆင်၍မရပါ။",
  archiveAnnouncementPublish:
    "မှတ်တမ်းအဖြစ် သိမ်းဆည်းထားသော ကြေညာချက်များကို ထုတ်ပြန်၍မရပါ။",
  announcementAlreadyPublished: "ဤကြေညာချက်ကို ထုတ်ပြန်ပြီးဖြစ်ပါသည်။",
  announcementAlreadyArchived: "ဤကြေညာချက်ကို မှတ်တမ်းအဖြစ် သိမ်းဆည်းပြီးဖြစ်ပါသည်။",
  mediaDraftOnly: "အကြောင်းအရာ မူကြမ်းဖြစ်နေချိန်တွင်သာ ပူးတွဲဖိုင်များကို ပြင်ဆင်နိုင်ပါသည်။",
};

export const contentLabels = { en, my } satisfies Record<
  Language,
  Record<keyof typeof en, string>
>;
export type ContentLabels = typeof en;
export type MediaErrorKey =
  | "unsupportedFile"
  | "emptyFile"
  | "imageTooLarge"
  | "videoTooLarge"
  | "documentTooLarge"
  | "uploadError"
  | "deleteError"
  | "openError";
const messageKeys = new Map(
  Object.entries(en).map(([key, message]) => [
    message,
    key as keyof ContentLabels,
  ]),
);

export function contentValidationMessage(
  message: string | undefined,
  language: Language,
): string | undefined {
  if (!message) return undefined;
  const key = messageKeys.get(message);
  return key
    ? contentLabels[language][key]
    : language === "en"
      ? message
      : my.invalidContent;
}

export function contentErrorMessage(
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

export function contentStatusLabel(status: string, l: ContentLabels): string {
  switch (status) {
    case "DRAFT":
      return l.draft;
    case "PUBLISHED":
      return l.published;
    case "ARCHIVED":
      return l.archived;
    default:
      return status;
  }
}

export function contentCategoryLabel(
  category: string,
  l: ContentLabels,
): string {
  switch (category) {
    case "IMAGE":
      return l.image;
    case "VIDEO":
      return l.video;
    case "DOCUMENT":
      return l.document;
    default:
      return l.unknownCategory;
  }
}

export function formatContentDate(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatContentFileSize(bytes: number, locale: string): string {
  const mb = bytes >= 1024 * 1024;
  const digits = mb ? 2 : 1;
  const value = bytes / (mb ? 1024 * 1024 : 1024);
  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)} ${mb ? "MB" : "KB"}`;
}

export function formatContentMessage(
  template: string,
  values: Record<string, string | number>,
  locale: string,
): string {
  const formatter = new Intl.NumberFormat(locale, { useGrouping: false });
  return template.replace(/\{(\w+)\}/g, (token, key: string) => {
    if (!Object.hasOwn(values, key)) return token;
    const value = values[key];
    return typeof value === "number" ? formatter.format(value) : value;
  });
}

export function useContentLabels() {
  const { language, locale } = useLanguage();
  return {
    l: contentLabels[language],
    locale,
    errorMessage: (error: unknown, fallback: string) =>
      contentErrorMessage(error, fallback, language),
    validationMessage: (message: string | undefined) =>
      contentValidationMessage(message, language),
    formatMessage: (
      template: string,
      values: Record<string, string | number>,
    ) => formatContentMessage(template, values, locale),
  };
}
