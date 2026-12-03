import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { schema } from "@/db/schema";
import { seedDemoData } from "./seed";

const STATEMENT_BREAKPOINT = "--> statement-breakpoint";

/** Applies the generated Drizzle SQL migrations in order (the same files Neon receives). */
async function applyMigrations(client: PGlite): Promise<void> {
  const folder = path.join(process.cwd(), "drizzle");
  const journal = JSON.parse(readFileSync(path.join(folder, "meta", "_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  for (const entry of journal.entries) {
    const sql = readFileSync(path.join(folder, `${entry.tag}.sql`), "utf8");
    for (const statement of sql.split(STATEMENT_BREAKPOINT)) {
      if (statement.trim()) await client.exec(statement);
    }
  }
}

/**
 * Demo mode: runs the real migrations and queries against an in-process Postgres
 * (PGlite) instead of Neon. Data lives only in memory and is re-seeded on every start.
 * Enabled with DEMO_MODE=1 and never used in production.
 */
export async function initDemoDatabase(): Promise<void> {
  const holder = globalThis as { __ledgerlyDemoDb?: unknown };
  if (holder.__ledgerlyDemoDb) return;

  const client = new PGlite();
  await applyMigrations(client);
  const db = drizzle(client, { schema });
  await seedDemoData(db);
  holder.__ledgerlyDemoDb = db;
}

export const DEMO_EMAIL = "demo@ledgerly.app";
export const DEMO_PASSWORD = "demo-password";
