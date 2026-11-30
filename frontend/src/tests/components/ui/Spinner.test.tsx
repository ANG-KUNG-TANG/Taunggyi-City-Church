import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Spinner } from "@/components/ui/Spinner";

describe("Spinner", () => {
  it("renders with the default loading label", () => {
    render(<Spinner />);

    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });

  it("supports a custom label", () => {
    render(<Spinner label="Loading members" />);

    expect(screen.getByLabelText("Loading members")).toBeInTheDocument();
  });

  it.each([
    ["sm", "h-4"],
    ["md", "h-6"],
    ["lg", "h-10"],
  ] as const)("supports %s size", (size, expectedClass) => {
    render(<Spinner size={size} />);

    expect(screen.getByLabelText("Loading").firstElementChild).toHaveClass(
      expectedClass,
    );
  });
});
