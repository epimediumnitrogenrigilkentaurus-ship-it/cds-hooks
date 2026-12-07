import "reflect-metadata";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import type { INestApplication } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { Test } from "@nestjs/testing";
import type { Bundle, Condition, MedicationRequest, Patient } from "fhir/r4";
import { CdsModule } from "../src/cds/cds.module";
import { AuditRepository } from "../src/db/audit.repository";
import { DatabaseModule } from "../src/db/database.module";
import type {
  CDSDiscoveryResponse,
  CDSHookResponse,
} from "../src/types/cdsHooks";

const SAMPLE_PATIENT: Patient = {
  resourceType: "Patient",
  id: "patient-123",
  name: [{ given: ["Daniel"], family: "Adams" }],
  gender: "male",
  birthDate: "1955-04-12",
};

const SAMPLE_CONDITIONS: Bundle<Condition> = {
  resourceType: "Bundle",
  type: "searchset",
  entry: [
    {
      resource: {
        resourceType: "Condition",
        id: "cond-1",
        subject: { reference: "Patient/patient-123" },
        code: { text: "Type 2 diabetes mellitus" },
      },
    },
    {
      resource: {
        resourceType: "Condition",
        id: "cond-2",
        subject: { reference: "Patient/patient-123" },
        code: { text: "Essential hypertension" },
      },
    },
  ],
};

const SAMPLE_MEDICATIONS: Bundle<MedicationRequest> = {
  resourceType: "Bundle",
  type: "searchset",
  entry: [
    {
      resource: {
        resourceType: "MedicationRequest",
        id: "med-1",
        status: "active",
        intent: "order",
        subject: { reference: "Patient/patient-123" },
        medicationCodeableConcept: { text: "Metformin 500 MG Oral Tablet" },
      },
    },
    {
      resource: {
        resourceType: "MedicationRequest",
        id: "med-2",
        status: "active",
        intent: "order",
        subject: { reference: "Patient/patient-123" },
        medicationCodeableConcept: { text: "Lisinopril 10 MG Oral Tablet" },
      },
    },
    {
      resource: {
        resourceType: "MedicationRequest",
        id: "med-3",
        status: "active",
        intent: "order",
        subject: { reference: "Patient/patient-123" },
        medicationCodeableConcept: { text: "Atorvastatin 20 MG Oral Tablet" },
      },
    },
  ],
};

function startMockFhirServer(delayMs = 20): Promise<{
  server: http.Server;
  baseUrl: string;
  setDelay: (ms: number) => void;
}> {
  let currentDelay = delayMs;

  const server = http.createServer((req, res) => {
    const url = req.url ?? "";

    setTimeout(() => {
      res.setHeader("Content-Type", "application/fhir+json");
      if (url.startsWith("/Patient/")) {
        res.end(JSON.stringify(SAMPLE_PATIENT));
      } else if (url.startsWith("/Condition")) {
        res.end(JSON.stringify(SAMPLE_CONDITIONS));
      } else if (url.startsWith("/MedicationRequest")) {
        res.end(JSON.stringify(SAMPLE_MEDICATIONS));
      } else {
        res.statusCode = 404;
        res.end(JSON.stringify({ resourceType: "OperationOutcome" }));
      }
    }, currentDelay);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        setDelay: (ms: number) => {
          currentDelay = ms;
        },
      });
    });
  });
}

describe("HL7 CDS Hooks 2.0 Service (NestJS + CQRS)", () => {
  let app: INestApplication;
  let auditRepo: AuditRepository;
  let cdsBaseUrl: string;
  let mockFhir: Awaited<ReturnType<typeof startMockFhirServer>>;

  before(async () => {
    mockFhir = await startMockFhirServer(20);

    const moduleRef = await Test.createTestingModule({
      imports: [
        CqrsModule.forRoot(),
        DatabaseModule.forRoot(":memory:"),
        CdsModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ logger: ["warn", "error"] });
    await app.listen(0, "127.0.0.1");

    auditRepo = moduleRef.get(AuditRepository);
    cdsBaseUrl = await app.getUrl();
  });

  after(async () => {
    await app.close();
    await new Promise<void>((resolve) => mockFhir.server.close(() => resolve()));
  });

  it("exposes valid HL7 CDS Hooks 2.0 discovery metadata from @CdsHook decorators", async () => {
    const res = await fetch(`${cdsBaseUrl}/cds-services`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as CDSDiscoveryResponse;
    assert.ok(Array.isArray(body.services));
    assert.ok(body.services.some((s) => s.id === "patient-risk-assessment"));
    assert.ok(body.services.some((s) => s.id === "rx-safety-check"));
  });

  it("evaluates patient-view cards when complete FHIR R4 prefetch is provided", async () => {
    const hookInstance = "11111111-1111-4111-8111-111111111111";
    const res = await fetch(
      `${cdsBaseUrl}/cds-services/patient-risk-assessment`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hook: "patient-view",
          hookInstance,
          context: {
            userId: "Practitioner/dr-smith",
            patientId: "patient-123",
          },
          prefetch: {
            patient: SAMPLE_PATIENT,
            conditions: SAMPLE_CONDITIONS,
            medications: SAMPLE_MEDICATIONS,
          },
        }),
      }
    );

    assert.equal(res.status, 200);
    const body = (await res.json()) as CDSHookResponse;
    assert.equal(body.cards.length, 2);
    assert.match(body.cards[0].summary, /Daniel Adams/);
    assert.match(body.cards[1].summary, /Polypharmacy Alert/);
  });

  it("falls back to FHIR R4 server within 500ms when prefetch payload is missing", async () => {
    mockFhir.setDelay(25);
    const hookInstance = "22222222-2222-4222-8222-222222222222";
    const start = performance.now();

    const res = await fetch(
      `${cdsBaseUrl}/cds-services/patient-risk-assessment`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hook: "patient-view",
          hookInstance,
          fhirServer: mockFhir.baseUrl,
          fhirAuthorization: {
            access_token: "test-smart-token",
            token_type: "Bearer",
          },
          context: {
            userId: "Practitioner/dr-smith",
            patientId: "patient-123",
          },
        }),
      }
    );

    const elapsedMs = performance.now() - start;
    assert.equal(res.status, 200);
    assert.ok(
      elapsedMs < 500,
      `Expected response under 500ms, got ${elapsedMs.toFixed(1)}ms`
    );

    const body = (await res.json()) as CDSHookResponse;
    assert.ok(
      body.cards.some((c) => c.summary.includes("Daniel Adams")),
      `Expected fallback to resolve patient "Daniel Adams", got: ${JSON.stringify(body.cards)}`
    );
    assert.ok(
      body.cards.some((c) => c.summary.includes("Polypharmacy Alert")),
      "Expected fallback to resolve medications and trigger Polypharmacy Alert"
    );

    const auditRows = auditRepo.findByHookInstance(hookInstance);
    assert.equal(auditRows.length, 1);
    assert.equal(auditRows[0].fallbackUsed, true);
  });

  it("respects 500ms latency budget when upstream FHIR fallback server is slow", async () => {
    mockFhir.setDelay(800);
    const hookInstance = "33333333-3333-4333-8333-333333333333";
    const start = performance.now();

    const res = await fetch(
      `${cdsBaseUrl}/cds-services/patient-risk-assessment`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hook: "patient-view",
          hookInstance,
          fhirServer: mockFhir.baseUrl,
          context: {
            userId: "Practitioner/dr-smith",
            patientId: "patient-123",
          },
        }),
      }
    );

    const elapsedMs = performance.now() - start;
    mockFhir.setDelay(20);

    assert.equal(res.status, 200);
    assert.ok(
      elapsedMs < 500,
      `Slow FHIR fallback violated 500ms SLA: took ${elapsedMs.toFixed(1)}ms`
    );

    const auditRows = auditRepo.findByHookInstance(hookInstance);
    assert.equal(auditRows.length, 1);
    assert.equal(
      auditRows[0].fallbackUsed,
      true,
      "Expected service to attempt latency-bounded fallback before timing out gracefully"
    );
  });

  it("prevents duplicate HIPAA audit rows when EMR retries the same webhook hookInstance", async () => {
    const hookInstance = "44444444-4444-4444-8444-444444444444";
    const payload = {
      hook: "patient-view",
      hookInstance,
      context: {
        userId: "Practitioner/dr-jones",
        patientId: "patient-123",
      },
      prefetch: {
        patient: SAMPLE_PATIENT,
        conditions: SAMPLE_CONDITIONS,
        medications: SAMPLE_MEDICATIONS,
      },
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch(
        `${cdsBaseUrl}/cds-services/patient-risk-assessment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      assert.equal(res.status, 200);
    }

    const auditRows = auditRepo.findByHookInstance(hookInstance);
    assert.equal(
      auditRows.length,
      1,
      `Expected exactly 1 idempotent HIPAA audit row for retried hookInstance, found ${auditRows.length}`
    );
  });
});
