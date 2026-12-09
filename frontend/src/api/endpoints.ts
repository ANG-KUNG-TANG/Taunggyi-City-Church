export const API_ENDPOINTS = {
  churchInfo: {
    public: "/public/church-info",
  },
  auth: {
    csrf: "/auth/csrf/",
    login: "/auth/login/",
    refresh: "/auth/refresh/",
    logout: "/auth/logout/",
    cookieLogout: "/auth/logout/cookie/",
    preferences: "/auth/preferences/",
  },
  members: {
    list: "/members/",
    detail: (id: string) => `/members/${id}/`,
    transfer: (id: string) => `/members/${id}/transfer/`,
  },
  zones: {
    list: "/zones/",
    detail: (id: string) => `/zones/${id}/`,
    deactivate: (id: string) => `/zones/${id}/deactivate/`,
    leaders: (zoneId: string) => `/zones/${zoneId}/leaders/`,
    endLeaderAssignment: (zoneId: string, assignmentId: string) =>
      `/zones/${zoneId}/leaders/${assignmentId}/end/`,
  },
  zoneLeaders: {
    eligible: "/zone-leaders/eligible/",
  },
  activities: {
    publicList: "/public/activities/",
    publicDetail: (id: string) => `/public/activities/${id}/`,
    managementList: "/activities/manage/",
    create: "/activities/manage/create/",
    detail: (id: string) => `/activities/manage/${id}/`,
    publish: (id: string) => `/activities/manage/${id}/publish/`,
    archive: (id: string) => `/activities/manage/${id}/archive/`,
    media: (id: string) => `/activities/manage/${id}/media/`,
  },
  announcements: {
    publicList: "/public/announcements/",
    publicDetail: (id: string) => `/public/announcements/${id}/`,
    managementList: "/announcements/manage/",
    create: "/announcements/manage/create/",
    detail: (id: string) => `/announcements/manage/${id}/`,
    publish: (id: string) => `/announcements/manage/${id}/publish/`,
    archive: (id: string) => `/announcements/manage/${id}/archive/`,
    media: (id: string) => `/announcements/manage/${id}/media/`,
  },
  media: {
    delete: (id: string) => `/media/manage/${id}/`,
    file: (id: string) => `/media/${id}/file/`,
  },
  attendance: {
    sessions: "/attendance/sessions/",
    sessionDetail: (id: string) => `/attendance/sessions/${id}/`,
    openSession: (id: string) => `/attendance/sessions/${id}/open/`,
    closeSession: (id: string) => `/attendance/sessions/${id}/close/`,
    records: (sessionId: string) =>
      `/attendance/sessions/${sessionId}/records/`,
    visitorCounts: (sessionId: string) =>
      `/attendance/sessions/${sessionId}/visitor-counts/`,
    correctRecord: (recordId: string) => `/attendance/records/${recordId}/`,
    reports: "/attendance/reports/",
  },
  reports: {
    members: {
      summary: "/reports/members/summary/",
      export: "/reports/members/export/",
    },
    attendance: {
      summary: "/reports/attendance/summary/",
      export: "/reports/attendance/export/",
    },
  },
  finance: {
    categories: "/finance/categories/",
    donations: {
      list: "/finance/donations/",
      detail: (id: string) => `/finance/donations/${id}/`,
      authorise: (id: string) => `/finance/donations/${id}/authorise/`,
    },
    fundTransactions: {
      list: "/finance/fund-transactions/",
      detail: (id: string) => `/finance/fund-transactions/${id}/`,
      authorise: (id: string) => `/finance/fund-transactions/${id}/authorise/`,
    },
    adjustments: {
      list: "/finance/adjustments/",
      detail: (id: string) => `/finance/adjustments/${id}/`,
      authorise: (id: string) => `/finance/adjustments/${id}/authorise/`,
    },
    auditHistory: "/finance/audit-history/",
    authorizationHistory: "/finance/authorization-history/",
    reports: {
      summary: "/finance/reports/summary/",
      dailyFunds: "/finance/reports/daily-funds/",
      dailyDonations: "/finance/reports/daily-donations/",
      monthlyDonations: "/finance/reports/monthly-donations/",
      monthlyIncome: "/finance/reports/monthly-income/",
      pendingAuthorisations: "/finance/reports/pending-authorisations/",
    },
  },
  administration: {
    configuration: "/administration/configuration/",
    churchInformation: "/administration/configuration/church-info/",
    summary: "/administration/summary/",
    auditLogs: "/administration/audit-logs/",
    staff: "/administration/staff/",
    staffDetail: (id: string) => `/administration/staff/${id}/`,
    roles: "/administration/roles/",
    staffStatus: (id: string) => `/administration/staff/${id}/status/`,
    staffRoles: (id: string) => `/administration/staff/${id}/roles/`,
  },
} as const;
