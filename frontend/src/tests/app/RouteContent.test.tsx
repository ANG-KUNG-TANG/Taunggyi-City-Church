import { lazy } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RouteContent } from "@/app/routes/RouteContent";
import { ProtectedRoute } from "@/app/ProtectedRoute";
import { AuthContext } from "@/auth/AuthContext";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/config";
import { sharedLabels } from "@/i18n/sharedLabels";
import { ROLE_ACCESS } from "@/permissions/roleAccess";

function LoadedPage() {
  return <h1>Loaded feature</h1>;
}

function pendingPage() {
  let resolve!: (module: { default: typeof LoadedPage }) => void;
  const promise = new Promise<{ default: typeof LoadedPage }>((res) => {
    resolve = res;
  });
  const loader = vi.fn(() => promise);
  return { Page: lazy(loader), loader, resolve };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.lang = "en";
  vi.restoreAllMocks();
});

describe("Lazy route content", () => {
  it.each(["en", "my"] as const)(
    "keeps the surrounding layout visible and localizes loading in %s",
    async (language) => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      const { Page, loader, resolve } = pendingPage();
      render(
        <LanguageProvider>
          <MemoryRouter>
            <nav aria-label="Test navigation">Navigation</nav>
            <main>
              <RouteContent>
                <Page />
              </RouteContent>
            </main>
          </MemoryRouter>
        </LanguageProvider>,
      );
      expect(screen.getByRole("navigation")).toBeVisible();
      expect(screen.getByRole("status")).toHaveTextContent(
        sharedLabels[language].loadingRoute,
      );
      expect(loader).toHaveBeenCalledTimes(1);
      await act(async () => {
        resolve({ default: LoadedPage });
      });
      expect(
        await screen.findByRole("heading", { name: "Loaded feature" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.getByRole("navigation")).toBeVisible();
    },
  );

  it("shows a localized recovery action without exposing chunk errors", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "my");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const FailedPage = lazy(async () => {
      throw new Error("private chunk URL");
    });
    render(
      <LanguageProvider>
        <MemoryRouter>
          <RouteContent>
            <FailedPage />
          </RouteContent>
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      sharedLabels.my.pageLoadError,
    );
    expect(
      screen.getByRole("button", { name: sharedLabels.my.reloadPage }),
    ).toBeVisible();
    expect(screen.queryByText("private chunk URL")).not.toBeInTheDocument();
  });

  it("does not load protected page code for a denied role", async () => {
    const { Page, loader } = pendingPage();
    render(
      <AuthContext.Provider
        value={{
          user: {
            id: "leader-1",
            email: "leader@example.com",
            roles: ["ZONE_LEADER"],
          },
          isAuthenticated: true,
          isLoading: false,
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <LanguageProvider>
          <MemoryRouter initialEntries={["/finance"]}>
            <Routes>
              <Route
                element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
              >
                <Route
                  path="/finance"
                  element={
                    <RouteContent>
                      <Page />
                    </RouteContent>
                  }
                />
              </Route>
              <Route
                path="/forbidden"
                element={<h1>Forbidden test route</h1>}
              />
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </AuthContext.Provider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Forbidden test route" }),
    ).toBeInTheDocument();
    expect(loader).not.toHaveBeenCalled();
  });
});
