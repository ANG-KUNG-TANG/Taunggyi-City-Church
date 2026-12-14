import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AuthLayout } from "@/layouts/AuthLayout";
import { renderEnglish } from "@/tests/support/renderEnglish";

function renderLayout() {
  return renderEnglish(
    <MemoryRouter>
      <AuthLayout>
        <form aria-label="Test sign in">
          <input aria-label="Test email" />
        </form>
      </AuthLayout>
    </MemoryRouter>,
  );
}

describe("City Church V3 authentication layout", () => {
  it("renders the original brand and local landscape assets", () => {
    const { container } = renderLayout();
    expect(screen.getByText("Taunggyi City Church")).toBeInTheDocument();
    expect(container.querySelector(".tcc-auth-identity img")).toHaveAttribute(
      "src",
      expect.stringMatching(/tcc\/logo\.jpg$/),
    );
    expect(container.querySelector(".tcc-auth-landscape")).toHaveAttribute(
      "src",
      expect.stringMatching(/tcc\/landscape\.jpg$/),
    );
  });

  it("preserves the language selector, form and home navigation", () => {
    renderLayout();
    expect(screen.getByRole("combobox")).toHaveValue("en");
    expect(
      screen.getByRole("form", { name: "Test sign in" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Return to church website" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.getByText("Secure access for authorised church personnel"),
    ).toBeInTheDocument();
  });
});
