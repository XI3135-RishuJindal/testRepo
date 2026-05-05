import { AuditAction } from "../types";
import { findUserByEmail, findUserById, updateUser } from "../repositories/user.repository";
import {
  createPasswordResetToken,
  findPasswordResetTokenByHash,
  markPasswordResetTokenUsed,
  revokeAllUserRefreshTokens,
} from "../repositories/token.repository";
import { createAuditLog } from "../repositories/audit.repository";
import { hashPassword, verifyPassword, validatePasswordStrength } from "../utils/password";
import { generateSecureToken, hashToken } from "../utils/jwt";
import { sendPasswordResetEmail } from "../utils/email";
import { Errors } from "../utils/errors";
import { logger } from "../utils/logger";

// ── Request password reset ────────────────────────────────────────────────────

export async function requestPasswordReset(
  email: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const user = await findUserByEmail(email);

  // Always respond with success to prevent email enumeration
  if (!user) {
    logger.debug("Password reset requested for non-existent email", { email });
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  await createPasswordResetToken(user.id, tokenHash);

  sendPasswordResetEmail(user.email, rawToken).catch((err) => {
    logger.error("Failed to send password reset email", {
      userId: user.id,
      error: (err as Error).message,
    });
  });

  await createAuditLog({
    userId: user.id,
    action: AuditAction.PASSWORD_RESET_REQUEST,
    ipAddress,
    userAgent,
    metadata: { email },
  });
}

// ── Confirm password reset ────────────────────────────────────────────────────

export async function confirmPasswordReset(
  rawToken: string,
  newPassword: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const pwErrors = validatePasswordStrength(newPassword);
  if (pwErrors.length > 0) {
    throw Errors.validationError({ password: pwErrors });
  }

  const tokenHash = hashToken(rawToken);
  const record = await findPasswordResetTokenByHash(tokenHash);

  if (!record) throw Errors.tokenInvalid();
  if (record.usedAt) throw Errors.tokenUsed();
  if (record.expiresAt < new Date()) throw Errors.tokenExpired();

  const passwordHash = await hashPassword(newPassword);
  await updateUser(record.userId, { passwordHash });
  await markPasswordResetTokenUsed(record.id);

  // Invalidate all existing sessions
  await revokeAllUserRefreshTokens(record.userId);

  await createAuditLog({
    userId: record.userId,
    action: AuditAction.PASSWORD_RESET_COMPLETE,
    ipAddress,
    userAgent,
    metadata: {},
  });
}

// ── Change password (authenticated) ──────────────────────────────────────────

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const pwErrors = validatePasswordStrength(newPassword);
  if (pwErrors.length > 0) {
    throw Errors.validationError({ password: pwErrors });
  }

  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw Errors.badRequest("Current password is incorrect");

  const passwordHash = await hashPassword(newPassword);
  await updateUser(userId, { passwordHash });

  // Invalidate all other sessions
  await revokeAllUserRefreshTokens(userId);

  await createAuditLog({
    userId,
    action: AuditAction.PASSWORD_CHANGE,
    ipAddress,
    userAgent,
    metadata: {},
  });
}
