import { Query } from "@nestjs/cqrs";
import type { HipaaAuditRecord } from "../../../db/audit.repository";

export interface GetAuditLogsResult {
  count: number;
  records: HipaaAuditRecord[];
}

export class GetAuditLogsQuery extends Query<GetAuditLogsResult> {
  constructor(public readonly limit = 50) {
    super();
  }
}
