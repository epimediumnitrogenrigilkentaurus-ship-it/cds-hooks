import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request, Response } from "express";
import { Observable, tap } from "rxjs";
import { config } from "../../config";
import { LATENCY_BUDGET_METADATA } from "../decorators/latency-budget.decorator";

export interface TimedRequest extends Request {
  requestStartMs?: number;
  latencyBudgetMs?: number;
}

@Injectable()
export class LatencyBudgetInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LatencyBudgetInterceptor.name);

  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<TimedRequest>();
    const res = http.getResponse<Response>();

    const startMs = performance.now();
    const budgetMs =
      this.reflector.getAllAndOverride<number>(LATENCY_BUDGET_METADATA, [
        context.getHandler(),
        context.getClass(),
      ]) ?? config.latencyBudgetMs;

    req.requestStartMs = startMs;
    req.latencyBudgetMs = budgetMs;

    return next.handle().pipe(
      tap(() => {
        const durationMs = performance.now() - startMs;
        if (!res.headersSent) {
          res.setHeader("X-CDS-Latency-Ms", durationMs.toFixed(1));
        }

        const slaFlag =
          req.path.startsWith("/cds-services/") && durationMs > budgetMs
            ? ` [SLA BREACH >${budgetMs}ms]`
            : "";

        this.logger.log(
          `${req.method} ${req.originalUrl} status=${res.statusCode} durationMs=${durationMs.toFixed(1)}${slaFlag}`
        );
      })
    );
  }
}
