import crypto from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  Condition,
  FhirResource,
  MedicationRequest,
  Patient,
} from "fhir/r4";
import { CdsHook } from "../../common/decorators/cds-hook.decorator";
import type { CDSCard, CDSHookRequest } from "../../types/cdsHooks";
import { extractBundleResources, getConceptDisplay } from "../../types/fhirR4";
import type { CdsHookEvaluator } from "./cds-evaluator.interface";

const SERVICE_SOURCE = {
  label: "CDS Clinical Decision Service (R4)",
  url: "https://cds-hooks.hl7.org/2.0/",
};

function truncateSummary(text: string): string {
  // HL7 CDS Hooks 2.0 requires card.summary to be <= 140 characters.
  if (text.length <= 140) return text;
  return `${text.slice(0, 137)}...`;
}

function formatPatientName(patient: Patient | undefined): string {
  if (!patient?.name?.length) return "Patient";
  const primary = patient.name[0];
  if (primary.text?.trim()) return primary.text.trim();
  const given = primary.given?.join(" ") ?? "";
  const family = primary.family ?? "";
  return `${given} ${family}`.trim() || "Patient";
}

function calculateAge(birthDate?: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())
  ) {
    age--;
  }
  return age >= 0 ? age : null;
}

function getMedicationName(med: MedicationRequest): string {
  if (med.medicationCodeableConcept) {
    return getConceptDisplay(med.medicationCodeableConcept);
  }
  if (med.medicationReference?.display) {
    return med.medicationReference.display;
  }
  return med.medicationReference?.reference ?? "Unnamed Medication";
}

@Injectable()
@CdsHook({
  id: "patient-risk-assessment",
  hook: "patient-view",
  title: "Patient Clinical Risk & Preventive Care",
  description:
    "Evaluates active FHIR R4 conditions and medications on chart open to surface clinical risk and polypharmacy alerts.",
  prefetch: {
    patient: "Patient/{{context.patientId}}",
    conditions:
      "Condition?patient={{context.patientId}}&clinical-status=active",
    medications:
      "MedicationRequest?patient={{context.patientId}}&status=active",
  },
})
export class PatientRiskEvaluator implements CdsHookEvaluator {
  evaluate(
    _request: CDSHookRequest,
    resources: Record<string, FhirResource | undefined>,
    missingKeys: string[]
  ): CDSCard[] {
    const patient = resources.patient as Patient | undefined;
    const conditions = extractBundleResources<Condition>(
      resources.conditions,
      "Condition"
    );
    const medications = extractBundleResources<MedicationRequest>(
      resources.medications,
      "MedicationRequest"
    );

    if (!patient && conditions.length === 0 && medications.length === 0) {
      return [
        {
          uuid: crypto.randomUUID(),
          summary: truncateSummary(
            "Incomplete clinical context: missing FHIR R4 prefetch data"
          ),
          detail:
            `Unable to perform full patient risk stratification because the following ` +
            `FHIR R4 prefetch keys were unavailable: \`${missingKeys.join(", ")}\`.`,
          indicator: "info",
          source: SERVICE_SOURCE,
        },
      ];
    }

    const cards: CDSCard[] = [];
    const patientName = formatPatientName(patient);
    const age = calculateAge(patient?.birthDate);
    const conditionNames = conditions.map((c) => getConceptDisplay(c.code));
    const medNames = medications.map(getMedicationName);

    const highRiskKeywords = [
      "diabetes",
      "hypertension",
      "renal",
      "kidney",
      "heart failure",
      "copd",
      "asthma",
      "atrial fibrillation",
    ];

    const matchedHighRisk = conditionNames.filter((name) =>
      highRiskKeywords.some((kw) => name.toLowerCase().includes(kw))
    );

    const isPolypharmacy = medications.length >= 3;
    const indicator =
      isPolypharmacy || matchedHighRisk.length >= 2 ? "warning" : "info";

    const ageLabel = age !== null ? ` (${age}y)` : "";
    const summary = truncateSummary(
      `Clinical Risk Review for ${patientName}${ageLabel}: ` +
        `${conditions.length} active condition(s), ${medications.length} active medication(s)`
    );

    const detailLines: string[] = [
      `**Patient:** ${patientName}${ageLabel}`,
      `**Active Conditions (${conditions.length}):** ${
        conditionNames.length > 0
          ? conditionNames.slice(0, 6).join(", ")
          : "None recorded"
      }`,
      `**Active Medications (${medications.length}):** ${
        medNames.length > 0 ? medNames.slice(0, 6).join(", ") : "None recorded"
      }`,
    ];

    if (matchedHighRisk.length > 0) {
      detailLines.push(
        `**Chronic Care Flags:** ${matchedHighRisk.join(", ")} — review preventive care & lab monitoring.`
      );
    }

    if (missingKeys.length > 0) {
      detailLines.push(
        `_Note: Partial FHIR context — missing keys: \`${missingKeys.join(", ")}\`._`
      );
    }

    cards.push({
      uuid: crypto.randomUUID(),
      summary,
      detail: detailLines.join("\n\n"),
      indicator,
      source: SERVICE_SOURCE,
    });

    if (isPolypharmacy) {
      cards.push({
        uuid: crypto.randomUUID(),
        summary: truncateSummary(
          `Polypharmacy Alert: ${medications.length} active medications detected`
        ),
        detail:
          `Patient has **${medications.length}** active medication orders ` +
          `(${medNames.slice(0, 5).join(", ")}). Consider medication reconciliation ` +
          `and drug-drug interaction screening.`,
        indicator: "warning",
        source: SERVICE_SOURCE,
      });
    }

    return cards;
  }
}
