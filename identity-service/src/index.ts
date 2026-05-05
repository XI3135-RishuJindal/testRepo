import 'dotenv/config';
import app from './app';
import { config } from './config';
import { pool } from './db/pool';
import { redis } from './db/redis';
import { logger } from './utils/logger';

const { port, nodeEnv } = config.server;

async function start(): Promise<void> {
  // Verify DB connectivity
  try {
    await pool.query('SELECT 1');
    logger.info('PostgreSQL connection verified');
  } catch (err) {
    logger.error({ err }, 'Failed to connect to PostgreSQL');
    process.exit(1);
  }

  // Verify Redis connectivity
  try {
    await redis.ping();
    logger.info('Redis connection verified');
  } catch (err) {
    logger.error({ err }, 'Failed to connect to Redis');
    process.exit(1);
  }

  const server = app.listen(port, () => {
    logger.info(
      {
        port,
        env: nodeEnv,
        serviceId: config.service.serviceId,
        serviceName: config.service.serviceName,
        orgId: config.service.orgId,
        projectId: config.service.projectId,
      },
      `🚀 Identity Service listening on port ${port}`,
    );
  });

  // ─── Graceful shutdown ────────────────────────────────────────────────────
  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Shutdown signal received');
    server.close(async () => {
      await pool.end();
      await redis.quit();
      logger.info('Identity Service shut down cleanly');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
}

start().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
