/**
 * Simulates EMR webhook traffic against the running local CDS Hooks service:
 *   1. A `patient-view` hook with MISSING FHIR R4 prefetch (pointing to the
 *      public SMART on FHIR R4 sandbox server).
 *   2. Three EMR webhook retries sharing the same `hookInstance` UUID.
 *
 * Usage:
 *   npx tsx scripts/simulate-emr.ts [baseUrl]
 */
import crypto from "node:crypto";

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");

async function main(): Promise<void> {
  console.log(`Target CDS Hooks Service: ${baseUrl}\n`);

  // 1. Missing prefetch scenario
  const missingPrefetchInstance = crypto.randomUUID();
  console.log(
    `1) Sending patient-view with MISSING prefetch (hookInstance=${missingPrefetchInstance})...`
  );
  const t0 = performance.now();
  const res1 = await fetch(`${baseUrl}/cds-services/patient-risk-assessment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hook: "patient-view",
      hookInstance: missingPrefetchInstance,
      fhirServer: "https://r4.smarthealthit.org",
      context: {
        userId: "Practitioner/smart-Practitioner-71614502",
        patientId: "smart-1288992",
      },
    }),
  });
  const body1 = await res1.json();
  console.log(
    `   HTTP ${res1.status} in ${(performance.now() - t0).toFixed(1)}ms ->`,
    JSON.stringify(body1, null, 2)
  );

  // 2. EMR webhook retry scenario (3 identical deliveries)
  const retryHookInstance = crypto.randomUUID();
  console.log(
    `\n2) Sending 3 EMR webhook retries with identical hookInstance=${retryHookInstance}...`
  );
  const retryPayload = {
    hook: "patient-view",
    hookInstance: retryHookInstance,
    context: {
      userId: "Practitioner/dr-smith",
      patientId: "patient-retry-demo",
    },
    prefetch: {
      patient: {
        resourceType: "Patient",
        id: "patient-retry-demo",
        name: [{ given: ["Jane"], family: "Doe" }],
        birthDate: "1968-09-21",
      },
      conditions: {
        resourceType: "Bundle",
        type: "searchset",
        entry: [
          {
            resource: {
              resourceType: "Condition",
              code: { text: "Essential hypertension" },
            },
          },
        ],
      },
      medications: {
        resourceType: "Bundle",
        type: "searchset",
        entry: [
          {
            resource: {
              resourceType: "MedicationRequest",
              status: "active",
              medicationCodeableConcept: { text: "Lisinopril 10 MG" },
            },
          },
        ],
      },
    },
  };

  for (let i = 1; i <= 3; i++) {
    const start = performance.now();
    const res = await fetch(`${baseUrl}/cds-services/patient-risk-assessment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(retryPayload),
    });
    console.log(
      `   Retry #${i}: HTTP ${res.status} in ${(performance.now() - start).toFixed(1)}ms`
    );
  }

  console.log(
    "\nInspect HIPAA audit records with:\n  npm run db:inspect\n"
  );
}

main().catch((err) => {
  console.error("Simulation failed:", err);
  process.exit(1);
});
