import {
  LoginInput,
  TokenPair,
  UserStatus,
  AuditAction,
} from "../types";
import {
  findUserById,
  findUserByEmail,
  getUserRoles,
  updateLastLoginAt,
  incrementFailedLoginAttempts,
  resetFailedLoginAttempts,
  lockUser,
} from "../repositories/user.repository";
import {
  createRefreshToken,
  findRefreshTokenById,
  findRefreshTokenByHash,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
} from "../repositories/token.repository";
import { createAuditLog } from "../repositories/audit.repository";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateSecureToken,
} from "../utils/jwt";
import { verifyPassword } from "../utils/password";
import { verifyTotpCode } from "../utils/totp";
import { blockToken } from "../utils/redis";
import { Errors } from "../utils/errors";
import { config } from "../config";
import { logger } from "../utils/logger";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 30;

// ── Login ─────────────────────────────────────────────────────────────────────

export async function login(input: LoginInput): Promise<TokenPair> {
  const { email, password, mfaCode, userAgent, ipAddress } = input;

  const user = await findUserByEmail(email);

  if (!user) {
    // Timing-safe: still hash to prevent user enumeration
    await verifyPassword(password, "$2b$12$invalidhashtopreventtimingattacks");
    await createAuditLog({
      action: AuditAction.LOGIN_FAILURE,
      ipAddress,
      userAgent,
      metadata: { email, reason: "user_not_found" },
    });
    throw Errors.invalidCredentials();
  }

  // Check account lock
  if (user.status === UserStatus.LOCKED) {
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await createAuditLog({
        userId: user.id,
        action: AuditAction.LOGIN_FAILURE,
        ipAddress,
        userAgent,
        metadata: { reason: "account_locked", lockedUntil: user.lockedUntil },
      });
      throw Errors.accountLocked();
    }
    // Lock expired — unlock
    await resetFailedLoginAttempts(user.id);
  }

  // Check account status
  if (user.status === UserStatus.INACTIVE) {
    throw Errors.forbidden("Account is inactive");
  }

  // Verify password
  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    const attempts = await incrementFailedLoginAttempts(user.id);
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      const lockUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000);
      await lockUser(user.id, lockUntil);
      logger.warn("Account locked due to too many failed attempts", { userId: user.id });
    }
    await createAuditLog({
      userId: user.id,
      action: AuditAction.LOGIN_FAILURE,
      ipAddress,
      userAgent,
      metadata: { reason: "invalid_password", attempts },
    });
    throw Errors.invalidCredentials();
  }

  // MFA verification
  if (user.mfaEnabled) {
    if (!mfaCode) {
      throw Errors.mfaRequired();
    }
    if (!user.mfaSecret || !verifyTotpCode(user.mfaSecret, mfaCode)) {
      await createAuditLog({
        userId: user.id,
        action: AuditAction.LOGIN_FAILURE,
        ipAddress,
        userAgent,
        metadata: { reason: "invalid_mfa" },
      });
      throw Errors.mfaInvalid();
    }
    await createAuditLog({
      userId: user.id,
      action: AuditAction.MFA_VERIFY,
      ipAddress,
      userAgent,
      metadata: {},
    });
  }

  // Reset failed attempts on success
  await resetFailedLoginAttempts(user.id);
  await updateLastLoginAt(user.id);

  // Build token pair
  const tokenPair = await issueTokenPair(user.id, user.email, userAgent ?? null, ipAddress ?? null);

  await createAuditLog({
    userId: user.id,
    action: AuditAction.LOGIN_SUCCESS,
    ipAddress,
    userAgent,
    metadata: {},
  });

  return tokenPair;
}

// ── Token refresh ─────────────────────────────────────────────────────────────

export async function refreshTokens(
  refreshTokenRaw: string,
  userAgent?: string,
  ipAddress?: string
): Promise<TokenPair> {
  try {
    verifyRefreshToken(refreshTokenRaw);
  } catch {
    throw Errors.tokenInvalid();
  }

  const tokenHash = hashToken(refreshTokenRaw);
  const storedToken = await findRefreshTokenByHash(tokenHash);

  if (!storedToken) {
    throw Errors.tokenInvalid();
  }
  if (storedToken.revokedAt) {
    // Possible token reuse — revoke all tokens for user
    await revokeAllUserRefreshTokens(storedToken.userId);
    logger.warn("Refresh token reuse detected — all tokens revoked", {
      userId: storedToken.userId,
    });
    throw Errors.tokenInvalid();
  }
  if (storedToken.expiresAt < new Date()) {
    throw Errors.tokenExpired();
  }

  // Rotate: revoke old, issue new
  await revokeRefreshToken(storedToken.id);

  const user = await findUserById(storedToken.userId);
  if (!user || user.status !== UserStatus.ACTIVE) {
    throw Errors.unauthorized();
  }

  const tokenPair = await issueTokenPair(
    user.id,
    user.email,
    userAgent ?? null,
    ipAddress ?? null
  );

  await createAuditLog({
    userId: user.id,
    action: AuditAction.TOKEN_REFRESH,
    ipAddress,
    userAgent,
    metadata: {},
  });

  return tokenPair;
}

// ── Logout ────────────────────────────────────────────────────────────────────

export async function logout(
  userId: string,
  refreshTokenRaw: string,
  accessTokenJti: string,
  accessTokenExp: number,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const tokenHash = hashToken(refreshTokenRaw);
  const storedToken = await findRefreshTokenByHash(tokenHash);
  if (storedToken && !storedToken.revokedAt) {
    await revokeRefreshToken(storedToken.id);
  }

  // Block the access token until it expires
  const ttl = Math.max(0, accessTokenExp - Math.floor(Date.now() / 1000));
  if (ttl > 0) {
    await blockToken(accessTokenJti, ttl);
  }

  await createAuditLog({
    userId,
    action: AuditAction.LOGOUT,
    ipAddress,
    userAgent,
    metadata: {},
  });
}

export async function logoutAll(
  userId: string,
  accessTokenJti: string,
  accessTokenExp: number,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  await revokeAllUserRefreshTokens(userId);

  const ttl = Math.max(0, accessTokenExp - Math.floor(Date.now() / 1000));
  if (ttl > 0) {
    await blockToken(accessTokenJti, ttl);
  }

  await createAuditLog({
    userId,
    action: AuditAction.LOGOUT,
    ipAddress,
    userAgent,
    metadata: { allSessions: true },
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function issueTokenPair(
  userId: string,
  email: string,
  userAgent: string | null,
  ipAddress: string | null
): Promise<TokenPair> {
  const userRoles = await getUserRoles(userId);
  const roles = userRoles.map((r) => r.name);
  const permissions = [...new Set(userRoles.flatMap((r) => r.permissions))];

  // Create refresh token record first to get its ID (used as jti in JWT)
  const rawRefreshToken = generateSecureToken(48);
  const tokenHash = hashToken(rawRefreshToken);
  const refreshRecord = await createRefreshToken(userId, tokenHash, userAgent, ipAddress);

  const accessToken = signAccessToken(userId, email, roles, permissions);
  const refreshToken = signRefreshToken(userId, refreshRecord.id);

  // NOTE: The raw refresh token is what we return to the client.
  // The JWT-wrapped one is for structured validation; the raw token is stored hashed.
  // We return the raw token so the client can use it directly.
  return {
    accessToken,
    refreshToken: rawRefreshToken,
    tokenType: "Bearer",
    expiresIn: config.jwt.accessTokenTtlSeconds,
  };
}
