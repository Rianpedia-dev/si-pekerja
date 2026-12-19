import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as authSchema from "./auth-schema";
import * as appSchema from "./schema";

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL belum diatur di .env");
}

// Disable prepared statements & query pipelining for Supabase Transaction Pooler (port 6543).
// Supavisor transaction mode can hang permanently on pipelined queries on the same socket.
// max_pipeline: 0 disables pipelining in postgres.js v3 (it is read at runtime even though omitted in .d.ts).
const isServerless = process.env.VERCEL === "1";

const pgOptions = {
  prepare: false,
  fetch_types: false,
  max: isServerless ? 2 : 10,
  max_pipeline: 0,
  connect_timeout: 10,
  idle_timeout: 20,
  max_lifetime: 60 * 30,
} as postgres.Options<Record<string, never>>;

export const pgClient =
  globalForDb.pgClient ?? postgres(connectionString, pgOptions);

globalForDb.pgClient = pgClient;

export const db = drizzle({
  client: pgClient,
  schema: { ...authSchema, ...appSchema },
});
