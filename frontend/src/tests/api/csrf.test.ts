import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refreshClient } from "@/api/client";
import { getCookieAuthHeaders } from "@/api/csrf";

function clearCookie() {
  document.cookie = "csrftoken=; Max-Age=0; Path=/";
}
beforeEach(clearCookie);
afterEach(() => {
  clearCookie();
  vi.restoreAllMocks();
});

describe("cookie authentication CSRF headers", () => {
  it("initializes the cookie before reading and decoding the CSRF token", async () => {
    const get = vi.spyOn(refreshClient, "get").mockImplementation(async () => {
      document.cookie = "csrftoken=test%2Btoken; Path=/";
      return { data: {} } as never;
    });
    await expect(getCookieAuthHeaders()).resolves.toEqual({
      "X-CSRFToken": "test+token",
      "X-Auth-Transport": "cookie",
    });
    expect(get).toHaveBeenCalledExactlyOnceWith("/auth/csrf/");
  });

  it("fails closed when the CSRF cookie is missing", async () => {
    vi.spyOn(refreshClient, "get").mockResolvedValue({ data: {} });
    await expect(getCookieAuthHeaders()).rejects.toThrow(
      "Unable to initialize the CSRF token.",
    );
  });

  it("does not reuse an old cookie if CSRF initialization fails", async () => {
    document.cookie = "csrftoken=old; Path=/";
    vi.spyOn(refreshClient, "get").mockRejectedValue(
      new Error("Network error"),
    );
    await expect(getCookieAuthHeaders()).rejects.toThrow("Network error");
  });
});
