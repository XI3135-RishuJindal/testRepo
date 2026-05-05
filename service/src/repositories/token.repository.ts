import { query, queryOne } from "../db/client";
import { RefreshToken, PasswordResetToken, EmailVerificationToken } from "../types";
import { config } from "../config";

// ── Row mappings ──────────────────────────────────────────────────────────────

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  user_agent: string | null;
  ip_address: string | null;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
}

interface PasswordResetRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

interface EmailVerificationRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

function rowToRefreshToken(row: RefreshTokenRow): RefreshToken {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    userAgent: row.user_agent,
    ipAddress: row.ip_address,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  };
}

function rowToPasswordReset(row: PasswordResetRow): PasswordResetToken {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  };
}

function rowToEmailVerification(row: EmailVerificationRow): EmailVerificationToken {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  };
}

// ── Refresh Tokens ────────────────────────────────────────────────────────────

export async function createRefreshToken(
  userId: string,
  tokenHash: string,
  userAgent: string | null,
  ipAddress: string | null
): Promise<RefreshToken> {
  const expiresAt = new Date(
    Date.now() + config.jwt.refreshTokenTtlSeconds * 1000
  );
  const row = await queryOne<RefreshTokenRow>(
    `INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, tokenHash, userAgent, ipAddress, expiresAt]
  );
  if (!row) throw new Error("Failed to create refresh token");
  return rowToRefreshToken(row);
}

export async function findRefreshTokenByHash(hash: string): Promise<RefreshToken | null> {
  const row = await queryOne<RefreshTokenRow>(
    "SELECT * FROM refresh_tokens WHERE token_hash = $1",
    [hash]
  );
  return row ? rowToRefreshToken(row) : null;
}

export async function findRefreshTokenById(id: string): Promise<RefreshToken | null> {
  const row = await queryOne<RefreshTokenRow>(
    "SELECT * FROM refresh_tokens WHERE id = $1",
    [id]
  );
  return row ? rowToRefreshToken(row) : null;
}

export async function revokeRefreshToken(id: string): Promise<void> {
  await query(
    "UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1",
    [id]
  );
}

export async function revokeAllUserRefreshTokens(userId: string): Promise<void> {
  await query(
    "UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId]
  );
}

export async function deleteExpiredRefreshTokens(): Promise<void> {
  await query(
    "DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked_at IS NOT NULL",
    []
  );
}

// ── Password Reset Tokens ─────────────────────────────────────────────────────

export async function createPasswordResetToken(
  userId: string,
  tokenHash: string
): Promise<PasswordResetToken> {
  // Invalidate any existing unused tokens
  await query(
    "UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL",
    [userId]
  );

  const expiresAt = new Date(
    Date.now() + config.tokens.passwordResetTtlSeconds * 1000
  );
  const row = await queryOne<PasswordResetRow>(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [userId, tokenHash, expiresAt]
  );
  if (!row) throw new Error("Failed to create password reset token");
  return rowToPasswordReset(row);
}

export async function findPasswordResetTokenByHash(
  hash: string
): Promise<PasswordResetToken | null> {
  const row = await queryOne<PasswordResetRow>(
    "SELECT * FROM password_reset_tokens WHERE token_hash = $1",
    [hash]
  );
  return row ? rowToPasswordReset(row) : null;
}

export async function markPasswordResetTokenUsed(id: string): Promise<void> {
  await query(
    "UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1",
    [id]
  );
}

// ── Email Verification Tokens ─────────────────────────────────────────────────

export async function createEmailVerificationToken(
  userId: string,
  tokenHash: string
): Promise<EmailVerificationToken> {
  // Invalidate any existing unused tokens
  await query(
    "UPDATE email_verification_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL",
    [userId]
  );

  const expiresAt = new Date(
    Date.now() + config.tokens.emailVerificationTtlSeconds * 1000
  );
  const row = await queryOne<EmailVerificationRow>(
    `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [userId, tokenHash, expiresAt]
  );
  if (!row) throw new Error("Failed to create email verification token");
  return rowToEmailVerification(row);
}

export async function findEmailVerificationTokenByHash(
  hash: string
): Promise<EmailVerificationToken | null> {
  const row = await queryOne<EmailVerificationRow>(
    "SELECT * FROM email_verification_tokens WHERE token_hash = $1",
    [hash]
  );
  return row ? rowToEmailVerification(row) : null;
}

export async function markEmailVerificationTokenUsed(id: string): Promise<void> {
  await query(
    "UPDATE email_verification_tokens SET used_at = NOW() WHERE id = $1",
    [id]
  );
}
