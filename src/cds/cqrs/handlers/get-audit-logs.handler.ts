import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { AuditRepository } from "../../../db/audit.repository";
import {
  GetAuditLogsQuery,
  type GetAuditLogsResult,
} from "../queries/get-audit-logs.query";

@QueryHandler(GetAuditLogsQuery)
export class GetAuditLogsHandler
  implements IQueryHandler<GetAuditLogsQuery, GetAuditLogsResult>
{
  constructor(private readonly auditRepo: AuditRepository) {}

  async execute(query: GetAuditLogsQuery): Promise<GetAuditLogsResult> {
    const limit = Number.isFinite(query.limit)
      ? Math.min(Math.max(query.limit, 1), 200)
      : 50;
    const records = this.auditRepo.listRecent(limit);
    return { count: records.length, records };
  }
}
