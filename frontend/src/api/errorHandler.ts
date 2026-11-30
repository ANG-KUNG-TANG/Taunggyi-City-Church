import { isAxiosError } from "axios";

function extractMessage(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const message = extractMessage(item);

      if (message) {
        return message;
      }
    }
  }

  if (value && typeof value === "object") {
    const data = value as Record<string, unknown>;

    for (const key of ["detail", "message", "non_field_errors", "error"]) {
      const message = extractMessage(data[key]);

      if (message) {
        return message;
      }
    }

    for (const [key, item] of Object.entries(data)) {
      if (key === "code" || key === "error_code") {
        continue;
      }

      const message = extractMessage(item);

      if (message) {
        return message;
      }
    }
  }

  return null;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) {
    return fallback;
  }

  if (!error.response) {
    return "Unable to connect to the server. Please check your connection.";
  }

  return extractMessage(error.response.data) ?? fallback;
}
