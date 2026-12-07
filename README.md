# CDS Hooks 2.0 Service (NestJS + CQRS + Drizzle ORM)

A NestJS / TypeScript Clinical Decision Support (CDS) microservice implementing the [HL7 CDS Hooks 2.0](https://cds-hooks.hl7.org/2.0/) specification using the **CQRS pattern** (`@nestjs/cqrs`), custom decorators, `fhir/r4` types, and **Drizzle ORM** with SQLite-backed HIPAA audit logging.

> **Status: Work in Progress (Initial Service)**
> The NestJS modules, CQRS buses, custom decorators (`@CdsHook`, `@LatencyBudget`, `@HipaaAudit`), clinical evaluators, and Drizzle audit persistence are wired up. Two production-readiness gaps remain before go-live (see **Known Gaps** below).

## Architecture (CQRS + Decorators)

- **Custom Decorators (`src/common/decorators/`)**:
  - `@CdsHook(...)`: Declaratively registers HL7 CDS Hooks 2.0 discovery metadata & FHIR R4 prefetch templates directly on clinical evaluators (`PatientRiskEvaluator`, `RxSafetyEvaluator`).
  - `@LatencyBudget(500)`: Declares the 500ms SLA budget enforced/logged by `LatencyBudgetInterceptor`.
  - `@HipaaAudit()`: Marks PHI-touching endpoints/handlers subject to HIPAA audit persistence.
- **CQRS Layer (`src/cds/cqrs/`)**:
  - **Queries (`QueryBus`)**: `GetCdsServicesQuery`, `GetAuditLogsQuery`
  - **Commands (`CommandBus`)**: `ExecuteCdsHookCommand`, `RecordHipaaAuditCommand`
  - **Events (`EventBus`)**: `CdsHookExecutedEvent`

## Endpoints

| Method | Path | CQRS Operation |
| --- | --- | --- |
| `GET` | `/health` | Service health & latency budget metadata |
| `GET` | `/cds-services` | `GetCdsServicesQuery` — HL7 CDS Hooks 2.0 discovery |
| `POST` | `/cds-services/patient-risk-assessment` | `ExecuteCdsHookCommand` (`patient-view`) |
| `POST` | `/cds-services/rx-safety-check` | `ExecuteCdsHookCommand` (`order-select`) |
| `GET` | `/admin/audit-logs` | `GetAuditLogsQuery` — inspect recent HIPAA audit records |

## Known Gaps (TODO)

1. **Missing FHIR R4 Prefetch Fallback (`src/cds/services/prefetch-resolver.service.ts`, `src/cds/services/fhir-client.service.ts`)**
   - Currently, `PrefetchResolverService.resolve()` assumes the EMR always populates all requested `prefetch` keys.
   - When `prefetch` is omitted or incomplete, the service degrades silently without fetching missing FHIR R4 resources from `fhirServer` (or an internal FHIR fallback).
   - Fallback requests must enforce the **500ms latency budget** (`@LatencyBudget(500)` / `CDS_LATENCY_BUDGET_MS`) so slow upstream FHIR servers never violate EHR responsiveness SLAs.

2. **Duplicate HIPAA Audit Entries on EMR Webhook Retries (`src/db/schema.ts`, `src/db/audit.repository.ts`)**
   - EMR webhooks retry on transient network failures using the same `hookInstance` UUID.
   - Currently, the Drizzle schema for `hipaa_audit_logs` has no uniqueness constraint or conflict handling, resulting in duplicate HIPAA audit rows for retried invocations.
   - After updating `src/db/schema.ts`, run `npm run db:generate` (or `npm run db:push`) to apply the schema changes.

## Quick Start

```bash
npm install
npm run dev
```

Run tests to observe current baseline behavior (2 passing, 3 failing for missing prefetch fallback, 500ms slow-upstream timeout guard, and audit deduplication):

```bash
npm test
```

## Live Validation with DevTunnel & CDS Hooks Sandbox

1. Start the local service:
   ```bash
   npm run dev
   ```
2. Expose port `3000` publicly with DevTunnel:
   ```bash
   devtunnel host -p 3000 --allow-anonymous
   ```
3. Open the official [HL7 CDS Hooks Sandbox](https://sandbox.cds-hooks.org):
   - Click the settings gear (**Configure CDS Services** → **Add CDS Services**).
   - Enter `https://<your-devtunnel-url>/cds-services`.
   - Switch patients (`patient-view`) or select a medication in **Rx View** (`order-select`) to inspect live cards.
4. Inspect local audit database and latency metrics:
   ```bash
   npm run db:inspect
   ```
