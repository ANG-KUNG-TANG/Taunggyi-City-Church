import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { ProfilePhotoEditor } from "@/features/profile/components/ProfilePhotoEditor";
import { AccountIdentity } from "@/features/profile/components/AccountIdentity";
import { photoService } from "@/features/profile/services/photoService";
import { profileService } from "@/features/profile/services/profileService";

vi.mock("@/auth/tokenStore", () => ({
  getAccessToken: () => "test-token",
  getAuthSessionVersion: () => 17,
}));
vi.mock("@/features/profile/services/profileService", () => ({
  profileService: { get: vi.fn() },
}));
vi.mock("@/features/profile/services/photoService", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@/features/profile/services/photoService")
    >();
  return {
    ...original,
    photoService: { get: vi.fn(), upload: vi.fn(), remove: vi.fn() },
  };
});
const accountId = "staff-1";
const empty = { id: accountId, photo: null };
const image = { id: accountId, photo: "/9j/AAAA" };
const createUrl = vi.fn(() => `blob:${window.location.origin}/preview`);
const revokeUrl = vi.fn();
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  renderEnglish(
    <QueryClientProvider client={client}>
      <ProfilePhotoEditor accountId={accountId} email="staff@example.com" />
      <div data-testid="sidebar">
        <AccountIdentity
          accountId={accountId}
          email="staff@example.com"
          roles="Pastor"
        />
      </div>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(profileService.get).mockResolvedValue({
    id: accountId,
    first_name: "Sample",
    last_name: "Staff",
    display_name: "",
    phone_number: "",
    biography: "",
    created_at: "2026-01-01T00:00:00Z",
    is_active: true,
  });
  vi.mocked(photoService.get).mockResolvedValue(empty);
  vi.mocked(photoService.upload).mockResolvedValue(image);
  vi.mocked(photoService.remove).mockResolvedValue(empty);
  createUrl.mockReturnValue(`blob:${window.location.origin}/preview`);
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: createUrl,
      revokeObjectURL: revokeUrl,
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Personal profile photo", () => {
  it("renders initials and current display name in the sidebar", async () => {
    mount();
    const sidebar = within(screen.getByTestId("sidebar"));
    expect(await sidebar.findByText("Sample Staff")).toBeInTheDocument();
    expect(sidebar.getByText("SS")).toBeInTheDocument();
  });
  it("uploads a selected photo and updates the sidebar", async () => {
    const user = mount();
    const file = new File(["image"], "photo.png", { type: "image/png" });
    await user.upload(await screen.findByLabelText("Choose photo"), file);
    expect(screen.getByRole("img", { name: "Profile photo" })).toHaveAttribute(
      "src",
      `blob:${window.location.origin}/preview`,
    );
    await user.click(screen.getByRole("button", { name: "Save photo" }));
    expect(
      await screen.findByText("Profile photo updated."),
    ).toBeInTheDocument();
    expect(photoService.upload).toHaveBeenCalledWith(
      accountId,
      getAuthSessionVersion(),
      file,
    );
    expect(screen.getByTestId("sidebar").querySelector("img")).toHaveAttribute(
      "src",
      "data:image/jpeg;base64,/9j/AAAA",
    );
    expect(revokeUrl).toHaveBeenCalledWith(
      `blob:${window.location.origin}/preview`,
    );
  });
  it("rejects unsupported files before upload", async () => {
    mount();
    fireEvent.change(await screen.findByLabelText("Choose photo"), {
      target: {
        files: [new File(["bad"], "file.svg", { type: "image/svg+xml" })],
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a JPEG, PNG or WebP photo up to 5 MB.",
    );
    expect(photoService.upload).not.toHaveBeenCalled();
  });
  it("cancels a selected photo without uploading", async () => {
    const user = mount();
    await user.upload(
      await screen.findByLabelText("Choose photo"),
      new File(["image"], "photo.png", { type: "image/png" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(photoService.upload).not.toHaveBeenCalled();
    expect(revokeUrl).toHaveBeenCalledWith(
      `blob:${window.location.origin}/preview`,
    );
  });
  it("removes the stored image and restores initials", async () => {
    vi.mocked(photoService.get).mockResolvedValue(image);
    const user = mount();
    await user.click(
      await screen.findByRole("button", { name: "Remove photo" }),
    );
    expect(
      await screen.findByText("Profile photo updated."),
    ).toBeInTheDocument();
    expect(photoService.remove).toHaveBeenCalledWith(
      accountId,
      getAuthSessionVersion(),
    );
    expect(
      within(screen.getByTestId("sidebar")).getByText("SS"),
    ).toBeInTheDocument();
  });

  it("prefers a custom display name in the sidebar", async () => {
    vi.mocked(profileService.get).mockResolvedValue({
      id: accountId,
      first_name: "Sample",
      last_name: "Staff",
      display_name: "Community Leader",
      phone_number: "",
      biography: "",
      created_at: "2026-01-01T00:00:00Z",
      is_active: true,
    });
    mount();
    const sidebar = within(screen.getByTestId("sidebar"));
    expect(await sidebar.findByText("Community Leader")).toBeInTheDocument();
    expect(sidebar.getByText("CL")).toBeInTheDocument();
  });
});
