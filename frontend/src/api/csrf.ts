import { refreshClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";

function readCsrfCookie(): string | null {
  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrftoken="));

  if (!cookie) {
    return null;
  }

  return decodeURIComponent(cookie.substring("csrftoken=".length));
}

export async function getCookieAuthHeaders(): Promise<
  Record<string, string>
> {
  // Ensure that Django has initialized the CSRF cookie.
  await refreshClient.get(API_ENDPOINTS.auth.csrf);

  const csrfToken = readCsrfCookie();

  if (!csrfToken) {
    throw new Error("Unable to initialize the CSRF token.");
  }

  return {
    "X-CSRFToken": csrfToken,
    "X-Auth-Transport": "cookie",
  };
}