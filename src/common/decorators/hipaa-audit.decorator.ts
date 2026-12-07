import { SetMetadata } from "@nestjs/common";

export const HIPAA_AUDIT_METADATA = "cds:hipaa:audit";

/**
 * Declarative decorator marking an endpoint or CQRS handler as PHI-touching
 * and subject to idempotent HIPAA audit logging.
 */
export const HipaaAudit = (): MethodDecorator & ClassDecorator =>
  SetMetadata(HIPAA_AUDIT_METADATA, true);
