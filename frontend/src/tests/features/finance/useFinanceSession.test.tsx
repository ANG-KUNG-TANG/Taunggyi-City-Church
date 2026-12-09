import { useEffect, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  renderHook,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { QueryProvider } from "@/app/providers/QueryProvider";
import { clearAuthTokens, getAuthSessionVersion } from "@/auth/tokenStore";
import { financeService } from "@/features/finance/services/financeService";
import {
  useCreateDonation,
  useDonations,
} from "@/features/finance/hooks/useFinance";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearAuthTokens();
});

const payload = {
  transaction_date: "2026-12-09",
  category_id: "category-1",
  amount: "100.01",
  currency_code: "MMK",
  payment_method: "Cash",
  is_anonymous: true,
};

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }
  return { client, Wrapper };
}

describe("Finance session boundaries", () => {
  it("binds finance requests to the initiating session", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] });
    const session = getAuthSessionVersion();
    await financeService.getDonations();
    expect(get).toHaveBeenCalledWith("/finance/donations/", {
      params: {},
      expectedAuthSessionVersion: session,
    });
  });

  it("discards a late read after logout", async () => {
    const pending = deferred<{ data: unknown[] }>();
    vi.spyOn(apiClient, "get").mockReturnValue(pending.promise as never);
    const result = financeService.getDonations();
    const rejection = expect(result).rejects.toThrow("no longer current");
    clearAuthTokens();
    pending.resolve({ data: [{ id: "private-record" }] });
    await rejection;
  });

  it("discards a late write response after a session change", async () => {
    const pending = deferred<{ data: object }>();
    vi.spyOn(apiClient, "post").mockReturnValue(pending.promise as never);
    const result = financeService.createDonation(payload);
    const rejection = expect(result).rejects.toThrow("no longer current");
    clearAuthTokens();
    pending.resolve({ data: { id: "old-record" } });
    await rejection;
  });

  it("refuses to dispatch a mutation from an obsolete hook", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} });
    const { client, Wrapper } = makeWrapper();
    const { result } = renderHook(useCreateDonation, { wrapper: Wrapper });
    const mutate = result.current.mutateAsync;
    clearAuthTokens();
    await act(async () => {
      await expect(mutate(payload)).rejects.toThrow("no longer current");
    });
    expect(post).not.toHaveBeenCalled();
    client.clear();
  });

  it("refuses to refetch a query from an obsolete hook", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] });
    const { client, Wrapper } = makeWrapper();
    const { result } = renderHook(useDonations, { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const refetch = result.current.refetch;
    clearAuthTokens();
    await act(async () => {
      await expect(refetch({ throwOnError: true })).rejects.toThrow(
        "no longer current",
      );
    });
    expect(get).toHaveBeenCalledTimes(1);
    client.clear();
  });

  it("creates a fresh cache and clears old records when the account scope changes", async () => {
    const clients: QueryClient[] = [];
    function Capture() {
      const client = useQueryClient();
      useEffect(() => {
        clients.push(client);
      }, [client]);
      return null;
    }
    const { rerender } = render(
      <QueryProvider sessionScope="pastor-session">
        <Capture />
      </QueryProvider>,
    );
    const previous = clients[0];
    previous.setQueryData(["finance", "donations"], [{ id: "private-record" }]);
    rerender(
      <QueryProvider sessionScope="administrator-session">
        <Capture />
      </QueryProvider>,
    );
    expect(clients).toHaveLength(2);
    expect(clients[1].getQueryData(["finance", "donations"])).toBeUndefined();
    expect(previous.getQueryData(["finance", "donations"])).toBeUndefined();
  });
});
