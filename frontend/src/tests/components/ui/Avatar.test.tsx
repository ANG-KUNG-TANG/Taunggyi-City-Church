import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Avatar } from "@/components/ui/Avatar";

describe("Avatar", () => {
  it("renders initials when no image is supplied", () => {
    render(<Avatar name="John Smith" />);
    expect(screen.getByLabelText("John Smith")).toHaveTextContent("JS");
  });

  it("renders a question mark for an empty name", () => {
    const { container } = render(<Avatar name="   " />);
    expect(container.firstElementChild).toHaveTextContent("?");
  });

  it("renders an image when src is supplied", () => {
    render(<Avatar name="John Smith" src="/avatar.jpg" />);
    const image = screen.getByRole("img", { name: "John Smith" });
    expect(image).toHaveAttribute("src", "/avatar.jpg");
    expect(image).toHaveAttribute("alt", "John Smith");
  });

  it("supports different sizes", () => {
    render(<Avatar name="John Smith" size="lg" />);
    expect(screen.getByLabelText("John Smith").className).toContain("h-14");
  });
});
