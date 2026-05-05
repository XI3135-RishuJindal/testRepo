import type { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';

import {
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  findUserByEmailVerificationToken,
  toPublicUser,
} from '../../repositories/user.repository';
import {
  getRolesForUser,
  getPermissionsForUser,
} from '../../repositories/role.repository';
import { createAuditLog } from '../../repositories/audit.repository';
import {
  storeRefreshToken,
  getRefreshToken,
  deleteRefreshToken,
  deleteAllRefreshTokensForUser,
  storePasswordResetToken,
  getPasswordResetToken,
  deletePasswordResetToken,
  storeMfaPendingSession,
  getMfaPendingSession,
  deleteMfaPendingSession,
  blacklistAccessToken,
} from '../../db/redis';
import {
  buildTokenPair,
  verifyRefreshToken,
  getRemainingTtl,
} from '../../utils/jwt';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../../utils/password';
import { sendPasswordResetEmail, sendEmailVerification } from '../../utils/email';
import { ok, created, error } from '../../utils/response';
import { logger } from '../../utils/logger';

// ─── Register ─────────────────────────────────────────────────────────────────
export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, firstName, lastName } = req.body as {
    email: string; password: string; firstName: string; lastName: string;
  };

  const strengthError = validatePasswordStrength(password);
  if (strengthError) { error(res, strengthError, 422); return; }

  const existing = await findUserByEmail(email);
  if (existing) { error(res, 'Email already registered', 409); return; }

  const passwordHash = await hashPassword(password);
  const emailVerificationToken = uuidv4();

  const user = await createUser({ email, passwordHash, firstName, lastName, emailVerificationToken });

  // Fire-and-forget email (don't block response)
  sendEmailVerification(email, emailVerificationToken).catch((err) =>
    logger.error({ err }, 'Failed to send verification email'),
  );

  await createAuditLog({
    userId: user.id,
    action: 'user.register',
    resource: 'user',
    resourceId: user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  created(res, {
    user: toPublicUser(user),
    message: 'Registration successful. Please verify your email.',
  });
}

// ─── Login ────────────────────────────────────────────────────────────────────
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };

  const user = await findUserByEmail(email);
  if (!user) { error(res, 'Invalid credentials', 401); return; }

  if (user.status === 'locked') { error(res, 'Account is locked', 403); return; }
  if (user.status === 'inactive') { error(res, 'Account is inactive', 403); return; }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) { error(res, 'Invalid credentials', 401); return; }

  // If MFA is enabled, issue a pending session instead of full tokens
  if (user.mfaEnabled) {
    const sessionId = uuidv4();
    await storeMfaPendingSession(sessionId, user.id);

    await createAuditLog({
      userId: user.id,
      action: 'auth.login.mfa_required',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      success: true,
      mfaRequired: true,
      sessionId,
    });
    return;
  }

  await updateUser(user.id, { lastLoginAt: new Date() });

  const roles = await getRolesForUser(user.id);
  const permissions = await getPermissionsForUser(user.id);
  const roleNames = roles.map((r) => r.name);

  const { pair, refreshJti } = buildTokenPair(user.id, user.email, roleNames, permissions);
  await storeRefreshToken(refreshJti, user.id);

  await createAuditLog({
    userId: user.id,
    action: 'auth.login.success',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  ok(res, pair);
}

// ─── MFA Verify (complete login) ──────────────────────────────────────────────
export async function mfaVerify(req: Request, res: Response): Promise<void> {
  const { sessionId, code } = req.body as { sessionId: string; code: string };

  const userId = await getMfaPendingSession(sessionId);
  if (!userId) { error(res, 'Invalid or expired MFA session', 401); return; }

  const user = await findUserById(userId);
  if (!user || !user.mfaSecret) { error(res, 'User not found', 404); return; }

  const valid = authenticator.verify({ token: code, secret: user.mfaSecret });
  if (!valid) { error(res, 'Invalid MFA code', 401); return; }

  await deleteMfaPendingSession(sessionId);
  await updateUser(user.id, { lastLoginAt: new Date() });

  const roles = await getRolesForUser(user.id);
  const permissions = await getPermissionsForUser(user.id);
  const roleNames = roles.map((r) => r.name);

  const { pair, refreshJti } = buildTokenPair(user.id, user.email, roleNames, permissions);
  await storeRefreshToken(refreshJti, user.id);

  await createAuditLog({
    userId: user.id,
    action: 'auth.login.mfa_success',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  ok(res, pair);
}

// ─── Refresh ──────────────────────────────────────────────────────────────────
export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body as { refreshToken: string };

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    error(res, 'Invalid or expired refresh token', 401);
    return;
  }

  const storedUserId = await getRefreshToken(payload.jti);
  if (!storedUserId || storedUserId !== payload.sub) {
    error(res, 'Refresh token not found or already used', 401);
    return;
  }

  // Token rotation: delete old, issue new
  await deleteRefreshToken(payload.jti);

  const user = await findUserById(payload.sub);
  if (!user || user.status !== 'active') {
    error(res, 'User not found or inactive', 401);
    return;
  }

  const roles = await getRolesForUser(user.id);
  const permissions = await getPermissionsForUser(user.id);
  const roleNames = roles.map((r) => r.name);

  const { pair, refreshJti } = buildTokenPair(user.id, user.email, roleNames, permissions);
  await storeRefreshToken(refreshJti, user.id);

  ok(res, pair);
}

// ─── Logout ───────────────────────────────────────────────────────────────────
export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body as { refreshToken?: string };
  const authHeader = req.headers['authorization'];

  // Blacklist current access token
  if (authHeader?.startsWith('Bearer ')) {
    const accessToken = authHeader.slice(7);
    const ttl = getRemainingTtl(accessToken);
    if (ttl > 0 && req.user?.jti) {
      await blacklistAccessToken(req.user.jti, ttl);
    }
  }

  // Revoke refresh token if provided
  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await deleteRefreshToken(payload.jti);
    } catch {
      // Ignore invalid refresh token on logout
    }
  }

  await createAuditLog({
    userId: req.user?.sub,
    action: 'auth.logout',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(200).json({ success: true, message: 'Logged out successfully' });
}

// ─── Logout all sessions ──────────────────────────────────────────────────────
export async function logoutAll(req: Request, res: Response): Promise<void> {
  const userId = req.user!.sub;
  await deleteAllRefreshTokensForUser(userId);

  if (req.user?.jti) {
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      const accessToken = authHeader.slice(7);
      const ttl = getRemainingTtl(accessToken);
      if (ttl > 0) await blacklistAccessToken(req.user.jti, ttl);
    }
  }

  await createAuditLog({
    userId,
    action: 'auth.logout_all',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(200).json({ success: true, message: 'All sessions revoked' });
}

// ─── Verify Email ─────────────────────────────────────────────────────────────
export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const { token } = req.body as { token: string };

  const user = await findUserByEmailVerificationToken(token);
  if (!user) { error(res, 'Invalid or expired verification token', 400); return; }

  await updateUser(user.id, {
    emailVerified: true,
    emailVerificationToken: null,
    status: 'active',
  });

  await createAuditLog({
    userId: user.id,
    action: 'auth.email_verified',
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: 'Email verified successfully' });
}

// ─── Forgot Password ──────────────────────────────────────────────────────────
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { email } = req.body as { email: string };

  const user = await findUserByEmail(email);

  // Always return 200 to prevent email enumeration
  if (!user) {
    res.status(200).json({ success: true, message: 'If that email exists, a reset link was sent.' });
    return;
  }

  const resetToken = uuidv4();
  await storePasswordResetToken(resetToken, user.id);

  sendPasswordResetEmail(email, resetToken).catch((err) =>
    logger.error({ err }, 'Failed to send password reset email'),
  );

  await createAuditLog({
    userId: user.id,
    action: 'auth.forgot_password',
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: 'If that email exists, a reset link was sent.' });
}

// ─── Reset Password ───────────────────────────────────────────────────────────
export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { token, password } = req.body as { token: string; password: string };

  const strengthError = validatePasswordStrength(password);
  if (strengthError) { error(res, strengthError, 422); return; }

  const userId = await getPasswordResetToken(token);
  if (!userId) { error(res, 'Invalid or expired reset token', 400); return; }

  const passwordHash = await hashPassword(password);
  await updateUser(userId, { passwordHash, passwordResetToken: null, passwordResetExpiresAt: null });
  await deletePasswordResetToken(token);
  await deleteAllRefreshTokensForUser(userId);

  await createAuditLog({
    userId,
    action: 'auth.password_reset',
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: 'Password reset successfully' });
}

// ─── MFA Setup ────────────────────────────────────────────────────────────────
export async function mfaSetup(req: Request, res: Response): Promise<void> {
  const userId = req.user!.sub;
  const user = await findUserById(userId);
  if (!user) { error(res, 'User not found', 404); return; }

  if (user.mfaEnabled) { error(res, 'MFA is already enabled', 409); return; }

  const secret = authenticator.generateSecret();
  const otpauthUrl = authenticator.keyuri(user.email, 'Identity Service', secret);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

  // Store secret temporarily (not enabled until confirmed)
  await updateUser(userId, { mfaSecret: secret });

  ok(res, { secret, otpauthUrl, qrCodeDataUrl });
}

// ─── MFA Enable (confirm) ─────────────────────────────────────────────────────
export async function mfaEnable(req: Request, res: Response): Promise<void> {
  const userId = req.user!.sub;
  const { code } = req.body as { code: string };

  const user = await findUserById(userId);
  if (!user || !user.mfaSecret) { error(res, 'MFA setup not initiated', 400); return; }

  const valid = authenticator.verify({ token: code, secret: user.mfaSecret });
  if (!valid) { error(res, 'Invalid MFA code', 401); return; }

  await updateUser(userId, { mfaEnabled: true });

  await createAuditLog({
    userId,
    action: 'auth.mfa_enabled',
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: 'MFA enabled successfully' });
}

// ─── MFA Disable ─────────────────────────────────────────────────────────────
export async function mfaDisable(req: Request, res: Response): Promise<void> {
  const userId = req.user!.sub;
  const { code } = req.body as { code: string };

  const user = await findUserById(userId);
  if (!user || !user.mfaSecret) { error(res, 'MFA not configured', 400); return; }

  const valid = authenticator.verify({ token: code, secret: user.mfaSecret });
  if (!valid) { error(res, 'Invalid MFA code', 401); return; }

  await updateUser(userId, { mfaEnabled: false, mfaSecret: null });

  await createAuditLog({
    userId,
    action: 'auth.mfa_disabled',
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: 'MFA disabled successfully' });
}

// ─── Me ───────────────────────────────────────────────────────────────────────
export async function me(req: Request, res: Response): Promise<void> {
  const user = await findUserById(req.user!.sub);
  if (!user) { error(res, 'User not found', 404); return; }
  ok(res, toPublicUser(user));
}
