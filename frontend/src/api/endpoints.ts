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
  },
} as const;
