import { SetMetadata } from "@nestjs/common";
import type { CDSServiceDefinition } from "../../types/cdsHooks";

export const CDS_HOOK_METADATA = "cds:hook:definition";

/**
 * Class decorator that declaratively registers an HL7 CDS Hooks 2.0 service
 * definition (id, hook type, title, description, and FHIR R4 prefetch templates)
 * on a NestJS provider / clinical evaluator.
 */
export const CdsHook = (definition: CDSServiceDefinition): ClassDecorator =>
  SetMetadata(CDS_HOOK_METADATA, definition);
