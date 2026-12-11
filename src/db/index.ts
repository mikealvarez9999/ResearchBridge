import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";
import { validateEnv } from "@/lib/env";

export type AppDatabase = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
  __rbSqlClient?: postgres.Sql;
  __rbDb?: AppDatabase;
};

export const RUNTIME_POSTGRES_OPTIONS = {
  prepare: false,
  max: 10,
  idle_timeout: 20,
  connect_timeout: 15,
} as const;

export function isSupavisorPoolerUrl(connectionUrl: string): boolean {
  try {
    const parsed = new URL(connectionUrl);
    return parsed.port === "6543" || parsed.hostname.includes("pooler.supabase.com");
  } catch {
    return false;
  }
}

export function createDatabaseClient(connectionUrl: string): AppDatabase {
  const client = postgres(connectionUrl, RUNTIME_POSTGRES_OPTIONS);
  return drizzle(client, { schema });
}

/**
 * Returns the runtime Drizzle client configured for Supabase Supavisor
 * Transaction Pooler (`port 6543` with `prepare: false`).
 * Throws if DATABASE_URL is missing.
 */
export function getDb(): AppDatabase {
  const env = validateEnv(process.env);
  if (!env.databaseUrl) {
    throw new Error(
      "DATABASE_URL is not configured. Set DATABASE_URL (Supavisor port 6543) to use Drizzle."
    );
  }

  if (!globalForDb.__rbDb) {
    const client = postgres(env.databaseUrl, RUNTIME_POSTGRES_OPTIONS);
    globalForDb.__rbSqlClient = client;
    globalForDb.__rbDb = drizzle(client, { schema });
  }

  return globalForDb.__rbDb;
}

export function tryGetDb(): AppDatabase | null {
  const env = validateEnv(process.env);
  if (!env.databaseUrl) return null;
  return getDb();
}

export { schema };
