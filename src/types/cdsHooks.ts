import type { Bundle, FhirResource } from "fhir/r4";

/**
 * HL7 CDS Hooks 2.0 Specification Types
 * Reference: https://cds-hooks.hl7.org/2.0/
 */

export type CDSCardIndicator = "info" | "warning" | "critical";

export interface CDSServiceDefinition {
  hook: string;
  id: string;
  title?: string;
  description: string;
  prefetch?: Record<string, string>;
  usageRequirements?: string;
}

export interface CDSDiscoveryResponse {
  services: CDSServiceDefinition[];
}

export interface FHIRAuthorization {
  access_token: string;
  token_type: "Bearer" | string;
  expires_in?: number;
  scope?: string;
  subject?: string;
  patient?: string;
}

export interface CDSHookContext {
  userId?: string;
  patientId: string;
  encounterId?: string;
  selections?: string[];
  draftOrders?: Bundle;
  [key: string]: unknown;
}

export interface CDSHookRequest {
  hook: string;
  hookInstance: string;
  fhirServer?: string;
  fhirAuthorization?: FHIRAuthorization;
  context: CDSHookContext;
  prefetch?: Record<string, FhirResource | null | undefined>;
}

export interface CDSSource {
  label: string;
  url?: string;
  icon?: string;
  topic?: {
    system?: string;
    code?: string;
    display?: string;
  };
}

export interface CDSLink {
  label: string;
  url: string;
  type: "absolute" | "smart";
  appContext?: string;
}

export interface CDSSuggestion {
  label: string;
  uuid?: string;
  isRecommended?: boolean;
  actions?: Array<{
    type: "create" | "update" | "delete";
    description: string;
    resource?: FhirResource;
    resourceId?: string;
  }>;
}

export interface CDSCard {
  uuid?: string;
  summary: string;
  detail?: string;
  indicator: CDSCardIndicator;
  source: CDSSource;
  suggestions?: CDSSuggestion[];
  selectionBehavior?: "at-most-one" | "any";
  links?: CDSLink[];
}

export interface CDSHookResponse {
  cards: CDSCard[];
  systemActions?: Array<{
    type: "create" | "update" | "delete";
    description: string;
    resource?: FhirResource;
    resourceId?: string;
  }>;
}
