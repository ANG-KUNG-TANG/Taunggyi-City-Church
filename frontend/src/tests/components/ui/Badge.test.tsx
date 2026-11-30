import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "@/components/ui/Badge";

describe("Badge", () => {
  it("renders its children", () => {
    render(<Badge>Active</Badge>);

    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("uses the default variant", () => {
    render(<Badge>Default</Badge>);

    expect(screen.getByText("Default").className).toContain("bg-sage");
  });

  it.each(["success", "warning", "danger", "info"] as const)(
    "supports the %s variant",
    (variant) => {
      render(<Badge variant={variant}>Status</Badge>);

      expect(screen.getByText("Status")).toBeInTheDocument();
    },
  );

  it("forwards HTML attributes", () => {
    render(<Badge data-testid="status-badge">Active</Badge>);

    expect(screen.getByTestId("status-badge")).toBeInTheDocument();
  });
});
