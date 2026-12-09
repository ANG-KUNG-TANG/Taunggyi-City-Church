import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

interface QueryProviderProps {
  children: ReactNode;
  sessionScope?: string;
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: 0 },
    },
  });
}

// A changed staff identity/session gets a fresh cache and fresh route children.
// Clear the previous client only on a real scope change (not StrictMode's
// simulated initial effect cleanup).
export function QueryProvider({
  children,
  sessionScope = "default",
}: QueryProviderProps) {
  const { queryClient, scope } = useMemo(
    () => ({
      queryClient: createQueryClient(),
      scope: sessionScope,
    }),
    [sessionScope],
  );
  const previousClient = useRef(queryClient);
  useEffect(() => {
    if (previousClient.current !== queryClient) {
      previousClient.current.clear();
      previousClient.current = queryClient;
    }
  }, [queryClient]);
  return (
    <QueryClientProvider key={scope} client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
