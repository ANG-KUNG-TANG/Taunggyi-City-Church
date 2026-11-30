import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Input } from "@/components/ui/Input";

describe("Input", () => {
  it("renders a labelled input", () => {
    render(<Input label="Full name" />);
    expect(screen.getByLabelText("Full name")).toBeInTheDocument();
  });

  it("supports user input", async () => {
    const user = userEvent.setup();
    render(<Input label="Full name" />);

    await user.type(screen.getByLabelText("Full name"), "John Smith");

    expect(screen.getByLabelText("Full name")).toHaveValue("John Smith");
  });

  it("displays a hint", () => {
    render(<Input label="Email" hint="Use your church email address" />);
    expect(
      screen.getByText("Use your church email address"),
    ).toBeInTheDocument();
  });

  it("displays an error with alert semantics", () => {
    render(<Input label="Email" error="Invalid email address" />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Invalid email address",
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("marks required fields", () => {
    render(<Input label="Email" required />);
    expect(screen.getByRole("textbox")).toBeRequired();
  });
});
