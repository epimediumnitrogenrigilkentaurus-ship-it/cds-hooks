import { Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { CDS_HOOK_METADATA } from "../../common/decorators/cds-hook.decorator";
import type { CDSServiceDefinition } from "../../types/cdsHooks";
import type { CdsHookEvaluator } from "../evaluators/cds-evaluator.interface";
import { PatientRiskEvaluator } from "../evaluators/patient-risk.evaluator";
import { RxSafetyEvaluator } from "../evaluators/rx-safety.evaluator";

export interface RegisteredCdsService {
  definition: CDSServiceDefinition;
  evaluator: CdsHookEvaluator;
}

/**
 * Discovers @CdsHook-decorated clinical evaluators using NestJS Reflector
 * so GET /cds-services and POST /cds-services/:id share a single source of truth.
 */
@Injectable()
export class CdsRegistryService {
  private readonly registry = new Map<string, RegisteredCdsService>();

  constructor(
    private readonly reflector: Reflector,
    patientRiskEvaluator: PatientRiskEvaluator,
    rxSafetyEvaluator: RxSafetyEvaluator
  ) {
    for (const evaluator of [patientRiskEvaluator, rxSafetyEvaluator]) {
      const definition = this.reflector.get<CDSServiceDefinition>(
        CDS_HOOK_METADATA,
        evaluator.constructor
      );
      if (definition) {
        this.registry.set(definition.id, { definition, evaluator });
      }
    }
  }

  listDefinitions(): CDSServiceDefinition[] {
    return Array.from(this.registry.values()).map((entry) => entry.definition);
  }

  getById(serviceId: string): RegisteredCdsService | undefined {
    return this.registry.get(serviceId);
  }
}
