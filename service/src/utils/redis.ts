import Redis from "ioredis";
import { config } from "../config";
import { logger } from "./logger";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = new Redis(config.redis.url, {
      keyPrefix: config.redis.keyPrefix,
      lazyConnect: true,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });

    client.on("connect", () => logger.info("Redis connected"));
    client.on("error", (err) => logger.error("Redis error", { error: err.message }));
    client.on("close", () => logger.warn("Redis connection closed"));
  }
  return client;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
    logger.info("Redis connection closed");
  }
}

// ── Token blocklist (for revoked access tokens) ───────────────────────────────

const BLOCKLIST_PREFIX = "blocklist:";

export async function blockToken(jti: string, ttlSeconds: number): Promise<void> {
  await getRedis().set(`${BLOCKLIST_PREFIX}${jti}`, "1", "EX", ttlSeconds);
}

export async function isTokenBlocked(jti: string): Promise<boolean> {
  const val = await getRedis().get(`${BLOCKLIST_PREFIX}${jti}`);
  return val !== null;
}

// ── MFA pending (stores temp secret before confirmation) ──────────────────────

const MFA_PENDING_PREFIX = "mfa:pending:";

export async function storeMfaPendingSecret(
  userId: string,
  secret: string,
  ttlSeconds = 600
): Promise<void> {
  await getRedis().set(`${MFA_PENDING_PREFIX}${userId}`, secret, "EX", ttlSeconds);
}

export async function getMfaPendingSecret(userId: string): Promise<string | null> {
  return getRedis().get(`${MFA_PENDING_PREFIX}${userId}`);
}

export async function deleteMfaPendingSecret(userId: string): Promise<void> {
  await getRedis().del(`${MFA_PENDING_PREFIX}${userId}`);
}

// ── Generic cache helpers ─────────────────────────────────────────────────────

export async function cacheSet(
  key: string,
  value: string,
  ttlSeconds?: number
): Promise<void> {
  if (ttlSeconds !== undefined) {
    await getRedis().set(key, value, "EX", ttlSeconds);
  } else {
    await getRedis().set(key, value);
  }
}

export async function cacheGet(key: string): Promise<string | null> {
  return getRedis().get(key);
}

export async function cacheDel(key: string): Promise<void> {
  await getRedis().del(key);
}
