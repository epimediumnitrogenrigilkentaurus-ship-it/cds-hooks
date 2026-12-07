import { BadRequestException, NotFoundException } from "@nestjs/common";
import { CommandBus, CommandHandler, EventBus, ICommandHandler } from "@nestjs/cqrs";
import { HipaaAudit } from "../../../common/decorators/hipaa-audit.decorator";
import { CdsRegistryService } from "../../services/cds-registry.service";
import { PrefetchResolverService } from "../../services/prefetch-resolver.service";
import {
  ExecuteCdsHookCommand,
  type ExecuteCdsHookResult,
} from "../commands/execute-cds-hook.command";
import { RecordHipaaAuditCommand } from "../commands/record-hipaa-audit.command";
import { CdsHookExecutedEvent } from "../events/cds-hook-executed.event";

@HipaaAudit()
@CommandHandler(ExecuteCdsHookCommand)
export class ExecuteCdsHookHandler
  implements ICommandHandler<ExecuteCdsHookCommand, ExecuteCdsHookResult>
{
  constructor(
    private readonly registry: CdsRegistryService,
    private readonly prefetchResolver: PrefetchResolverService,
    private readonly commandBus: CommandBus,
    private readonly eventBus: EventBus
  ) {}

  async execute(command: ExecuteCdsHookCommand): Promise<ExecuteCdsHookResult> {
    const { serviceId, request, requestStartMs, latencyBudgetMs } = command;

    const registered = this.registry.getById(serviceId);
    if (!registered) {
      throw new NotFoundException(`CDS service "${serviceId}" not found.`);
    }

    const { definition, evaluator } = registered;
    if (request.hook !== definition.hook) {
      throw new BadRequestException(
        `Hook mismatch: service "${definition.id}" handles "${definition.hook}", received "${request.hook}".`
      );
    }

    const resolved = await this.prefetchResolver.resolve(
      definition,
      request,
      requestStartMs,
      latencyBudgetMs
    );

    const cards = evaluator.evaluate(
      request,
      resolved.resources,
      resolved.missingKeys
    );

    const latencyMs = performance.now() - requestStartMs;

    // Dispatch CQRS command for HIPAA audit persistence
    await this.commandBus.execute(
      new RecordHipaaAuditCommand({
        hookInstance: request.hookInstance,
        hookName: request.hook,
        serviceId: definition.id,
        patientId: request.context.patientId,
        userId: request.context.userId,
        fhirServer: request.fhirServer,
        prefetchStatus: resolved.prefetchStatus,
        fallbackUsed: resolved.fallbackUsed,
        cardsReturned: cards.length,
        latencyMs,
      })
    );

    this.eventBus.publish(
      new CdsHookExecutedEvent(
        definition.id,
        request.hook,
        request.hookInstance,
        resolved.prefetchStatus,
        resolved.fallbackUsed,
        cards.length,
        latencyMs
      )
    );

    return {
      response: { cards },
      prefetchStatus: resolved.prefetchStatus,
      fallbackUsed: resolved.fallbackUsed,
      latencyMs,
    };
  }
}
