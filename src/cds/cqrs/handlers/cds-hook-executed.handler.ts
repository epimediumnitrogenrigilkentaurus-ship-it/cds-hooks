import { Logger } from "@nestjs/common";
import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { CdsHookExecutedEvent } from "../events/cds-hook-executed.event";

@EventsHandler(CdsHookExecutedEvent)
export class CdsHookExecutedHandler
  implements IEventHandler<CdsHookExecutedEvent>
{
  private readonly logger = new Logger(CdsHookExecutedHandler.name);

  handle(event: CdsHookExecutedEvent): void {
    this.logger.log(
      `service=${event.serviceId} hook=${event.hookName} ` +
        `hookInstance=${event.hookInstance} prefetch=${event.prefetchStatus} ` +
        `fallbackUsed=${event.fallbackUsed} cards=${event.cardsReturned} ` +
        `latencyMs=${event.latencyMs.toFixed(1)}`
    );
  }
}
