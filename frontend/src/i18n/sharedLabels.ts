import { useContext } from "react";
import { isAxiosError } from "axios";
import { LanguageContext } from "./LanguageContext";
import { LANGUAGE_LOCALES, type Language } from "./config";

const en = {
  churchName: "Taunggyi City Church",
  communityManagement: "Community Management System",
  community: "Church Community",
  activities: "Church Activities",
  activitiesIntro:
    "Discover the activities, gatherings, and events taking place within the Taunggyi City Church community.",
  publishedActivities: "Published Activities",
  activitiesDescription:
    "Stay informed about our church activities and community events.",
  loadingActivities: "Loading activities",
  activitiesError: "Unable to load published activities.",
  noActivities: "No activities published yet",
  activitiesLater: "Please check back later for upcoming church activities.",
  readMore: "Read more",
  retry: "Try again",
  dateUnavailable: "Date not available",
  invalidActivity: "Invalid activity",
  invalidActivityId: "A valid activity ID was not provided.",
  returnActivities: "Return to activities",
  loadingActivity: "Loading activity",
  activityError: "Unable to load activity",
  activityUnavailable:
    "This activity may no longer be available or could not be retrieved.",
  backActivities: "Back to activities",
  activity: "Church Activity",
  publishedDate: "Published {date}",
  activityMedia: "Activity media",
  openAttachment: "Open attachment",
  allActivities: "View all activities",
  stayConnected: "Stay Connected",
  announcements: "Church Announcements",
  announcementsIntro:
    "Keep up to date with the latest news, notices, and important information from Taunggyi City Church.",
  latestAnnouncements: "Latest Announcements",
  announcementsDescription:
    "Browse our published church announcements and updates.",
  loadingAnnouncements: "Loading announcements",
  announcementsError: "Unable to load published announcements.",
  noAnnouncements: "No announcements published yet",
  announcementsLater: "Please check back later for church news and updates.",
  announcementCount: "{count} published announcements",
  announcementCountOne: "{count} published announcement",
  previous: "Previous",
  next: "Next",
  invalidAnnouncement: "Invalid announcement",
  invalidAnnouncementId: "A valid announcement ID was not provided.",
  returnAnnouncements: "Return to announcements",
  loadingAnnouncement: "Loading announcement",
  announcementError: "Unable to load announcement",
  announcementUnavailable:
    "This announcement may no longer be available or could not be retrieved.",
  backAnnouncements: "Back to announcements",
  announcement: "Church Announcement",
  announcementMedia: "Announcement attachments",
  allAnnouncements: "View all announcements",
  ourCommunity: "Our Community",
  communityDescription:
    "Discover the people and relationships that make up our church community.",
  churchEvents: "Church Events",
  eventsDescription:
    "Stay connected with church activities and community gatherings.",
  welcomeChurch: "Welcome to {churchName}",
  homeHeading: "A place to belong, grow in faith, and serve together.",
  homeDescription:
    "We invite you to discover our church community, learn about our activities, and connect with us.",
  churchInfoError: "Some church information is temporarily unavailable.",
  discoverChurch: "Discover Our Church",
  getInTouch: "Get in Touch",
  aboutChurch: "About Our Church",
  communityHeading: "Growing together as one community.",
  aboutDescription:
    "{churchName} welcomes you to learn more about our church, our community, and the opportunities to connect with one another.",
  faithService: "Faith. Fellowship. Service.",
  faithDescription:
    "United through community and a shared commitment to serving one another.",
  worship: "Worship",
  serviceTimes: "Service Times",
  explore: "Explore",
  exploreHeading: "Discover our church community",
  exploreDescription:
    "Find out more about the different aspects of church life.",
  learnMore: "Learn more",
  connectChurch: "Stay connected with our church",
  publishedInfo:
    "Visit our activities and announcements pages for published church information and upcoming events.",
  viewActivities: "View Activities",
  viewAnnouncements: "View Announcements",
  contact: "Contact",
  contactHeading: "We'd love to connect with you.",
  contactChurch: "Get in touch with {churchName}.",
  address: "Address:",
  phone: "Phone:",
  email: "Email:",
  website: "Website:",
  followUs: "Follow us",
  memberSignIn: "Member Sign In",
  faithFellowship: "Faith · Fellowship · Community",
  authHeading: "Serving our community through connection and care.",
  authDescription:
    "A central platform for managing church membership, attendance, community activities, and administration.",
  secureAccess: "Secure access for authorised church personnel",
  welcomeBack: "Welcome back",
  signInHeading: "Sign in to your account",
  signInDescription: "Enter your church account credentials to continue.",
  emailAddress: "Email address",
  enterEmail: "Enter your email",
  password: "Password",
  enterPassword: "Enter your password",
  hidePassword: "Hide password",
  showPassword: "Show password",
  signingIn: "Signing in...",
  signIn: "Sign in",
  restricted:
    "This system is restricted to authorised Taunggyi City Church personnel.",
  invalidEmail: "Please enter a valid email address.",
  passwordRequired: "Password is required.",
  loginError: "Unable to sign in. Please check your credentials.",
  securityVerification: "Security verification",
  securityUnavailable:
    "Security verification is temporarily unavailable. Please try again.",
  rateLimitExceeded: "Too many requests. Please wait before trying again.",
  networkError:
    "Unable to connect to the server. Please check your connection.",
  forbidden: "Access denied",
  forbiddenDescription: "You do not have permission to access this section.",
  returnDashboard: "Return to dashboard",
  notFound: "Page not found",
  notFoundDescription: "The page you requested does not exist.",
  loading: "Loading",
  loadingRoute: "Loading...",
  pageLoadError: "Unable to load this page. Please reload the page.",
  reloadPage: "Reload page",
  closeNavigation: "Close navigation menu",
};
const my: Record<keyof typeof en, string> = {
  churchName: "တောင်ကြီးမြို့အသင်းတော်",
  communityManagement: "အသင်းတော် စီမံခန့်ခွဲမှုစနစ်",
  community: "အသင်းတော် မိသားစု",
  activities: "အသင်းတော် လှုပ်ရှားမှုများ",
  activitiesIntro:
    "တောင်ကြီးမြို့အသင်းတော်၏ လှုပ်ရှားမှုများ၊ စုဝေးပွဲများနှင့် အစီအစဉ်များကို လေ့လာပါ။",
  publishedActivities: "ထုတ်ပြန်ထားသော လှုပ်ရှားမှုများ",
  activitiesDescription: "အသင်းတော် လှုပ်ရှားမှုများနှင့် အစီအစဉ်များကို သိရှိနိုင်ပါသည်။",
  loadingActivities: "လှုပ်ရှားမှုများကို ဖွင့်နေသည်",
  activitiesError: "ထုတ်ပြန်ထားသော လှုပ်ရှားမှုများကို ဖွင့်၍မရပါ။",
  noActivities: "လှုပ်ရှားမှုများ မထုတ်ပြန်ရသေးပါ",
  activitiesLater: "လာမည့် အသင်းတော် လှုပ်ရှားမှုများအတွက် နောက်မှ ပြန်လည်ကြည့်ရှုပါ။",
  readMore: "ဆက်လက်ဖတ်ရှုရန်",
  retry: "ထပ်မံကြိုးစားရန်",
  dateUnavailable: "ရက်စွဲ မရရှိနိုင်ပါ",
  invalidActivity: "မမှန်ကန်သော လှုပ်ရှားမှု",
  invalidActivityId: "မှန်ကန်သော လှုပ်ရှားမှု ID မပါဝင်ပါ။",
  returnActivities: "လှုပ်ရှားမှုများသို့ ပြန်ရန်",
  loadingActivity: "လှုပ်ရှားမှုကို ဖွင့်နေသည်",
  activityError: "လှုပ်ရှားမှုကို ဖွင့်၍မရပါ",
  activityUnavailable: "ဤလှုပ်ရှားမှုကို မရရှိနိုင်တော့ခြင်း သို့မဟုတ် ဖွင့်၍မရခြင်း ဖြစ်နိုင်ပါသည်။",
  backActivities: "လှုပ်ရှားမှုများသို့ ပြန်ရန်",
  activity: "အသင်းတော် လှုပ်ရှားမှု",
  publishedDate: "ထုတ်ပြန်သည့်ရက် {date}",
  activityMedia: "လှုပ်ရှားမှု ပူးတွဲဖိုင်များ",
  openAttachment: "ပူးတွဲဖိုင် ဖွင့်ရန်",
  allActivities: "လှုပ်ရှားမှုအားလုံး ကြည့်ရန်",
  stayConnected: "အဆက်အသွယ်မပြတ် ရှိနေပါ",
  announcements: "အသင်းတော် ကြေညာချက်များ",
  announcementsIntro:
    "တောင်ကြီးမြို့အသင်းတော်၏ နောက်ဆုံးရ သတင်းများ၊ ကြေညာချက်များနှင့် အရေးကြီးအချက်အလက်များကို သိရှိနိုင်ပါသည်။",
  latestAnnouncements: "နောက်ဆုံးရ ကြေညာချက်များ",
  announcementsDescription:
    "ထုတ်ပြန်ထားသော အသင်းတော် ကြေညာချက်များနှင့် သတင်းများကို ကြည့်ရှုပါ။",
  loadingAnnouncements: "ကြေညာချက်များကို ဖွင့်နေသည်",
  announcementsError: "ထုတ်ပြန်ထားသော ကြေညာချက်များကို ဖွင့်၍မရပါ။",
  noAnnouncements: "ကြေညာချက်များ မထုတ်ပြန်ရသေးပါ",
  announcementsLater: "အသင်းတော် သတင်းများအတွက် နောက်မှ ပြန်လည်ကြည့်ရှုပါ။",
  announcementCount: "ထုတ်ပြန်ထားသော ကြေညာချက် {count} ခု",
  announcementCountOne: "ထုတ်ပြန်ထားသော ကြေညာချက် {count} ခု",
  previous: "ယခင်",
  next: "နောက်တစ်ခု",
  invalidAnnouncement: "မမှန်ကန်သော ကြေညာချက်",
  invalidAnnouncementId: "မှန်ကန်သော ကြေညာချက် ID မပါဝင်ပါ။",
  returnAnnouncements: "ကြေညာချက်များသို့ ပြန်ရန်",
  loadingAnnouncement: "ကြေညာချက်ကို ဖွင့်နေသည်",
  announcementError: "ကြေညာချက်ကို ဖွင့်၍မရပါ",
  announcementUnavailable: "ဤကြေညာချက်ကို မရရှိနိုင်တော့ခြင်း သို့မဟုတ် ဖွင့်၍မရခြင်း ဖြစ်နိုင်ပါသည်။",
  backAnnouncements: "ကြေညာချက်များသို့ ပြန်ရန်",
  announcement: "အသင်းတော် ကြေညာချက်",
  announcementMedia: "ကြေညာချက် ပူးတွဲဖိုင်များ",
  allAnnouncements: "ကြေညာချက်အားလုံး ကြည့်ရန်",
  ourCommunity: "ကျွန်ုပ်တို့၏ အသင်းတော် မိသားစု",
  communityDescription: "အသင်းတော် မိသားစုဝင်များနှင့် အချင်းချင်း ဆက်ဆံရေးကို လေ့လာပါ။",
  churchEvents: "အသင်းတော် အစီအစဉ်များ",
  eventsDescription: "အသင်းတော် လှုပ်ရှားမှုများနှင့် စုဝေးပွဲများတွင် ပါဝင်ဆက်သွယ်ပါ။",
  welcomeChurch: "{churchName} မှ ကြိုဆိုပါသည်",
  homeHeading: "အတူတကွ ပါဝင်၍ ယုံကြည်ခြင်း၌ ကြီးထွားကာ အမှုတော်ဆောင်ရာ နေရာ။",
  homeDescription:
    "ကျွန်ုပ်တို့၏ အသင်းတော် မိသားစုနှင့် လှုပ်ရှားမှုများကို လေ့လာပြီး အတူတကွ ဆက်သွယ်ပါဝင်ရန် ဖိတ်ခေါ်ပါသည်။",
  churchInfoError: "အသင်းတော် အချက်အလက်အချို့ကို ယာယီ မရရှိနိုင်ပါ။",
  discoverChurch: "ကျွန်ုပ်တို့ အသင်းတော်ကို လေ့လာရန်",
  getInTouch: "ဆက်သွယ်ရန်",
  aboutChurch: "ကျွန်ုပ်တို့ အသင်းတော်အကြောင်း",
  communityHeading: "အသင်းတော် မိသားစုတစ်စုအဖြစ် အတူတကွ ကြီးထွားခြင်း။",
  aboutDescription:
    "{churchName} မှ အသင်းတော်အကြောင်း၊ မိသားစုဝင်များနှင့် အတူတကွ ပါဝင်နိုင်မည့် အခွင့်အလမ်းများကို လေ့လာရန် ကြိုဆိုပါသည်။",
  faithService: "ယုံကြည်ခြင်း။ မိတ်သဟာယ။ အမှုတော်ဆောင်ခြင်း။",
  faithDescription: "အသင်းတော် မိသားစုအဖြစ် တစ်ဦးကိုတစ်ဦး အစေခံရန် စည်းလုံးညီညွတ်ကြပါသည်။",
  worship: "ဝတ်ပြုကိုးကွယ်ခြင်း",
  serviceTimes: "ဝတ်ပြုအစီအစဉ် အချိန်များ",
  explore: "လေ့လာရန်",
  exploreHeading: "ကျွန်ုပ်တို့ အသင်းတော် မိသားစုကို လေ့လာပါ",
  exploreDescription: "အသင်းတော် အသက်တာ၏ ကဏ္ဍအမျိုးမျိုးကို ပိုမိုလေ့လာပါ။",
  learnMore: "ပိုမိုလေ့လာရန်",
  connectChurch: "ကျွန်ုပ်တို့ အသင်းတော်နှင့် ဆက်သွယ်ပါ",
  publishedInfo:
    "ထုတ်ပြန်ထားသော အချက်အလက်များနှင့် လာမည့် အစီအစဉ်များအတွက် လှုပ်ရှားမှုနှင့် ကြေညာချက် စာမျက်နှာများကို ကြည့်ရှုပါ။",
  viewActivities: "လှုပ်ရှားမှုများ ကြည့်ရန်",
  viewAnnouncements: "ကြေညာချက်များ ကြည့်ရန်",
  contact: "ဆက်သွယ်ရန်",
  contactHeading: "သင်နှင့် ဆက်သွယ်ရခြင်းကို ဝမ်းမြောက်ပါသည်။",
  contactChurch: "{churchName} နှင့် ဆက်သွယ်ပါ။",
  address: "လိပ်စာ -",
  phone: "ဖုန်း -",
  email: "အီးမေးလ် -",
  website: "ဝက်ဘ်ဆိုက် -",
  followUs: "ကျွန်ုပ်တို့ကို စောင့်ကြည့်ရန်",
  memberSignIn: "ဝန်ထမ်း အကောင့်ဝင်ရန်",
  faithFellowship: "ယုံကြည်ခြင်း · မိတ်သဟာယ · အသင်းတော် မိသားစု",
  authHeading: "ဆက်သွယ်မှုနှင့် ဂရုစိုက်မှုဖြင့် အသင်းတော် မိသားစုကို အစေခံခြင်း။",
  authDescription: "အသင်းဝင်များ၊ တက်ရောက်မှု၊ လှုပ်ရှားမှုနှင့် အုပ်ချုပ်ရေးကို စီမံရန် ဗဟိုစနစ်။",
  secureAccess: "ခွင့်ပြုထားသော အသင်းတော် ဝန်ထမ်းများအတွက် လုံခြုံသော ဝင်ရောက်ခွင့်",
  welcomeBack: "ပြန်လည် ကြိုဆိုပါသည်",
  signInHeading: "သင့်အကောင့်သို့ ဝင်ရောက်ပါ",
  signInDescription: "ဆက်လက်လုပ်ဆောင်ရန် အသင်းတော် အကောင့် အချက်အလက်များကို ဖြည့်ပါ။",
  emailAddress: "အီးမေးလ် လိပ်စာ",
  enterEmail: "အီးမေးလ် လိပ်စာ ထည့်ပါ",
  password: "စကားဝှက်",
  enterPassword: "စကားဝှက် ထည့်ပါ",
  hidePassword: "စကားဝှက် ဖျောက်ရန်",
  showPassword: "စကားဝှက် ပြရန်",
  signingIn: "ဝင်ရောက်နေသည်...",
  signIn: "ဝင်ရောက်ရန်",
  restricted: "ဤစနစ်ကို ခွင့်ပြုထားသော တောင်ကြီးမြို့အသင်းတော် ဝန်ထမ်းများသာ အသုံးပြုနိုင်ပါသည်။",
  invalidEmail: "မှန်ကန်သော အီးမေးလ် လိပ်စာ ထည့်ပါ။",
  passwordRequired: "စကားဝှက် လိုအပ်ပါသည်။",
  loginError: "ဝင်ရောက်၍မရပါ။ သင့်အကောင့် အချက်အလက်များကို စစ်ဆေးပါ။",
  securityVerification: "လုံခြုံရေး စစ်ဆေးမှု",
  securityUnavailable: "လုံခြုံရေး စစ်ဆေးမှု ယာယီ မရနိုင်ပါ။ ထပ်မံ ကြိုးစားပါ။",
  rateLimitExceeded: "တောင်းဆိုမှု များလွန်းပါသည်။ ခဏစောင့်ပြီး ထပ်မံ ကြိုးစားပါ။",
  networkError: "ဆာဗာနှင့် ချိတ်ဆက်၍မရပါ။ အင်တာနက် ချိတ်ဆက်မှုကို စစ်ဆေးပါ။",
  forbidden: "ဝင်ရောက်ခွင့် မရှိပါ",
  forbiddenDescription: "ဤကဏ္ဍသို့ ဝင်ရောက်ခွင့် မရှိပါ။",
  returnDashboard: "ပင်မထိန်းချုပ်မှု စာမျက်နှာသို့ ပြန်ရန်",
  notFound: "စာမျက်နှာ မတွေ့ပါ",
  notFoundDescription: "သင်တောင်းဆိုသော စာမျက်နှာ မရှိပါ။",
  loading: "ဖွင့်နေသည်",
  loadingRoute: "ဖွင့်နေသည်...",
  pageLoadError: "ဤစာမျက်နှာကို ဖွင့်၍မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပါ။",
  reloadPage: "စာမျက်နှာ ပြန်ဖွင့်ရန်",
  closeNavigation: "လမ်းညွှန် မီနူး ပိတ်ရန်",
};

export const sharedLabels = { en, my } satisfies Record<Language, typeof en>;
type Labels = typeof en;

// Standalone primitives retain English defaults without a provider; application
// routes use the already configured visitor/account language context.
export function useSharedLabels() {
  const context = useContext(LanguageContext);
  const language = context?.language ?? "en";
  return {
    labels: sharedLabels[language],
    locale: context?.locale ?? LANGUAGE_LOCALES[language],
  };
}

export function interpolateShared(
  template: string,
  key: string,
  value: string,
) {
  return template.replace(`{${key}}`, () => value);
}

export function formatPublicDate(
  value: string | null,
  locale: string,
  fallback: string,
) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// Do not echo arbitrary server details on anonymous pages or sign-in screens.
export function publicErrorMessage(
  error: unknown,
  labels: Labels,
  fallback: string,
) {
  if (isAxiosError(error)) {
    if (!error.response) return labels.networkError;
    if (error.response.status === 429) return labels.rateLimitExceeded;
    if (error.response.status === 503) return labels.securityUnavailable;
  }
  return fallback;
}

export function loginErrorMessage(error: unknown, labels: Labels) {
  return publicErrorMessage(error, labels, labels.loginError);
}

export function loginValidationMessage(
  message: string | undefined,
  labels: Labels,
) {
  if (!message) return undefined;
  if (message === en.invalidEmail) return labels.invalidEmail;
  if (message === en.passwordRequired) return labels.passwordRequired;
  return labels.loginError;
}
