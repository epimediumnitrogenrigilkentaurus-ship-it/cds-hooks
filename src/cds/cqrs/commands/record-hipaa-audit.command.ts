import { Command } from "@nestjs/cqrs";
import type { HipaaAuditRecordInput } from "../../../db/audit.repository";

export interface RecordHipaaAuditResult {
  inserted: boolean;
  id: number;
}

export class RecordHipaaAuditCommand extends Command<RecordHipaaAuditResult> {
  constructor(public readonly payload: HipaaAuditRecordInput) {
    super();
  }
}
