import { Query } from "@nestjs/cqrs";
import type { CDSDiscoveryResponse } from "../../../types/cdsHooks";

export class GetCdsServicesQuery extends Query<CDSDiscoveryResponse> {
  constructor() {
    super();
  }
}
