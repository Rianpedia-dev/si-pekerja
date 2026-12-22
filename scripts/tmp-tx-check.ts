import { sql } from "drizzle-orm";
import { pgClient, withTransaction } from "../src/db/index";

async function main() {
  const result = await withTransaction(async (tx) => tx.execute(sql`select 1 as ok`));
  console.log("TX_OK", Array.isArray(result) ? result.length : "rows");
  await pgClient.end({ timeout: 1 });
}

main().catch(async (error) => {
  console.error("TX_FAIL", error instanceof Error ? error.message : error);
  await pgClient.end({ timeout: 1 }).catch(() => undefined);
  process.exit(1);
});
