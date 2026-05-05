import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';

export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err) => logger.error({ err }, 'Redis error'));

// ─── Refresh Token helpers ────────────────────────────────────────────────────
const RT_PREFIX = 'rt:';

export async function storeRefreshToken(
  jti: string,
  userId: string,
  ttlSeconds: number = config.redis.ttlRefreshToken,
): Promise<void> {
  await redis.set(`${RT_PREFIX}${jti}`, userId, 'EX', ttlSeconds);
}

export async function getRefreshToken(jti: string): Promise<string | null> {
  return redis.get(`${RT_PREFIX}${jti}`);
}

export async function deleteRefreshToken(jti: string): Promise<void> {
  await redis.del(`${RT_PREFIX}${jti}`);
}

export async function deleteAllRefreshTokensForUser(userId: string): Promise<void> {
  // Scan for all refresh tokens belonging to this user
  let cursor = '0';
  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', `${RT_PREFIX}*`, 'COUNT', 100);
    cursor = nextCursor;
    for (const key of keys) {
      const val = await redis.get(key);
      if (val === userId) {
        await redis.del(key);
      }
    }
  } while (cursor !== '0');
}

// ─── Password-reset token helpers ────────────────────────────────────────────
const PWD_RESET_PREFIX = 'pwd_reset:';

export async function storePasswordResetToken(
  token: string,
  userId: string,
): Promise<void> {
  await redis.set(
    `${PWD_RESET_PREFIX}${token}`,
    userId,
    'EX',
    config.redis.ttlResetToken,
  );
}

export async function getPasswordResetToken(token: string): Promise<string | null> {
  return redis.get(`${PWD_RESET_PREFIX}${token}`);
}

export async function deletePasswordResetToken(token: string): Promise<void> {
  await redis.del(`${PWD_RESET_PREFIX}${token}`);
}

// ─── MFA pending session helpers ─────────────────────────────────────────────
const MFA_PENDING_PREFIX = 'mfa_pending:';

export async function storeMfaPendingSession(
  sessionId: string,
  userId: string,
): Promise<void> {
  await redis.set(
    `${MFA_PENDING_PREFIX}${sessionId}`,
    userId,
    'EX',
    config.redis.ttlMfaPending,
  );
}

export async function getMfaPendingSession(sessionId: string): Promise<string | null> {
  return redis.get(`${MFA_PENDING_PREFIX}${sessionId}`);
}

export async function deleteMfaPendingSession(sessionId: string): Promise<void> {
  await redis.del(`${MFA_PENDING_PREFIX}${sessionId}`);
}

// ─── Blacklisted access token helpers ────────────────────────────────────────
const BLACKLIST_PREFIX = 'bl:';

export async function blacklistAccessToken(jti: string, ttlSeconds: number): Promise<void> {
  await redis.set(`${BLACKLIST_PREFIX}${jti}`, '1', 'EX', ttlSeconds);
}

export async function isAccessTokenBlacklisted(jti: string): Promise<boolean> {
  const val = await redis.get(`${BLACKLIST_PREFIX}${jti}`);
  return val !== null;
}
