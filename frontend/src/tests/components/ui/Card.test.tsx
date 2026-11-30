import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

describe("Card", () => {
  it("renders its children", () => {
    render(<Card>Card content</Card>);

    expect(screen.getByText("Card content")).toBeInTheDocument();
  });

  it("uses medium padding by default", () => {
    render(<Card data-testid="card">Content</Card>);

    expect(screen.getByTestId("card").className).toContain("p-5");
  });

  it.each([
    ["none", ""],
    ["sm", "p-3"],
    ["md", "p-5"],
    ["lg", "p-6"],
  ] as const)("supports %s padding", (padding, expectedClass) => {
    render(
      <Card padding={padding} data-testid="card">
        Content
      </Card>,
    );

    if (expectedClass) {
      expect(screen.getByTestId("card").className).toContain(expectedClass);
    } else {
      expect(screen.getByTestId("card").className).not.toMatch(/\bp-[356]\b/);
    }
  });

  it("renders its header, title and description", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardDescription>Church membership summary</CardDescription>
      </Card>,
    );

    expect(
      screen.getByRole("heading", { name: "Members" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Church membership summary")).toBeInTheDocument();
  });
});
