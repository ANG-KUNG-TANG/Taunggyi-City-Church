import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useAuth } from "@/auth/hooks/useAuth";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";
import { auditService } from "../services/auditService";
import type {
  AuditFilters,
  AuditMode,
  AuditResponse,
  DecisionTarget,
} from "../types/audit.types";

export function useAuditScope(mode: AuditMode) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const session = getAuthSessionVersion();
  const allowed =
    !isLoading &&
    isAuthenticated &&
    hasRole(
      user,
      mode === "general" ? ROLE_ACCESS.administration : ROLE_ACCESS.finance,
    );
  const scope = [
    user?.id ?? null,
    session,
    [...(user?.roles ?? [])].sort().join("|"),
  ] as const;
  return { allowed, scope, session };
}

// Sensitive reads are never reused across sessions or retained when inactive.
const auditOptions = {
  retry: false,
  staleTime: 0,
  gcTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: true,
} as const;

export function useAuditHistory(mode: AuditMode, params: AuditFilters) {
  const { allowed, scope, session } = useAuditScope(mode);
  return useQuery<AuditResponse>({
    ...auditOptions,
    queryKey:
      mode === "general"
        ? ["administration", ...scope, "audit-review", params]
        : ["finance", "audit-history", ...scope, params],
    queryFn: ({ signal }) => {
      if (!allowed) throw new Error("Audit access is unavailable.");
      return mode === "general"
        ? auditService.getGeneralHistory(params, session, signal)
        : auditService.getFinancialHistory(params, session, signal);
    },
    enabled: allowed,
  });
}

// Retain the existing finance hook's precise result type for its consumers.
export function useFinancialAuditHistory(params: AuditFilters = {}) {
  const { allowed, scope, session } = useAuditScope("financial");
  return useQuery({
    ...auditOptions,
    queryKey: ["finance", "audit-history", ...scope, params],
    queryFn: ({ signal }) => {
      if (!allowed) throw new Error("Audit access is unavailable.");
      return auditService.getFinancialHistory(params, session, signal);
    },
    enabled: allowed,
  });
}

export function useAuthorizationHistory(
  target: DecisionTarget | null,
  page: number,
) {
  const { allowed, scope, session } = useAuditScope("financial");
  return useQuery({
    ...auditOptions,
    queryKey: ["finance", "authorization-history", ...scope, target, page],
    queryFn: ({ signal }) => {
      if (!allowed || !target)
        throw new Error("An authorized financial target is required.");
      return auditService.getAuthorizationHistory(
        target,
        page,
        session,
        signal,
      );
    },
    enabled: allowed && target !== null,
  });
}

export function isAuditDenied(error: unknown): boolean {
  return (
    isAxiosError(error) &&
    (error.response?.status === 401 || error.response?.status === 403)
  );
}
