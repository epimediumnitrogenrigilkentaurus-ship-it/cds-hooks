import { Command } from "@nestjs/cqrs";
import type { PrefetchStatus } from "../../../db/audit.repository";
import type { CDSHookRequest, CDSHookResponse } from "../../../types/cdsHooks";

export interface ExecuteCdsHookResult {
  response: CDSHookResponse;
  prefetchStatus: PrefetchStatus;
  fallbackUsed: boolean;
  latencyMs: number;
}

export class ExecuteCdsHookCommand extends Command<ExecuteCdsHookResult> {
  constructor(
    public readonly serviceId: string,
    public readonly request: CDSHookRequest,
    public readonly requestStartMs: number,
    public readonly latencyBudgetMs: number
  ) {
    super();
  }
}
