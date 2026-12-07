import type { AxiosRequestConfig } from "axios";
import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import type {
  FinancialAuditRecord,
  PaginatedResponse,
} from "@/features/finance/types/finance.types";
import type {
  AuditFilters,
  AuditMetadata,
  DecisionResponse,
  DecisionTarget,
} from "../types/audit.types";

type SessionConfig = AxiosRequestConfig & {
  expectedAuthSessionVersion: number;
};

async function read<T>(
  url: string,
  params: object,
  session: number,
  signal?: AbortSignal,
): Promise<T> {
  function assertCurrent() {
    if (getAuthSessionVersion() !== session || signal?.aborted) {
      throw new Error("The audit request is no longer current.");
    }
  }
  assertCurrent();
  const config: SessionConfig = {
    params,
    signal,
    expectedAuthSessionVersion: session,
  };
  const response = await apiClient.get<T>(url, config);
  assertCurrent();
  return response.data;
}

export const auditService = {
  getGeneralHistory(
    params: AuditFilters,
    session: number,
    signal?: AbortSignal,
  ) {
    return read<PaginatedResponse<AuditMetadata>>(
      API_ENDPOINTS.administration.auditLogs,
      params,
      session,
      signal,
    );
  },
  getFinancialHistory(
    params: AuditFilters,
    session: number,
    signal?: AbortSignal,
  ) {
    return read<PaginatedResponse<FinancialAuditRecord>>(
      API_ENDPOINTS.finance.auditHistory,
      params,
      session,
      signal,
    );
  },
  getAuthorizationHistory(
    target: DecisionTarget,
    page: number,
    session: number,
    signal?: AbortSignal,
  ) {
    return read<DecisionResponse>(
      API_ENDPOINTS.finance.authorizationHistory,
      { ...target, page, page_size: 20 },
      session,
      signal,
    );
  },
};
