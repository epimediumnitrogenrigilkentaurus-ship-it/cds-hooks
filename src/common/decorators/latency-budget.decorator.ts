import { SetMetadata } from "@nestjs/common";

export const LATENCY_BUDGET_METADATA = "cds:latency:budget_ms";

/**
 * Method or class decorator specifying the maximum allowed latency SLA (in ms)
 * for a CDS Hooks endpoint. Enforced/logged by LatencyBudgetInterceptor.
 */
export const LatencyBudget = (maxMs = 500): MethodDecorator & ClassDecorator =>
  SetMetadata(LATENCY_BUDGET_METADATA, maxMs);
