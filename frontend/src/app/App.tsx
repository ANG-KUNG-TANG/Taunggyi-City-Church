import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";
import { useAuth } from "@/auth/hooks/useAuth";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { LanguageProvider } from "@/i18n/LanguageProvider";

function App() {
  const { user, isAuthenticated, isLoading } = useAuth();

  return (
    <QueryProvider
      sessionScope={JSON.stringify([
        user?.id ?? null,
        getAuthSessionVersion(),
        [...(user?.roles ?? [])].sort(),
        isAuthenticated,
        isLoading,
      ])}
    >
      <LanguageProvider
        accountId={isAuthenticated ? (user?.id ?? null) : null}
        authLoading={isLoading}
        sessionVersion={getAuthSessionVersion()}
      >
        <AppRouter />
      </LanguageProvider>
    </QueryProvider>
  );
}

export default App;
