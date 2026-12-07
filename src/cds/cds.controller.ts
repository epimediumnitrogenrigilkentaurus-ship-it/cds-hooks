import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseInterceptors,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import type { Response } from "express";
import { HipaaAudit } from "../common/decorators/hipaa-audit.decorator";
import { LatencyBudget } from "../common/decorators/latency-budget.decorator";
import {
  LatencyBudgetInterceptor,
  type TimedRequest,
} from "../common/interceptors/latency-budget.interceptor";
import { config } from "../config";
import type {
  CDSDiscoveryResponse,
  CDSHookRequest,
  CDSHookResponse,
} from "../types/cdsHooks";
import { ExecuteCdsHookCommand } from "./cqrs/commands/execute-cds-hook.command";
import {
  GetAuditLogsQuery,
  type GetAuditLogsResult,
} from "./cqrs/queries/get-audit-logs.query";
import { GetCdsServicesQuery } from "./cqrs/queries/get-cds-services.query";

function assertValidHookRequest(body: unknown): CDSHookRequest {
  if (!body || typeof body !== "object") {
    throw new BadRequestException("Request body must be a JSON object.");
  }

  const payload = body as Partial<CDSHookRequest>;
  if (!payload.hook || typeof payload.hook !== "string") {
    throw new BadRequestException("Missing required field: hook");
  }
  if (!payload.hookInstance || typeof payload.hookInstance !== "string") {
    throw new BadRequestException("Missing required field: hookInstance");
  }
  if (!payload.context || typeof payload.context !== "object") {
    throw new BadRequestException("Missing required field: context");
  }
  if (
    !payload.context.patientId ||
    typeof payload.context.patientId !== "string"
  ) {
    throw new BadRequestException("Missing required field: context.patientId");
  }

  return payload as CDSHookRequest;
}

@Controller()
@UseInterceptors(LatencyBudgetInterceptor)
export class CdsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus
  ) {}

  @Get("health")
  getHealth() {
    return {
      status: "ok",
      framework: "NestJS + CQRS",
      spec: "HL7 CDS Hooks 2.0",
      fhirVersion: "R4",
      latencyBudgetMs: config.latencyBudgetMs,
    };
  }

  /**
   * HL7 CDS Hooks 2.0 Discovery Endpoint
   */
  @Get("cds-services")
  async discoverServices(): Promise<CDSDiscoveryResponse> {
    return this.queryBus.execute(new GetCdsServicesQuery());
  }

  /**
   * HL7 CDS Hooks 2.0 Service Execution Endpoint
   */
  @Post("cds-services/:id")
  @HttpCode(HttpStatus.OK)
  @LatencyBudget(500)
  @HipaaAudit()
  async invokeHook(
    @Param("id") serviceId: string,
    @Body() body: unknown,
    @Req() req: TimedRequest,
    @Res({ passthrough: true }) res: Response
  ): Promise<CDSHookResponse> {
    const hookRequest = assertValidHookRequest(body);
    const requestStartMs = req.requestStartMs ?? performance.now();
    const latencyBudgetMs = req.latencyBudgetMs ?? config.latencyBudgetMs;

    const result = await this.commandBus.execute(
      new ExecuteCdsHookCommand(
        serviceId,
        hookRequest,
        requestStartMs,
        latencyBudgetMs
      )
    );

    res.setHeader("X-CDS-Prefetch-Status", result.prefetchStatus);
    return result.response;
  }

  /**
   * Local diagnostic endpoint for inspecting recent HIPAA audit entries.
   */
  @Get("admin/audit-logs")
  async listAuditLogs(
    @Query("limit") rawLimit?: string
  ): Promise<GetAuditLogsResult> {
    const limit = rawLimit ? Number(rawLimit) : 50;
    return this.queryBus.execute(new GetAuditLogsQuery(limit));
  }
}
