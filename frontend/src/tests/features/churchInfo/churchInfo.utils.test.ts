import { describe, expect, it } from "vitest";

import {
  getValidServiceTimes,
  getValidSocialLinks,
  getValidWebsite,
} from "@/features/churchInfo/utils/churchInfo.utils";

describe("churchInfo utilities", () => {
  it("accepts valid service times and rejects malformed entries", () => {
    expect(
      getValidServiceTimes([
        { day: "Sunday", time: "09:00" },
        { day: 123, time: "10:00" },
        null,
      ]),
    ).toEqual([{ day: "Sunday", time: "09:00" }]);
  });

  it("accepts valid HTTP social links only", () => {
    expect(
      getValidSocialLinks([
        { platform: "Facebook", url: "https://facebook.com/example" },
        { platform: "Invalid", url: "javascript:alert(1)" },
        { platform: "Broken", url: "not-a-url" },
        null,
      ]),
    ).toEqual([
      { platform: "Facebook", url: "https://facebook.com/example" },
    ]);
  });

  it("rejects unsafe or invalid website URLs", () => {
    expect(getValidWebsite("https://example.com")).toBe(
      "https://example.com/",
    );
    expect(getValidWebsite("javascript:alert(1)")).toBeNull();
    expect(getValidWebsite("invalid-url")).toBeNull();
  });
});
