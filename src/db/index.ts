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

// Disable prepared statements for Supabase Transaction Pooler (port 6543)
// Use small pool + explicit timeouts on serverless environments (Vercel)
const isServerless = process.env.VERCEL === "1";

export const pgClient =
  globalForDb.pgClient ??
  postgres(connectionString, {
    prepare: false,
    max: isServerless ? 2 : 10,
    connect_timeout: 10,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
  });

globalForDb.pgClient = pgClient;

export const db = drizzle({
  client: pgClient,
  schema: { ...authSchema, ...appSchema },
});
