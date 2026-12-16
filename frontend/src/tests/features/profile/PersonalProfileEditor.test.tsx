import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { PersonalProfileEditor } from "@/features/profile/components/PersonalProfileEditor";
import { profileService } from "@/features/profile/services/profileService";

vi.mock(
  "@/features/profile/services/profileService",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/features/profile/services/profileService")
      >();
    return { ...actual, profileService: { get: vi.fn(), update: vi.fn() } };
  },
);
const original = {
  id: "staff-1",
  first_name: "Original",
  last_name: "Staff",
  display_name: "",
  phone_number: "",
  biography: "",
  created_at: "2026-01-01T00:00:00Z",
  is_active: true,
};
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  renderEnglish(
    <QueryClientProvider client={client}>
      <PersonalProfileEditor accountId={original.id} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(profileService.get).mockResolvedValue(original);
  vi.mocked(profileService.update).mockResolvedValue({
    ...original,
    first_name: "မောင်",
  });
});
afterEach(cleanup);

describe("Personal profile editor", () => {
  it("renders names without editable security fields", async () => {
    mount();
    const region = screen.getByRole("region", { name: "Personal Information" });
    expect(await within(region).findByText("Original")).toBeInTheDocument();
    expect(within(region).getByText("Staff")).toBeInTheDocument();
    expect(within(region).queryByRole("textbox")).not.toBeInTheDocument();
  });
  it("saves only changed names using the current session", async () => {
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    const first = screen.getByRole("textbox", { name: "First Name" });
    await user.clear(first);
    await user.type(first, "မောင်");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Profile updated successfully."),
    ).toBeInTheDocument();
    expect(profileService.update).toHaveBeenCalledWith(
      original.id,
      getAuthSessionVersion(),
      { first_name: "မောင်" },
    );
    expect(screen.getByText("မောင်")).toBeInTheDocument();
  });
  it("cancels without updating the account", async () => {
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    const first = screen.getByRole("textbox", { name: "First Name" });
    await user.clear(first);
    await user.type(first, "Changed");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Original")).toBeInTheDocument();
    expect(profileService.update).not.toHaveBeenCalled();
  });
  it("retains a draft when saving fails and hides raw errors", async () => {
    vi.mocked(profileService.update).mockRejectedValue(
      new Error("private backend details"),
    );
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    const first = screen.getByRole("textbox", { name: "First Name" });
    await user.clear(first);
    await user.type(first, "Changed");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to save your personal information.",
    );
    expect(first).toHaveValue("Changed");
    expect(
      screen.queryByText("private backend details"),
    ).not.toBeInTheDocument();
  });
  it("retries a failed load", async () => {
    vi.mocked(profileService.get).mockRejectedValueOnce(new Error("network"));
    const user = mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load your personal information.",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Original")).toBeInTheDocument();
  });

  it("updates only extended fields and preserves read-only metadata", async () => {
    const changes = {
      display_name: "Community Staff",
      phone_number: "+95 9123456789",
      biography: "Serving together.",
    };
    vi.mocked(profileService.update).mockResolvedValue({
      ...original,
      ...changes,
    });
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: /Display Name/ }),
      changes.display_name,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Phone Number" }),
      changes.phone_number,
    );
    await user.type(
      screen.getByRole("textbox", { name: /Biography/ }),
      changes.biography,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Profile updated successfully."),
    ).toBeInTheDocument();
    expect(profileService.update).toHaveBeenCalledWith(
      original.id,
      getAuthSessionVersion(),
      changes,
    );
    expect(screen.getByText(changes.display_name)).toBeInTheDocument();
    expect(screen.getByText(changes.biography)).toBeInTheDocument();
  });
  it("rejects an invalid phone number without submitting", async () => {
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Phone Number" }),
      "invalid",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a valid phone number.",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(profileService.update).not.toHaveBeenCalled();
  });
  it("allows clearing optional personal information", async () => {
    vi.mocked(profileService.get).mockResolvedValue({
      ...original,
      display_name: "Alias",
    });
    vi.mocked(profileService.update).mockResolvedValue(original);
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Edit Information" }),
    );
    await user.clear(screen.getByRole("textbox", { name: /Display Name/ }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Profile updated successfully."),
    ).toBeInTheDocument();
    expect(profileService.update).toHaveBeenCalledWith(
      original.id,
      getAuthSessionVersion(),
      { display_name: "" },
    );
  });
});
