import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { CdsModule } from "./cds/cds.module";
import { config } from "./config";
import { DatabaseModule } from "./db/database.module";

@Module({
  imports: [
    CqrsModule.forRoot(),
    DatabaseModule.forRoot(config.auditDbPath),
    CdsModule,
  ],
})
export class AppModule {}
