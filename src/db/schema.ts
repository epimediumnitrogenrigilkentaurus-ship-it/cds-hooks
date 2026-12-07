import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export type PrefetchStatus = "complete" | "partial" | "missing";

/**
 * Initial HIPAA Audit Log Schema (v1 — Drizzle ORM / SQLite)
 * Tracks CDS Hook invocations involving Protected Health Information (PHI).
 *
 * TODO (Gap 2 - EMR Webhook Retry Idempotency):
 *   1. Add a unique constraint / uniqueIndex on (hookInstance, serviceId)
 *      (or an explicit idempotencyKey column) to prevent duplicate HIPAA
 *      audit rows when an EMR retries webhook deliveries.
 *   2. Consider tracking deduplication metadata (e.g., retryCount, lastSeenAt,
 *      or requestHash) and generating a new migration with `npm run db:generate`
 *      (or pushing directly with `npm run db:push`).
 */
export const hipaaAuditLogs = sqliteTable(
  "hipaa_audit_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    hookInstance: text("hook_instance").notNull(),
    hookName: text("hook_name").notNull(),
    serviceId: text("service_id").notNull(),
    patientId: text("patient_id").notNull(),
    userId: text("user_id"),
    fhirServer: text("fhir_server"),
    prefetchStatus: text("prefetch_status").$type<PrefetchStatus>().notNull(),
    fallbackUsed: integer("fallback_used", { mode: "boolean" })
      .notNull()
      .default(false),
    cardsReturned: integer("cards_returned").notNull().default(0),
    latencyMs: real("latency_ms").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    index("idx_hipaa_audit_patient_id").on(table.patientId),
    index("idx_hipaa_audit_hook_instance").on(table.hookInstance),
  ]
);

export type HipaaAuditRecord = typeof hipaaAuditLogs.$inferSelect;
export type NewHipaaAuditRecord = typeof hipaaAuditLogs.$inferInsert;
