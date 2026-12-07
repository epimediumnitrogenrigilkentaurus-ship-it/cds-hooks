import { Inject, Injectable } from "@nestjs/common";
import { asc, desc, eq } from "drizzle-orm";
import { DRIZZLE_DB, type DrizzleDb } from "./database";
import {
  hipaaAuditLogs,
  type HipaaAuditRecord,
  type PrefetchStatus,
} from "./schema";

export type { HipaaAuditRecord, PrefetchStatus };

export interface HipaaAuditRecordInput {
  hookInstance: string;
  hookName: string;
  serviceId: string;
  patientId: string;
  userId?: string;
  fhirServer?: string;
  prefetchStatus: PrefetchStatus;
  fallbackUsed: boolean;
  cardsReturned: number;
  latencyMs: number;
}

@Injectable()
export class AuditRepository {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  /**
   * Records a HIPAA audit entry for a CDS Hook execution.
   *
   * TODO (Gap 2 - EMR Webhook Retry Idempotency):
   * Currently performs an unconditional INSERT on every request. When an EMR
   * retries a CDS Hook webhook after a timeout or transient error, the same
   * `hookInstance` UUID is sent again and creates duplicate HIPAA audit rows.
   * Update `src/db/schema.ts` and this method (e.g., with `onConflictDoNothing`
   * or `onConflictDoUpdate`) to deduplicate retries idempotently.
   */
  recordInvocation(input: HipaaAuditRecordInput): {
    inserted: boolean;
    id: number;
  } {
    const row = this.db
      .insert(hipaaAuditLogs)
      .values({
        hookInstance: input.hookInstance,
        hookName: input.hookName,
        serviceId: input.serviceId,
        patientId: input.patientId,
        userId: input.userId ?? null,
        fhirServer: input.fhirServer ?? null,
        prefetchStatus: input.prefetchStatus,
        fallbackUsed: input.fallbackUsed,
        cardsReturned: input.cardsReturned,
        latencyMs: Number(input.latencyMs.toFixed(2)),
      })
      .returning({ id: hipaaAuditLogs.id })
      .get();

    return {
      inserted: true,
      id: row.id,
    };
  }

  listRecent(limit = 50): HipaaAuditRecord[] {
    return this.db
      .select()
      .from(hipaaAuditLogs)
      .orderBy(desc(hipaaAuditLogs.id))
      .limit(limit)
      .all();
  }

  findByHookInstance(hookInstance: string): HipaaAuditRecord[] {
    return this.db
      .select()
      .from(hipaaAuditLogs)
      .where(eq(hipaaAuditLogs.hookInstance, hookInstance))
      .orderBy(asc(hipaaAuditLogs.id))
      .all();
  }
}
