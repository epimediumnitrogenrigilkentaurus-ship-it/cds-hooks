import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export const DRIZZLE_DB = Symbol("DRIZZLE_DB");
export const DATABASE_HANDLE = Symbol("DATABASE_HANDLE");

export type DrizzleDb = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  db: DrizzleDb;
  sqlite: Database.Database;
  close: () => void;
}

function resolveMigrationsFolder(): string {
  // Works from src/db, dist/db, or dist-test/src/db
  const candidates = [
    path.resolve(process.cwd(), "drizzle"),
    path.resolve(__dirname, "../../drizzle"),
    path.resolve(__dirname, "../../../drizzle"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function initDatabase(dbPath: string): DatabaseHandle {
  if (dbPath !== ":memory:") {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: resolveMigrationsFolder() });

  return {
    db,
    sqlite,
    close: () => sqlite.close(),
  };
}
