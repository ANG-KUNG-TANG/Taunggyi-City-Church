import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { ROLE_CODES } from "@/auth/auth.types";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { workspaceLabels } from "@/i18n/workspaceLabels";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { renderEnglish } from "@/tests/support/renderEnglish";

function tree() {
  return (
    <AuthContext.Provider
      value={{
        user: {
          id: "workspace-test",
          email: "leader@example.com",
          roles: [ROLE_CODES.ZONE_LEADER],
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
      }}
    >
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<h1>Test dashboard</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("City Church workspace shell", () => {
  it("collapses and expands without changing accessible links or permissions", () => {
    const { container } = renderEnglish(tree());
    const shell = container.querySelector(".tcc-workspace");
    const toggle = container.querySelector<HTMLButtonElement>(
      ".tcc-workspace-desktop-toggle",
    )!;
    const sidebar = container.querySelector<HTMLElement>(
      "#tcc-workspace-sidebar",
    )!;
    expect(sidebar).toContainElement(toggle);
    expect(
      container.querySelector(".tcc-workspace-header"),
    ).not.toContainElement(toggle);
    expect(shell).toHaveAttribute("data-collapsed", "false");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(shell).toHaveAttribute("data-collapsed", "true");
    expect(toggle).toHaveAttribute("aria-label", workspaceLabels.en.expand);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const active = sidebar.querySelector('a[href="/dashboard"]');
    expect(active).toHaveAttribute("aria-current", "page");
    expect(active).toHaveTextContent(workspaceLabels.en.pulse);
    expect(sidebar.querySelector('a[href="/finance"]')).toBeNull();
    fireEvent.click(toggle);
    expect(shell).toHaveAttribute("data-collapsed", "false");
    expect(
      screen.getByRole("heading", { name: "Test dashboard" }),
    ).toBeInTheDocument();
  });

  it("opens the mobile drawer and dismisses it with Escape", () => {
    const { container } = renderEnglish(tree());
    const opener =
      container.querySelector<HTMLButtonElement>("#tcc-mobile-menu")!;
    const drawer = container.querySelector("#tcc-workspace-sidebar");
    const content = container.querySelector(".tcc-workspace-content");
    fireEvent.click(opener);
    expect(drawer).toHaveAttribute("data-open", "true");
    expect(opener).toHaveAttribute("aria-expanded", "true");
    expect(content).toHaveAttribute("inert");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(drawer).toHaveAttribute("data-open", "false");
    expect(content).not.toHaveAttribute("inert");
    expect(opener).toHaveAttribute("aria-expanded", "false");
  });

  it("localizes workspace grouping without changing route or permissions", async () => {
    localStorage.clear();
    try {
      const { container } = render(
        <LanguageProvider>{tree()}</LanguageProvider>,
      );
      const user = userEvent.setup();
      await user.selectOptions(screen.getByRole("combobox"), "my");
      expect(
        container.querySelector(".tcc-workspace-group-label"),
      ).toHaveTextContent(workspaceLabels.my.workspace);
      expect(
        screen.getByRole("heading", { name: "Test dashboard" }),
      ).toBeInTheDocument();
      expect(
        container.querySelector('#tcc-workspace-sidebar a[href="/finance"]'),
      ).toBeNull();
    } finally {
      localStorage.clear();
      document.documentElement.lang = "en";
    }
  });
});
