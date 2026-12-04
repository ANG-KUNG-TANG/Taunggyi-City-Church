import type {
  ChurchServiceTime,
  ChurchSocialLink,
} from "../types/churchInfo.types";

export function getValidServiceTimes(value: unknown): ChurchServiceTime[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(
      (item): item is ChurchServiceTime =>
        typeof item === "object" &&
        item !== null &&
        "day" in item &&
        "time" in item &&
        typeof item.day === "string" &&
        item.day.trim().length > 0 &&
        typeof item.time === "string" &&
        item.time.trim().length > 0,
    )
    .map((item) => ({
      day: item.day.trim(),
      time: item.time.trim(),
    }));
}

export function getValidSocialLinks(value: unknown): ChurchSocialLink[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("platform" in item) ||
      !("url" in item) ||
      typeof item.platform !== "string" ||
      typeof item.url !== "string"
    ) {
      return [];
    }

    const platform = item.platform.trim();

    if (!platform) return [];

    try {
      const url = new URL(item.url);

      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return [];
      }

      return [{ platform, url: url.toString() }];
    } catch {
      return [];
    }
  });
}

export function getValidWebsite(value: string): string | null {
  try {
    const url = new URL(value);

    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
