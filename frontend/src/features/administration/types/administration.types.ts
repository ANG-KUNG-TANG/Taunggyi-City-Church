export interface AdministrationSummary {
  staff: {
    total: number;
    active: number;
    inactive: number;
  };

  roles: string[];

  audit_events: number;

  system: {
    application: string;
    api_version: string;
    timezone: string;
    server_time: string;
    database_engine: string;
  };
}

export interface GeneralAuditEvent {
  id: string;
  actor_id: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  occurred_at: string;
}

export interface GeneralAuditResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: GeneralAuditEvent[];
}
