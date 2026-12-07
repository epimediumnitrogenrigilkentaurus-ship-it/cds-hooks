import crypto from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  AllergyIntolerance,
  FhirResource,
  MedicationRequest,
  Observation,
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
  if (text.length <= 140) return text;
  return `${text.slice(0, 137)}...`;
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
  id: "rx-safety-check",
  hook: "order-select",
  title: "Medication Order Safety Check",
  description:
    "Evaluates draft medication orders against active FHIR R4 allergies and recent laboratory observations.",
  prefetch: {
    patient: "Patient/{{context.patientId}}",
    allergies: "AllergyIntolerance?patient={{context.patientId}}",
    observations:
      "Observation?patient={{context.patientId}}&category=laboratory",
  },
})
export class RxSafetyEvaluator implements CdsHookEvaluator {
  evaluate(
    request: CDSHookRequest,
    resources: Record<string, FhirResource | undefined>,
    missingKeys: string[]
  ): CDSCard[] {
    const allergies = extractBundleResources<AllergyIntolerance>(
      resources.allergies,
      "AllergyIntolerance"
    );
    const observations = extractBundleResources<Observation>(
      resources.observations,
      "Observation"
    );
    const draftOrders = extractBundleResources<MedicationRequest>(
      request.context.draftOrders,
      "MedicationRequest"
    );

    if (
      missingKeys.includes("allergies") &&
      missingKeys.includes("observations")
    ) {
      return [
        {
          uuid: crypto.randomUUID(),
          summary: truncateSummary(
            "Medication safety check incomplete: missing FHIR R4 allergy and lab data"
          ),
          detail:
            `Cannot verify allergy conflicts or renal dosing without FHIR R4 ` +
            `AllergyIntolerance and Observation resources (missing: \`${missingKeys.join(", ")}\`).`,
          indicator: "warning",
          source: SERVICE_SOURCE,
        },
      ];
    }

    const cards: CDSCard[] = [];
    const allergyNames = allergies.map((a) => getConceptDisplay(a.code));
    const draftMedNames = draftOrders.map(getMedicationName);

    for (const medName of draftMedNames) {
      const medLower = medName.toLowerCase();
      const matchedAllergy = allergyNames.find((allergy) => {
        const allergyLower = allergy.toLowerCase();
        return (
          allergyLower !== "unknown" &&
          (medLower.includes(allergyLower) || allergyLower.includes(medLower))
        );
      });

      if (matchedAllergy) {
        cards.push({
          uuid: crypto.randomUUID(),
          summary: truncateSummary(
            `Allergy Conflict: Draft order "${medName}" matches documented allergy`
          ),
          detail:
            `Patient has a documented allergy to **${matchedAllergy}**. ` +
            `Review draft order **${medName}** before signing.`,
          indicator: "critical",
          source: SERVICE_SOURCE,
        });
      }
    }

    const renalAlertObs = observations.find((obs) => {
      const name = getConceptDisplay(obs.code).toLowerCase();
      const val = obs.valueQuantity?.value;
      if (typeof val !== "number") return false;
      if (name.includes("egfr") || name.includes("glomerular filtration")) {
        return val < 60;
      }
      if (name.includes("creatinine")) {
        return val > 1.3;
      }
      return false;
    });

    if (renalAlertObs) {
      const obsLabel = getConceptDisplay(renalAlertObs.code);
      const obsVal = renalAlertObs.valueQuantity?.value;
      const obsUnit = renalAlertObs.valueQuantity?.unit ?? "";
      cards.push({
        uuid: crypto.randomUUID(),
        summary: truncateSummary(
          `Renal Dosing Advisory: ${obsLabel} ${obsVal} ${obsUnit}`.trim()
        ),
        detail:
          `Recent laboratory result shows **${obsLabel}: ${obsVal} ${obsUnit}**. ` +
          `Verify renal dose adjustments for newly selected medication orders.`,
        indicator: "warning",
        source: SERVICE_SOURCE,
      });
    }

    if (cards.length === 0) {
      cards.push({
        uuid: crypto.randomUUID(),
        summary: truncateSummary(
          `Rx Safety Check Passed (${allergies.length} allergy, ${observations.length} lab records reviewed)`
        ),
        detail:
          `Reviewed **${draftMedNames.length || 1}** draft order(s) against ` +
          `**${allergies.length}** documented allergy record(s) and ` +
          `**${observations.length}** recent lab observation(s). No immediate conflicts detected.`,
        indicator: "info",
        source: SERVICE_SOURCE,
      });
    }

    return cards;
  }
}
