import type { PrefetchStatus } from "../../../db/audit.repository";

export class CdsHookExecutedEvent {
  constructor(
    public readonly serviceId: string,
    public readonly hookName: string,
    public readonly hookInstance: string,
    public readonly prefetchStatus: PrefetchStatus,
    public readonly fallbackUsed: boolean,
    public readonly cardsReturned: number,
    public readonly latencyMs: number
  ) {}
}
