import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { config } from "./config";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // HL7 CDS Hooks 2.0 requires CORS support for browser-based EHRs & CDS Hooks Sandbox
  app.enableCors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Idempotency-Key"],
    exposedHeaders: ["X-CDS-Latency-Ms", "X-CDS-Prefetch-Status"],
  });

  app.enableShutdownHooks();

  await app.listen(config.port);

  console.log("=========================================================");
  console.log("  HL7 CDS Hooks 2.0 Service (NestJS + CQRS + FHIR R4)");
  console.log("=========================================================");
  console.log(`  Listening on:    http://localhost:${config.port}`);
  console.log(`  Discovery URL:   http://localhost:${config.port}/cds-services`);
  console.log(`  Audit DB:        ${config.auditDbPath}`);
  console.log(`  Latency Budget:  ${config.latencyBudgetMs}ms`);
  console.log("---------------------------------------------------------");
  console.log(`  DevTunnel hint:  devtunnel host -p ${config.port} --allow-anonymous`);
  console.log("  Sandbox URL:     https://sandbox.cds-hooks.org");
  console.log("=========================================================");
}

bootstrap();
