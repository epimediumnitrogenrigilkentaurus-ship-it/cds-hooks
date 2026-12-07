import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import type { CDSDiscoveryResponse } from "../../../types/cdsHooks";
import { CdsRegistryService } from "../../services/cds-registry.service";
import { GetCdsServicesQuery } from "../queries/get-cds-services.query";

@QueryHandler(GetCdsServicesQuery)
export class GetCdsServicesHandler
  implements IQueryHandler<GetCdsServicesQuery, CDSDiscoveryResponse>
{
  constructor(private readonly registry: CdsRegistryService) {}

  async execute(): Promise<CDSDiscoveryResponse> {
    return { services: this.registry.listDefinitions() };
  }
}
