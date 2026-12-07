import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { AuditRepository } from "../../../db/audit.repository";
import {
  RecordHipaaAuditCommand,
  type RecordHipaaAuditResult,
} from "../commands/record-hipaa-audit.command";

@CommandHandler(RecordHipaaAuditCommand)
export class RecordHipaaAuditHandler
  implements ICommandHandler<RecordHipaaAuditCommand, RecordHipaaAuditResult>
{
  constructor(private readonly auditRepo: AuditRepository) {}

  async execute(
    command: RecordHipaaAuditCommand
  ): Promise<RecordHipaaAuditResult> {
    return this.auditRepo.recordInvocation(command.payload);
  }
}
