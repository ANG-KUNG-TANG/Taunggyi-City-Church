import type { Language } from "@/i18n/config";

import type {
  MatrixAccess,
  PermissionCapability,
  PermissionGroup,
} from "@/permissions/permissionMatrix";

interface PermissionMatrixLabels {
  title: string;
  description: string;
  back: string;
  roleDefinitions: string;
  roleDefinitionsDescription: string;
  systemRole: string;
  nonSystemRole: string;
  noRoles: string;
  loading: string;
  loadError: string;
  retry: string;
  matrix: string;
  source: string;
  capability: string;
  public: string;
  legend: string;
  readOnly: string;
  policyNotice: string;
  scopeNotice: string;
  publicNotice: string;
  multipleRolesNotice: string;
  restricted: string;

  access: Record<MatrixAccess, string>;
  groups: Record<PermissionGroup, string>;
  capabilities: Record<PermissionCapability, string>;
}

export const permissionMatrixLabels = {
  en: {
    title: "Roles and Permission Matrix",

    description:
      "Review system role definitions and documented access permissions.",

    back: "Back to Administration",

    roleDefinitions: "System Role Definitions",

    roleDefinitionsDescription:
      "Existing staff roles retrieved from the server.",

    systemRole: "System role",

    nonSystemRole: "Not marked as a system role",

    noRoles: "No role definitions found.",

    loading: "Loading role definitions...",

    loadError: "Unable to load role definitions.",

    retry: "Try again",

    matrix: "Documented Permission Matrix",

    source:
      "Source: Updated OOAD System Design, Section 5 — Roles and Permission Model.",

    capability: "Capability",

    public: "Public",

    legend: "Permission Legend",

    readOnly: "Read only",

    policyNotice:
      "This matrix describes the documented permission policy. It does not grant permissions or confirm that every capability has been implemented.",

    scopeNotice:
      "Unspecified and non-implied permissions do not grant access. Zone Leaders are restricted to their assigned zones. Actual authorization is enforced by the backend.",

    publicNotice:
      "Public represents an access category, not an assignable staff role.",

    multipleRolesNotice:
      "Permissions are shown for individual roles. Accounts with multiple active roles may receive access through another assigned role, subject to backend authorization.",

    restricted: "Administrator access is required.",

    access: {
      allowed: "Allowed",
      denied: "Denied",
      assigned_zone: "Assigned zone",
      all_zones: "All zones",
      church_wide: "Church-wide",
      church_wide_or_zone: "Church-wide / zone",
      not_implied: "Not implied",
      not_specified: "Not explicitly specified",
      scope_unchanged: "Existing scope not expanded",
    },

    groups: {
      public_information: "Public Information",
      members_and_zones: "Members and Zones",
      attendance: "Attendance Management",
      content: "Content Management",
      administration: "System Administration",
      finance: "Financial Management",
      audit: "General Audit",
    },

    capabilities: {
      view_published_information: "View published public information",

      view_members: "View member records",

      create_edit_members: "Create / edit members",

      transfer_members: "Transfer members between zones",

      manage_zones_assignments: "Manage zones / assignments",

      create_zone_attendance_session: "Create zone attendance session",

      create_church_wide_attendance_session:
        "Create church-wide attendance session",

      record_member_attendance: "Record member attendance",

      record_visitor_counts: "Record visitor counts",

      view_attendance_reports: "View attendance reports",

      publish_activities_announcements: "Publish activities / announcements",

      manage_staff: "Manage staff accounts",

      manage_roles_permissions: "Manage roles / permissions",

      system_configuration: "System configuration",

      create_edit_donations: "Create / edit donations",

      create_edit_daily_fund_records: "Create / edit daily fund records",

      authorize_reject_financial_records:
        "Authorize / reject financial records",

      view_financial_dashboards_reports: "View financial dashboards / reports",

      review_financial_audit_history: "Review financial audit history",

      view_general_audit_logs: "View general audit logs",
    },
  },

  my: {
    title: "တာဝန်များနှင့် လုပ်ပိုင်ခွင့်ဇယား",

    description: "စနစ်အတွင်းရှိ တာဝန်များနှင့် သတ်မှတ်ထားသော လုပ်ပိုင်ခွင့်များကို ကြည့်ရှုရန်။",

    back: "စနစ်စီမံခန့်ခွဲမှုသို့ ပြန်သွားရန်",

    roleDefinitions: "စနစ်တာဝန်များ",

    roleDefinitionsDescription: "ဆာဗာမှ ရယူထားသော ဝန်ထမ်းတာဝန်များ။",

    systemRole: "စနစ်သတ်မှတ်ထားသော တာဝန်",

    nonSystemRole: "စနစ်တာဝန်အဖြစ် သတ်မှတ်မထားပါ",

    noRoles: "သတ်မှတ်ထားသော တာဝန်များ မတွေ့ရှိပါ။",

    loading: "တာဝန်အချက်အလက်များ ရယူနေပါသည်...",

    loadError: "တာဝန်အချက်အလက်များ ရယူ၍မရပါ။",

    retry: "ထပ်မံကြိုးစားရန်",

    matrix: "သတ်မှတ်ထားသော လုပ်ပိုင်ခွင့်ဇယား",

    source: "ကိုးကားချက် - ပြင်ဆင်ထားသော OOAD စနစ်ဒီဇိုင်း၊ အပိုင်း ၅။",

    capability: "လုပ်ဆောင်နိုင်သည့် အခွင့်အရေး",

    public: "အများပြည်သူ",

    legend: "လုပ်ပိုင်ခွင့် သင်္ကေတများ",

    readOnly: "ကြည့်ရှုရန်သာ",

    policyNotice:
      "ဤဇယားသည် စာတမ်းတွင် သတ်မှတ်ထားသော လုပ်ပိုင်ခွင့်မူဝါဒကို ဖော်ပြခြင်းသာဖြစ်ပါသည်။ လုပ်ပိုင်ခွင့်အသစ်များ ပေးအပ်ခြင်း သို့မဟုတ် လုပ်ဆောင်ချက်အားလုံး အကောင်အထည်ဖော်ပြီးဖြစ်ကြောင်း အတည်ပြုခြင်း မဟုတ်ပါ။",

    scopeNotice:
      "အတိအကျသတ်မှတ်မထားသော လုပ်ပိုင်ခွင့်များကို ခွင့်ပြုထားသည်ဟု မယူဆရပါ။ ဇုန်ခေါင်းဆောင်များသည် မိမိတို့တာဝန်ယူထားသော ဇုန်အတွင်းသာ လုပ်ဆောင်နိုင်ပါသည်။ ဆာဗာဘက်မှ လုပ်ပိုင်ခွင့်များကို စစ်ဆေးထိန်းချုပ်ပါသည်။",

    publicNotice:
      "အများပြည်သူသည် ဝင်ရောက်ကြည့်ရှုနိုင်သည့် အမျိုးအစားဖြစ်ပြီး ဝန်ထမ်းအား သတ်မှတ်ပေးနိုင်သော တာဝန်မဟုတ်ပါ။",

    multipleRolesNotice:
      "ဤလုပ်ပိုင်ခွင့်များကို တာဝန်တစ်ခုချင်းအလိုက် ဖော်ပြထားပါသည်။ တာဝန်များစွာရှိသော အကောင့်များသည် ဆာဗာ၏ ခွင့်ပြုချက်စစ်ဆေးမှုအရ အခြားတာဝန်မှ လုပ်ပိုင်ခွင့်များ ရရှိနိုင်ပါသည်။",

    restricted: "စနစ်စီမံခန့်ခွဲသူ၏ လုပ်ပိုင်ခွင့် လိုအပ်ပါသည်။",

    access: {
      allowed: "ခွင့်ပြုသည်",
      denied: "ခွင့်မပြုပါ",
      assigned_zone: "တာဝန်ယူထားသော ဇုန်",
      all_zones: "ဇုန်အားလုံး",
      church_wide: "အသင်းတော်တစ်ခုလုံး",
      church_wide_or_zone: "အသင်းတော်တစ်ခုလုံး / ဇုန်",
      not_implied: "အလိုအလျောက် ခွင့်မပြုပါ",
      not_specified: "အတိအကျ သတ်မှတ်မထားပါ",
      scope_unchanged: "မူလလုပ်ပိုင်ခွင့် မတိုးချဲ့ပါ",
    },

    groups: {
      public_information: "အများပြည်သူဆိုင်ရာ အချက်အလက်",
      members_and_zones: "အသင်းသားများနှင့် ဇုန်များ",
      attendance: "တက်ရောက်မှု စီမံခန့်ခွဲခြင်း",
      content: "အကြောင်းအရာ စီမံခန့်ခွဲခြင်း",
      administration: "စနစ်စီမံခန့်ခွဲမှု",
      finance: "ဘဏ္ဍာရေး စီမံခန့်ခွဲမှု",
      audit: "အထွေထွေ စစ်ဆေးမှတ်တမ်းများ",
    },

    capabilities: {
      view_published_information:
        "ထုတ်ပြန်ထားသော အများပြည်သူဆိုင်ရာ အချက်အလက်များ ကြည့်ရှုခြင်း",

      view_members: "အသင်းသား မှတ်တမ်းများ ကြည့်ရှုခြင်း",

      create_edit_members: "အသင်းသား မှတ်တမ်းများ ထည့်သွင်းခြင်း / ပြင်ဆင်ခြင်း",

      transfer_members: "အသင်းသားများကို ဇုန်အချင်းချင်း ပြောင်းရွှေ့ခြင်း",

      manage_zones_assignments: "ဇုန်များနှင့် တာဝန်ပေးအပ်မှုများ စီမံခြင်း",

      create_zone_attendance_session: "ဇုန်တက်ရောက်မှု အစီအစဉ် ဖန်တီးခြင်း",

      create_church_wide_attendance_session:
        "အသင်းတော်တစ်ခုလုံး၏ တက်ရောက်မှု အစီအစဉ် ဖန်တီးခြင်း",

      record_member_attendance: "အသင်းသား တက်ရောက်မှု မှတ်တမ်းတင်ခြင်း",

      record_visitor_counts: "ဧည့်သည် အရေအတွက် မှတ်တမ်းတင်ခြင်း",

      view_attendance_reports: "တက်ရောက်မှု အစီရင်ခံစာများ ကြည့်ရှုခြင်း",

      publish_activities_announcements: "လှုပ်ရှားမှုများနှင့် ကြေညာချက်များ ထုတ်ပြန်ခြင်း",

      manage_staff: "ဝန်ထမ်းအကောင့်များ စီမံခြင်း",

      manage_roles_permissions: "တာဝန်များနှင့် လုပ်ပိုင်ခွင့်များ စီမံခြင်း",

      system_configuration: "စနစ်ဆိုင်ရာ သတ်မှတ်ချက်များ",

      create_edit_donations: "အလှူငွေ မှတ်တမ်းများ ထည့်သွင်းခြင်း / ပြင်ဆင်ခြင်း",

      create_edit_daily_fund_records:
        "နေ့စဉ်ရန်ပုံငွေ မှတ်တမ်းများ ထည့်သွင်းခြင်း / ပြင်ဆင်ခြင်း",

      authorize_reject_financial_records:
        "ဘဏ္ဍာရေးမှတ်တမ်းများ အတည်ပြုခြင်း / ပယ်ချခြင်း",

      view_financial_dashboards_reports:
        "ဘဏ္ဍာရေး အနှစ်ချုပ်နှင့် အစီရင်ခံစာများ ကြည့်ရှုခြင်း",

      review_financial_audit_history: "ဘဏ္ဍာရေး စစ်ဆေးမှတ်တမ်းများ ပြန်လည်ကြည့်ရှုခြင်း",

      view_general_audit_logs: "အထွေထွေ စစ်ဆေးမှတ်တမ်းများ ကြည့်ရှုခြင်း",
    },
  },
} satisfies Record<Language, PermissionMatrixLabels>;
