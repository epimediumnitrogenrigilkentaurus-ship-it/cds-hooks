import { Injectable } from "@nestjs/common";
import type { FhirResource } from "fhir/r4";
import type { CDSHookContext } from "../../types/cdsHooks";

@Injectable()
export class FhirClientService {
  /**
   * Expands a CDS Hooks prefetch template (e.g. "Patient/{{context.patientId}}")
   * using values from the hook request context.
   * Returns null if any referenced context token is missing.
   */
  expandPrefetchTemplate(
    template: string,
    context: CDSHookContext
  ): string | null {
    let missingToken = false;

    const expanded = template.replace(
      /\{\{\s*context\.([a-zA-Z0-9_]+)\s*\}\}/g,
      (_match, key: string) => {
        const value = context[key];
        if (typeof value !== "string" || value.trim() === "") {
          missingToken = true;
          return "";
        }
        return encodeURIComponent(value.trim());
      }
    );

    return missingToken ? null : expanded;
  }

  /**
   * Basic FHIR R4 HTTP client helper.
   *
   * TODO (Gap 1 - Latency-Bounded FHIR Fallback):
   * - Add AbortController / AbortSignal timeout enforcement so calls never
   *   exceed the remaining 500ms latency budget.
   * - Handle non-2xx responses and network aborts gracefully without throwing
   *   unhandled errors into the hook response path.
   */
  async fetchFhirResource(
    fhirBaseUrl: string,
    resourcePath: string,
    accessToken?: string
  ): Promise<FhirResource | null> {
    const normalizedBase = fhirBaseUrl.replace(/\/+$/, "");
    const normalizedPath = resourcePath.replace(/^\/+/, "");
    const url = `${normalizedBase}/${normalizedPath}`;

    const headers: Record<string, string> = {
      Accept: "application/fhir+json, application/json",
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as FhirResource;
  }
}
