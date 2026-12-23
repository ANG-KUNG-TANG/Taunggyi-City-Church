import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "../../../components/ui/Avatar";

describe("Avatar image source security", () => {
  it.each([
    "javascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD4=",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "https://example.com/avatar.jpg",
    "//example.com/avatar.jpg",
    "blob:https://example.invalid/1234",
    "/\\example.com/avatar.jpg",
    " /avatar.jpg",
    "/avatar.jpg\n",
    '/avatar.jpg"onerror="alert(1)',
  ])("rejects unsafe or unsupported source: %s", (src) => {
    render(<Avatar name="John Smith" src={src} />);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("JS")).toBeInTheDocument();
  });

  it.each([
    "/avatar.jpg",
    "data:image/jpeg;base64,/9j/AA==",
    "data:image/png;base64,iVBORw0KGgo=",
    "data:image/webp;base64,UklGRg==",
  ])("accepts supported source format: %s", (src) => {
    render(<Avatar name="John Smith" src={src} />);

    expect(screen.getByRole("img")).toHaveAttribute("src", src);
  });

  it("accepts a same-origin blob preview URL", () => {
    const src = `blob:${window.location.origin}/12345678`;

    render(<Avatar name="John Smith" src={src} />);

    expect(screen.getByRole("img")).toHaveAttribute("src", src);
  });

  it("preserves the localized alternative text", () => {
    render(<Avatar name="John Smith" src="/avatar.jpg" alt="Profile photo" />);

    expect(
      screen.getByRole("img", { name: "Profile photo" }),
    ).toBeInTheDocument();
  });
});
