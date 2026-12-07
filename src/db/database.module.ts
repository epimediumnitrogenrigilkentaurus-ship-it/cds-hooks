import {
  DynamicModule,
  Global,
  Inject,
  Module,
  OnApplicationShutdown,
} from "@nestjs/common";
import { config } from "../config";
import { AuditRepository } from "./audit.repository";
import {
  DATABASE_HANDLE,
  DRIZZLE_DB,
  initDatabase,
  type DatabaseHandle,
} from "./database";

@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(
    @Inject(DATABASE_HANDLE) private readonly dbHandle: DatabaseHandle
  ) {}

  static forRoot(dbPath: string = config.auditDbPath): DynamicModule {
    return {
      module: DatabaseModule,
      providers: [
        {
          provide: DATABASE_HANDLE,
          useFactory: () => initDatabase(dbPath),
        },
        {
          provide: DRIZZLE_DB,
          useFactory: (handle: DatabaseHandle) => handle.db,
          inject: [DATABASE_HANDLE],
        },
        AuditRepository,
      ],
      exports: [DATABASE_HANDLE, DRIZZLE_DB, AuditRepository],
    };
  }

  onApplicationShutdown(): void {
    this.dbHandle.close();
  }
}
