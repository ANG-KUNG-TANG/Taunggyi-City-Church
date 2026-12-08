import { useSharedLabels } from "@/i18n/sharedLabels";
import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";

export function PublicRoute() {
  const { labels: l } = useSharedLabels();
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <p>{l.loadingRoute}</p>;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
