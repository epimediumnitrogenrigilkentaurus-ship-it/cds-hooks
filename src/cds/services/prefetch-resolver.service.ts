import { Injectable, Logger } from "@nestjs/common";
import type { FhirResource } from "fhir/r4";
import type { PrefetchStatus } from "../../db/audit.repository";
import type {
  CDSHookRequest,
  CDSServiceDefinition,
} from "../../types/cdsHooks";
import { FhirClientService } from "./fhir-client.service";

export interface ResolvedPrefetchResult {
  resources: Record<string, FhirResource | undefined>;
  prefetchStatus: PrefetchStatus;
  missingKeys: string[];
  fallbackUsed: boolean;
  fallbackTimedOut: boolean;
}

@Injectable()
export class PrefetchResolverService {
  private readonly logger = new Logger(PrefetchResolverService.name);

  constructor(private readonly fhirClient: FhirClientService) {}

  /**
   * Resolves required FHIR R4 resources for a CDS Hook invocation.
   *
   * TODO (Gap 1 - Missing FHIR R4 Prefetch Fallback within 500ms SLA):
   * Currently, this method ONLY reads from `request.prefetch`.
   * Per HL7 CDS Hooks 2.0, an EHR may omit `prefetch` entirely or leave specific
   * keys null/undefined. When keys are missing:
   *   1. Determine whether a fallback FHIR endpoint is available
   *      (`request.fhirServer` or `config.internalFhirBaseUrl`).
   *   2. Check the remaining latency budget against `latencyBudgetMs` (500ms)
   *      using `requestStartMs` (reserving headroom for clinical evaluation + audit).
   *   3. Decide whether to attempt fallback; if so, fetch missing resources in
   *      parallel via `this.fhirClient.expandPrefetchTemplate` +
   *      `this.fhirClient.fetchFhirResource` with an AbortController timeout so
   *      total response time stays strictly under 500ms.
   *   4. Set `fallbackUsed = true` when fallback calls are made, and degrade
   *      gracefully (setting `fallbackTimedOut = true`) if upstream is too slow.
   */
  async resolve(
    service: CDSServiceDefinition,
    request: CDSHookRequest,
    _requestStartMs: number,
    _latencyBudgetMs: number
  ): Promise<ResolvedPrefetchResult> {
    void this.fhirClient; // Ready for Step 2 fallback implementation

    const declaredTemplates = service.prefetch ?? {};
    const requiredKeys = Object.keys(declaredTemplates);
    const incomingPrefetch = request.prefetch ?? {};

    const resources: Record<string, FhirResource | undefined> = {};
    const missingKeys: string[] = [];

    for (const key of requiredKeys) {
      const resource = incomingPrefetch[key];
      if (resource && typeof resource === "object" && resource.resourceType) {
        resources[key] = resource;
      } else {
        resources[key] = undefined;
        missingKeys.push(key);
      }
    }

    let prefetchStatus: PrefetchStatus = "complete";
    if (missingKeys.length > 0 && missingKeys.length === requiredKeys.length) {
      prefetchStatus = "missing";
    } else if (missingKeys.length > 0) {
      prefetchStatus = "partial";
    }

    if (missingKeys.length > 0) {
      this.logger.warn(
        `service=${service.id} hookInstance=${request.hookInstance} ` +
          `prefetchStatus=${prefetchStatus} missingKeys=[${missingKeys.join(",")}] — ` +
          `FHIR fallback not implemented`
      );
    }

    return {
      resources,
      prefetchStatus,
      missingKeys,
      fallbackUsed: false,
      fallbackTimedOut: false,
    };
  }
}
