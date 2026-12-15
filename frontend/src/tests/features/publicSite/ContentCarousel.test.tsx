import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderEnglish } from "@/tests/support/renderEnglish";
import { ContentCarousel } from "@/features/publicSite/ContentCarousel";
import type { ContentItem } from "@/features/activities/types/content.types";

const items: ContentItem[] = ["One", "Two", "Three", "Four"].map(
  (title, index) => ({
    id: String(index),
    title,
    body: title,
    status: "PUBLISHED",
    published_by: null,
    published_at: null,
    media: [],
    created_at: "",
    updated_at: "",
  }),
);
function mount(
  kind: "activities" | "announcements" = "activities",
  records = items,
) {
  return renderEnglish(
    <ContentCarousel items={records} kind={kind} responsive>
      {(ordered, capacity) => (
        <div>
          {ordered.slice(0, capacity).map((item) => (
            <p key={item.id}>{item.title}</p>
          ))}
        </div>
      )}
    </ContentCarousel>,
  );
}
function tick() {
  act(() => {
    vi.advanceTimersByTime(7000);
  });
}

describe("Public content carousel", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("rotates automatically and stops after manual selection", () => {
    mount();
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
    tick();
    expect(screen.queryByText("One")).not.toBeInTheDocument();
    expect(screen.getByText("Three")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pause slides" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Play slides" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show: Four" }));
    expect(screen.getByText("Four")).toBeInTheDocument();
    expect(screen.getByText("One")).toBeInTheDocument();
    tick();
    expect(screen.getByText("Four")).toBeInTheDocument();
    expect(screen.getByText("One")).toBeInTheDocument();
  });
  it("renders three announcements and advances one position", () => {
    mount("announcements");
    expect(screen.queryByText("Four")).not.toBeInTheDocument();
    tick();
    expect(screen.getByText("Four")).toBeInTheDocument();
  });
  it("pauses on hover and responds to horizontal touch gestures", () => {
    mount();
    const region = screen.getByRole("region", { name: "Activity slides" });
    fireEvent.mouseEnter(region);
    tick();
    expect(screen.getByText("One")).toBeInTheDocument();
    fireEvent.mouseLeave(region);
    const slide = screen.getByText("One");
    fireEvent.touchStart(slide, { touches: [{ clientX: 190, clientY: 40 }] });
    fireEvent.touchEnd(slide, {
      changedTouches: [{ clientX: 80, clientY: 43 }],
    });
    expect(screen.queryByText("One")).not.toBeInTheDocument();
    expect(screen.getByText("Three")).toBeInTheDocument();
    tick();
    expect(screen.getByText("Two")).toBeInTheDocument();
  });
  it("stays still for a single item", () => {
    mount("activities", items.slice(0, 1));
    expect(
      screen.queryByRole("button", { name: "Pause slides" }),
    ).not.toBeInTheDocument();
    tick();
    expect(screen.getByText("One")).toBeInTheDocument();
  });
  it("shows one card on mobile and honors reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("640px") || query.includes("reduced-motion"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    mount();
    expect(screen.queryByText("Two")).not.toBeInTheDocument();
    tick();
    expect(screen.getByText("One")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show: Two" }));
    expect(screen.getByText("Two")).toBeInTheDocument();
  });
});
