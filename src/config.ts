export interface AppConfig {
  port: number;
  logLevel: string;
  auditDbPath: string;
  latencyBudgetMs: number;
  internalFhirBaseUrl: string | null;
  internalFhirToken: string | null;
}

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT ?? 3000);
  const latencyBudgetMs = Number(process.env.CDS_LATENCY_BUDGET_MS ?? 500);

  return {
    port: Number.isFinite(port) ? port : 3000,
    logLevel: process.env.LOG_LEVEL ?? "info",
    auditDbPath: process.env.AUDIT_DB_PATH ?? "./data/audit.db",
    latencyBudgetMs: Number.isFinite(latencyBudgetMs) ? latencyBudgetMs : 500,
    internalFhirBaseUrl: process.env.INTERNAL_FHIR_BASE_URL?.trim() || null,
    internalFhirToken: process.env.INTERNAL_FHIR_TOKEN?.trim() || null,
  };
}

export const config = loadConfig();
