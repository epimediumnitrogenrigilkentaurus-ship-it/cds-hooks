import type { FhirResource } from "fhir/r4";
import type { CDSCard, CDSHookRequest } from "../../types/cdsHooks";

export interface CdsHookEvaluator {
  evaluate(
    request: CDSHookRequest,
    resources: Record<string, FhirResource | undefined>,
    missingKeys: string[]
  ): CDSCard[];
}
