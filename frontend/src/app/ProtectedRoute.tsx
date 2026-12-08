import { useSharedLabels } from "@/i18n/sharedLabels";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";
import type { ApplicationRole } from "@/permissions/roleAccess";
import { hasRole } from "@/permissions/roleAccess";

interface ProtectedRouteProps {
  allowedRoles?: readonly ApplicationRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { labels: l } = useSharedLabels();
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <p>{l.loadingRoute}</p>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !hasRole(user, allowedRoles)) {
    return <Navigate to="/forbidden" replace />;
  }

  return <Outlet />;
}
