import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { PasswordChangePanel } from "@/features/settings/components/PasswordChangePanel";
import { passwordService } from "@/features/settings/services/passwordService";
import {
  clearAuthTokens,
  getAccessToken,
  getAuthSessionVersion,
  setAuthTokens,
} from "@/auth/tokenStore";
import { renderEnglish } from "@/tests/support/renderEnglish";

vi.mock("@/features/settings/services/passwordService", () => ({
  passwordService: { change: vi.fn() },
}));

const oldPassword = "Original!4826-Church";
const newPassword = "Replacement!7632-Fellowship";
const tokens = {
  accessToken: "test-access",
  sessionId: "test-session",
  expiresIn: 900,
  expiresAt: "2099-01-01T00:00:00Z",
};

function LoginDestination() {
  const location = useLocation();
  return <h1>{location.state?.passwordChanged ? "Sign in again" : "Login"}</h1>;
}

function mount() {
  renderEnglish(
    <MemoryRouter initialEntries={["/settings"]}>
      <Routes>
        <Route path="/settings" element={<PasswordChangePanel />} />
        <Route path="/login" element={<LoginDestination />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  confirmation = newPassword,
) {
  await user.type(screen.getByLabelText(/^Current password/), oldPassword);
  await user.type(screen.getByLabelText(/^New password/), newPassword);
  await user.type(screen.getByLabelText(/^Confirm new password/), confirmation);
}

beforeEach(() => {
  vi.mocked(passwordService.change).mockReset();
  setAuthTokens(tokens);
});
afterEach(() => {
  cleanup();
  clearAuthTokens();
});

describe("Personal password settings", () => {
  it("hides credentials by default and toggles visibility", async () => {
    const user = mount();
    const input = screen.getByLabelText(/^Current password/);
    expect(input).toHaveAttribute("type", "password");
    await user.click(
      screen.getByRole("button", { name: "Show password: Current password" }),
    );
    expect(input).toHaveAttribute("type", "text");
    await user.click(
      screen.getByRole("button", { name: "Hide password: Current password" }),
    );
    expect(input).toHaveAttribute("type", "password");
  });

  it("does not submit mismatched credentials", async () => {
    const user = mount();
    await fill(user, "different-password");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The new passwords do not match.",
    );
    expect(passwordService.change).not.toHaveBeenCalled();
  });

  it("cancels and clears password fields without a request", async () => {
    const user = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    for (const label of [
      "Current password",
      "New password",
      "Confirm new password",
    ]) {
      expect(screen.getByLabelText(new RegExp(`^${label}`))).toHaveValue("");
    }
    expect(passwordService.change).not.toHaveBeenCalled();
  });

  it("changes password, clears the active session and redirects to login", async () => {
    vi.mocked(passwordService.change).mockResolvedValue(undefined);
    const version = getAuthSessionVersion();
    const user = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      await screen.findByRole("heading", { name: "Sign in again" }),
    ).toBeInTheDocument();
    expect(passwordService.change).toHaveBeenCalledWith(
      {
        current_password: oldPassword,
        new_password: newPassword,
        confirm_password: newPassword,
      },
      version,
    );
    expect(getAccessToken()).toBeNull();
  });

  it("shows a safe localized error and retains the session on rejection", async () => {
    vi.mocked(passwordService.change).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          error: { details: { current_password: ["raw server message"] } },
        },
      },
    });
    const user = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The current password is incorrect.",
    );
    expect(screen.queryByText("raw server message")).not.toBeInTheDocument();
    expect(getAccessToken()).toBe(tokens.accessToken);
  });

  it("does not expire a newer session when a stale response arrives", async () => {
    let finish: () => void = () => undefined;
    vi.mocked(passwordService.change).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const user = mount();
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Update password" }));
    await waitFor(() =>
      expect(passwordService.change).toHaveBeenCalledTimes(1),
    );
    setAuthTokens({
      ...tokens,
      accessToken: "newer-session-token",
      sessionId: "newer-session",
    });
    await act(async () => {
      finish();
    });
    expect(getAccessToken()).toBe("newer-session-token");
    expect(
      screen.queryByRole("heading", { name: "Sign in again" }),
    ).not.toBeInTheDocument();
  });
});
