import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { LatencyBudgetInterceptor } from "../common/interceptors/latency-budget.interceptor";
import { CdsController } from "./cds.controller";
import { CdsHookExecutedHandler } from "./cqrs/handlers/cds-hook-executed.handler";
import { ExecuteCdsHookHandler } from "./cqrs/handlers/execute-cds-hook.handler";
import { GetAuditLogsHandler } from "./cqrs/handlers/get-audit-logs.handler";
import { GetCdsServicesHandler } from "./cqrs/handlers/get-cds-services.handler";
import { RecordHipaaAuditHandler } from "./cqrs/handlers/record-hipaa-audit.handler";
import { PatientRiskEvaluator } from "./evaluators/patient-risk.evaluator";
import { RxSafetyEvaluator } from "./evaluators/rx-safety.evaluator";
import { CdsRegistryService } from "./services/cds-registry.service";
import { FhirClientService } from "./services/fhir-client.service";
import { PrefetchResolverService } from "./services/prefetch-resolver.service";

const CommandHandlers = [ExecuteCdsHookHandler, RecordHipaaAuditHandler];
const QueryHandlers = [GetCdsServicesHandler, GetAuditLogsHandler];
const EventHandlers = [CdsHookExecutedHandler];
const Evaluators = [PatientRiskEvaluator, RxSafetyEvaluator];

@Module({
  imports: [CqrsModule],
  controllers: [CdsController],
  providers: [
    LatencyBudgetInterceptor,
    FhirClientService,
    PrefetchResolverService,
    CdsRegistryService,
    ...Evaluators,
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
  ],
})
export class CdsModule {}
