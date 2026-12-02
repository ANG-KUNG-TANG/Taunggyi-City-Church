export const API_ENDPOINTS = {
  auth: {
    csrf: "/auth/csrf/",
    login: "/auth/login/",
    refresh: "/auth/refresh/",
    logout: "/auth/logout/",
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
} as const;
