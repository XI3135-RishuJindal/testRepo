import { createApp } from "./app";
import { config } from "./config";
import { logger } from "./utils/logger";
import { getPool, closePool } from "./db/client";
import { getRedis, closeRedis } from "./utils/redis";

async function bootstrap(): Promise<void> {
  // Verify database connectivity
  try {
    const pool = getPool();
    await pool.query("SELECT 1");
    logger.info("PostgreSQL connection verified");
  } catch (err) {
    logger.error("Failed to connect to PostgreSQL", {
      error: (err as Error).message,
    });
    process.exit(1);
  }

  // Verify Redis connectivity
  try {
    const redis = getRedis();
    await redis.connect();
    await redis.ping();
    logger.info("Redis connection verified");
  } catch (err) {
    logger.error("Failed to connect to Redis", {
      error: (err as Error).message,
    });
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(config.server.port, config.server.host, () => {
    logger.info(`${config.service.name} (${config.service.id}) started`, {
      host: config.server.host,
      port: config.server.port,
      env: config.server.env,
      orgId: config.service.orgId,
      projectId: config.service.projectId,
    });
  });

  // ── Graceful shutdown ──────────────────────────────────────────────────────
  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal} — shutting down gracefully`);

    server.close(async () => {
      logger.info("HTTP server closed");
      try {
        await closePool();
        await closeRedis();
        logger.info("All connections closed — exiting");
        process.exit(0);
      } catch (err) {
        logger.error("Error during shutdown", { error: (err as Error).message });
        process.exit(1);
      }
    });

    // Force exit after 30s
    setTimeout(() => {
      logger.error("Graceful shutdown timed out — forcing exit");
      process.exit(1);
    }, 30_000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  process.on("uncaughtException", (err) => {
    logger.error("Uncaught exception", { error: err.message, stack: err.stack });
    process.exit(1);
  });

  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled promise rejection", { reason });
    process.exit(1);
  });
}

bootstrap();
