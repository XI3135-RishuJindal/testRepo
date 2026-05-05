/**
 * Minimal migration runner.
 * Reads SQL files from ./migrations in order and applies them idempotently
 * using a migrations tracking table.
 */
import fs from "fs";
import path from "path";
import { getPool, closePool } from "./client";
import { logger } from "../utils/logger";

const MIGRATIONS_DIR = path.join(__dirname, "migrations");
const MIGRATIONS_TABLE = "schema_migrations";

async function ensureMigrationsTable(): Promise<void> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      filename   TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations(): Promise<Set<string>> {
  const pool = getPool();
  const result = await pool.query<{ filename: string }>(
    `SELECT filename FROM ${MIGRATIONS_TABLE} ORDER BY filename`
  );
  return new Set(result.rows.map((r) => r.filename));
}

async function applyMigration(filename: string, sql: string): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query(
      `INSERT INTO ${MIGRATIONS_TABLE} (filename) VALUES ($1)`,
      [filename]
    );
    await client.query("COMMIT");
    logger.info(`Migration applied: ${filename}`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function migrate(): Promise<void> {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) {
      logger.debug(`Skipping already-applied migration: ${file}`);
      continue;
    }
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf-8");
    await applyMigration(file, sql);
    count++;
  }

  if (count === 0) {
    logger.info("No new migrations to apply");
  } else {
    logger.info(`Applied ${count} migration(s)`);
  }
}

// Run directly: node -r ts-node/register src/db/migrate.ts
migrate()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error("Migration failed", { error: (err as Error).message });
    closePool().finally(() => process.exit(1));
  });
