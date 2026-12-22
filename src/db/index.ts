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
  // fetch_types wajib aktif: pada postgres.js, reserve() pada koneksi baru
  // menggantung bila fetch_types = false (query reserve tidak pernah di-resolve).
  fetch_types: true,
  max: isServerless ? 2 : 10,
  max_pipeline: 0,
  connect_timeout: 10,
  idle_timeout: 20,
  max_lifetime: 60 * 30,
} as postgres.Options<Record<string, never>>;

export const pgClient =
  globalForDb.pgClient ?? postgres(connectionString, pgOptions);

globalForDb.pgClient = pgClient;

const schema = { ...authSchema, ...appSchema };

export const db = drizzle({
  client: pgClient,
  schema,
});

/**
 * Transaksi lewat sql.begin() rusak saat max_pipeline = 0 (wajib untuk
 * Supavisor): postgres.js tidak sempat menandai koneksi sebagai reserved,
 * lalu menolak BEGIN dengan UNSAFE_TRANSACTION.
 * reserve() mengunci satu koneksi dulu, baru BEGIN/COMMIT di koneksi itu.
 */
export async function withTransaction<T>(
  run: (tx: typeof db) => Promise<T>
): Promise<T> {
  const reserved = await pgClient.reserve();
  // reserve() mengembalikan handle Sql baru tanpa properti `options`, padahal
  // driver postgres-js Drizzle membaca `client.options.parsers/serializers`.
  (reserved as unknown as { options: typeof pgClient.options }).options ??=
    pgClient.options;
  const tx = drizzle({ client: reserved, schema });

  let begun = false;
  try {
    await reserved.unsafe("begin");
    begun = true;
    const result = await run(tx as typeof db);
    await reserved.unsafe("commit");
    begun = false;
    return result;
  } catch (error) {
    if (begun) {
      await reserved.unsafe("rollback").catch(() => undefined);
    }
    throw error;
  } finally {
    reserved.release();
  }
}
