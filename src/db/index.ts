import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { schema } from "./schema";

type Db = NeonHttpDatabase<typeof schema>;

let cached: Db | undefined;

/**
 * Lazily creates the Drizzle client on first use so that `next build` does not
 * require DATABASE_URL to be present. Uses Neon's HTTP driver, which is
 * stateless and works in Vercel serverless / edge runtimes.
 */
export function getDb(): Db {
  if (process.env.DEMO_MODE === "1") {
    // Demo mode: the in-memory database is created by src/instrumentation.ts at startup.
    const demo = (globalThis as { __ledgerlyDemoDb?: unknown }).__ledgerlyDemoDb;
    if (!demo) throw new Error("Demo database is not initialised.");
    return demo as Db;
  }
  if (!cached) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set. Add your Neon connection string to the environment.");
    }
    cached = drizzle(neon(url), { schema });
  }
  return cached;
}
