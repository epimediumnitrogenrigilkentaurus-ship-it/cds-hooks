import type {
  Bundle,
  CodeableConcept,
  FhirResource,
  Resource,
} from "fhir/r4";

export type {
  AllergyIntolerance,
  Bundle,
  CodeableConcept,
  Condition,
  FhirResource,
  MedicationRequest,
  Observation,
  Patient,
  Resource,
} from "fhir/r4";

/**
 * Extracts typed FHIR R4 resources from either a searchset Bundle
 * or a single resource returned in a CDS Hooks prefetch payload.
 */
export function extractBundleResources<T extends Resource>(
  resource: FhirResource | Resource | null | undefined,
  expectedType?: T["resourceType"]
): T[] {
  if (!resource) {
    return [];
  }

  if (resource.resourceType === "Bundle") {
    const bundle = resource as Bundle<T>;
    const entries = bundle.entry ?? [];
    return entries
      .map((entry) => entry.resource)
      .filter((res): res is T => {
        if (!res) return false;
        return expectedType ? res.resourceType === expectedType : true;
      });
  }

  if (!expectedType || resource.resourceType === expectedType) {
    return [resource as T];
  }

  return [];
}

/**
 * Returns the human-readable display string from a FHIR R4 CodeableConcept.
 */
export function getConceptDisplay(
  concept: CodeableConcept | undefined,
  fallback = "Unknown"
): string {
  if (!concept) return fallback;
  if (concept.text?.trim()) return concept.text.trim();
  const coding = concept.coding?.find((c) => c.display || c.code);
  return coding?.display ?? coding?.code ?? fallback;
}
