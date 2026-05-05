import { Pool, PoolClient } from "pg";
import { config } from "../config";
import { logger } from "../utils/logger";

let pool: Pool;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: config.database.url,
      min: config.database.poolMin,
      max: config.database.poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });

    pool.on("error", (err) => {
      logger.error("Unexpected PostgreSQL pool error", { error: err.message });
    });

    pool.on("connect", () => {
      logger.debug("New PostgreSQL connection established");
    });
  }
  return pool;
}

export async function query<T extends object = Record<string, unknown>>(
  text: string,
  values?: unknown[]
): Promise<T[]> {
  const client = getPool();
  const result = await client.query<T>(text, values);
  return result.rows;
}

export async function queryOne<T extends object = Record<string, unknown>>(
  text: string,
  values?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, values);
  return rows[0] ?? null;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    logger.info("PostgreSQL pool closed");
  }
}
